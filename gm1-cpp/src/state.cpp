#include "state.hpp"
#include <windows.h>
#include <filesystem>
#include <fstream>
#include <sstream>

namespace game {
int lang = 0;
bool sound = true;
std::optional<Save> s;
static std::filesystem::path file;

const wchar_t* T(const Str& p) { return p.s[lang]; }
const wchar_t* U(const std::string& id) { return T(D::ui(id)); }

const std::vector<std::pair<std::string, TopicRef>>& topics() {
  static const auto all = [] {
    std::vector<std::pair<std::string, TopicRef>> v;
    for (auto& n : D::NPCS) {
      for (auto& t : n.topics) v.push_back({n.id + "." + t.id, {&n, &t}});
      if (!n.debrief.id.empty()) v.push_back({n.id + "." + n.debrief.id, {&n, &n.debrief}});
    }
    return v;
  }();
  return all;
}
static const TopicRef* topic(const std::string& id) {
  for (auto& [k, t] : topics()) if (k == id) return &t;
  return nullptr;
}

void init(const std::wstring& folder) {
  file = std::filesystem::path(folder) / L"tarikh-save.txt";
  std::ifstream in(file);
  Save v; bool any = false; std::string line;
  while (std::getline(in, line)) {
    std::istringstream l(line); std::string k, id; l >> k;
    if (k == "lang") { l >> lang; lang = lang == 1; }
    else if (k == "sound") l >> sound;
    else if (k == "stage") { int n = 0; if (l >> n && n >= Lab && n <= Done) { v.stage = Stage(n); any = true; } }
    else if (k == "loc") { l >> id; if (id == "lab" || id == "hall" || id == "steppe") v.loc = id; }
    else if (k == "pos") { Pt p; if (l >> p.x >> p.y) v.pos = p; }
    else if (k == "seen") { l >> id; if (topic(id)) v.seen.insert(id); }
    else if (k == "met") { l >> id; v.met.insert(id); }
    else if (k == "find") { l >> id; if (D::isFind(id)) v.finds.insert(id); }
    else if (k == "result") {
      Result r; if (l >> r.pct >> r.right >> r.half >> r.wrong >> r.grade >> r.studied) {
        for (int b; l >> b;) if (b >= 0 && b < int(D::QUIZ.size())) r.bad.push_back(b);
        v.result = r;
      }
    }
  }
  if (any) s = v;
}
void save() {
  if (file.empty()) return;
  auto tmp = file; tmp += L".tmp";
  {
    std::ofstream o(tmp);
    if (!o) return;  // папка только для чтения: играем без сохранения
    o << "lang " << lang << "\nsound " << sound << "\n";
    if (s) {
      o << "stage " << s->stage << "\nloc " << s->loc << "\n";
      if (s->pos) o << "pos " << s->pos->x << " " << s->pos->y << "\n";
      for (auto& i : s->seen) o << "seen " << i << "\n";
      for (auto& i : s->met) o << "met " << i << "\n";
      for (auto& i : s->finds) o << "find " << i << "\n";
      if (auto& r = s->result) {
        o << "result " << r->pct << " " << r->right << " " << r->half << " " << r->wrong << " " << r->grade << " " << r->studied;
        for (int b : r->bad) o << " " << b;
        o << "\n";
      }
    }
    if (!o.flush()) return;
  }
  MoveFileExW(tmp.c_str(), file.c_str(), MOVEFILE_REPLACE_EXISTING);
}
void start() { s = Save{}; save(); }
void wipe() { s.reset(); save(); }

bool after(Stage st) { return s && s->stage >= st; }
void reach(Stage st) { if (s && !after(st)) { s->stage = st; save(); } }
bool knows(const std::string& id) { return s && (s->seen.count(id) || s->finds.count(id)); }
int cluesKnown() { int n = 0; for (auto& c : D::CLUES) n += knows(c.by); return n; }

Count count(const std::string& what) {
  Count c{0, 0};
  auto add = [&](const std::string& id) { c.total++; c.have += knows(id); };
  if (what == "clues") { for (auto& q : D::CLUES) add(q.by); return c; }
  if (what == "keys" || what == "all")
    for (auto& [id, t] : topics()) if (!t.npc->lab && (what == "all" || t.topic->key)) add(id);
  if (what != "keys")
    for (auto& f : D::FINDS) if (what == "all" || f.kind == what) add(f.id);
  return c;
}
bool expeditionDone() {
  for (auto k : {"keys", "clues", "art", "doc", "place"}) if (!count(k).full()) return false;
  return true;
}
bool learn(const std::string& id, const Clue*& clue) {
  clue = nullptr;
  if (!s || knows(id)) return false;
  (D::isFind(id) ? s->finds : s->seen).insert(id);
  save();
  for (auto& c : D::CLUES) if (c.by == id) clue = &c;
  return true;
}
std::set<std::string> chronology() {
  std::set<std::string> on;
  if (!s) return on;
  for (auto& id : s->seen) if (auto t = topic(id)) on.insert(t->topic->chron.begin(), t->topic->chron.end());
  for (auto& id : s->finds) { auto& c = D::find(id).chron; on.insert(c.begin(), c.end()); }
  return on;
}
std::vector<Quest> quests() {
  auto q = [](const char* text, const char* what) {
    const Count c = count(what);
    return Quest{U(text), std::to_wstring(c.have) + L"/" + std::to_wstring(c.total), c.full()};
  };
  return {{U("q1"), L"", knows("professor.mission")}, {U("q2"), L"", after(Era)},
          q("q3", "keys"), q("q4", "clues"), q("q5", "art"), q("q6", "doc"), q("q7", "place"),
          {U("q8"), L"", after(Back)}, {U("q9"), L"", after(Exam)}, {U("q10"), L"", after(Done)}};
}
std::vector<Quest> current() {
  if (after(Done)) return {{U("q11"), L"", true}};
  const auto q = quests();
  if (s && s->stage == Era) {
    std::vector<Quest> open;
    for (int i = 2; i < 7; i++) if (!q[i].done) open.push_back(q[i]);
    if (open.empty()) open.push_back(q[7]);
    return open;
  }
  for (auto& x : q) if (!x.done) return {x};
  return {};
}
}  // namespace game
