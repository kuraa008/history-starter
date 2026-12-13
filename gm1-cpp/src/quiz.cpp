// Проверка знаний. При ошибке показываем снимки и собеседников, которых игрок уже видел, и даём вторую попытку.
#include "quiz.hpp"
#include <windows.h>
#include <algorithm>
#include <cmath>
#include <map>
#include <numeric>
#include <random>
#include <set>
#include "sound.hpp"
#include "state.hpp"
#include "ui.hpp"

namespace quiz {
using namespace gfx;
using game::T; using game::U;

constexpr Col PAPER = "#fbf4e2"_c, RIGHT = "#b9ded2"_c, WRONG = "#efc3b4"_c;
enum Note { None, Ok, Hint, No };

static size_t at = 0;
static std::vector<double> points;  // 1, 0.5 или 0 за каждый вопрос

/* ответ на текущий вопрос */
static struct {
  std::vector<int> order;     // перемешанные варианты, правая колонка или текущая последовательность
  std::set<int> picked, bad;
  std::wstring typed;
  std::map<int, int> got; int cur = -1;  // соединённые пары: слева → справа
  bool tried = false, over = false;
  Note note = None; std::wstring head, body;
} a;

static const Question& q() { return D::QUIZ[at]; }
static std::wstring num(int n) { return std::to_wstring(n); }
static std::vector<int> mixed(size_t n) {
  static std::mt19937 rng{std::random_device{}()};
  std::vector<int> v(n); std::iota(v.begin(), v.end(), 0); std::shuffle(v.begin(), v.end(), rng); return v;
}
static std::wstring norm(std::wstring t) {
  CharLowerW(t.data());
  std::wstring r;
  for (wchar_t c : t) {
    if (c == L'ё') c = L'е';
    if ((c >= L'a' && c <= L'z') || (c >= L'а' && c <= L'я') || (c >= L'0' && c <= L'9') || std::wstring(L"әғқңөұүһі").find(c) != std::wstring::npos) r += c;
  }
  return r;
}
static bool choice() { return q().kind == Kind::Choice || q().kind == Kind::Multi; }
static bool isAnswer(int n) { return std::find(q().answers.begin(), q().answers.end(), n) != q().answers.end(); }
static bool sorted() { return std::is_sorted(a.order.begin(), a.order.end()); }

static bool ready() {
  switch (q().kind) {
    case Kind::Choice: case Kind::Multi: return a.picked.size() == q().answers.size();
    case Kind::Text: return !norm(a.typed).empty();
    case Kind::Match: return a.got.size() == q().pairs.size();
    default: return true;
  }
}
static bool right() {
  switch (q().kind) {
    case Kind::Choice: case Kind::Multi: return std::all_of(q().answers.begin(), q().answers.end(), [](int n) { return a.picked.count(n); });
    case Kind::Text: return std::find(q().ok.begin(), q().ok.end(), norm(a.typed)) != q().ok.end();
    case Kind::Match: return std::all_of(a.got.begin(), a.got.end(), [](auto& p) { return p.first == p.second; });
    default: return sorted();
  }
}
static void miss() {  // первая ошибка: неверное убираем, верное оставляем
  if (choice()) {
    const auto was = a.picked;
    for (int n : was) { if (!isAnswer(n)) a.bad.insert(n); if (q().kind == Kind::Choice || !isAnswer(n)) a.picked.erase(n); }
  }
  a.typed.clear(); a.cur = -1;
  std::erase_if(a.got, [](auto& p) { return p.first != p.second; });
}
static void reveal() {
  a.over = true;
  if (q().kind == Kind::Order) std::sort(a.order.begin(), a.order.end());
  if (q().kind == Kind::Match) for (int i = 0; i < int(q().pairs.size()); i++) a.got[i] = i;
}
static void ask();
static void result();
static void finish();

static void submit() {
  if (a.over) { at++; return at < D::QUIZ.size() ? ask() : finish(); }
  if (!ready()) return;
  resetFocus();
  if (right()) {
    points.push_back(a.tried ? .5 : 1); snd::good(); a.note = Ok; a.head = U(a.tried ? "right2" : "right"); a.body = T(q().ex); reveal();
  } else {
    snd::bad();
    if (!a.tried) { a.tried = true; a.note = Hint; a.head = U("wrong"); a.body.clear(); miss(); }
    else {
      points.push_back(0); a.note = No; a.head = U("wrong2"); a.body.clear();
      if (q().show) a.body = T(q().show);
      for (int n : q().answers) a.body += (a.body.empty() ? L"" : L"; ") + std::wstring(T(q().options[n]));
      if (!a.body.empty()) a.body += L". ";
      a.body += T(q().ex); reveal();
    }
  }
  if (a.over) ui::typeInto(nullptr, {});
  scrollTo("modal", 0);
}

/* ---------- части вопроса ---------- */
static float memory(float x, float y, float w) {
  const auto& m = q().mem; const int cols = std::min(int(m.size()), std::max(1, int((w + 14) / 214)));
  const float cw = (w - 14 * (cols - 1)) / cols; float cy = y;
  for (size_t i = 0; i < m.size(); i += cols) {
    float h = 0;
    for (size_t j = i; j < std::min(m.size(), i + cols); j++) {
      const float px = x + (cw + 14) * float(j - i); const Style st{15.7f, INK};
      if (!m[j].npc.empty()) {
        auto& n = D::npc(m[j].npc); Style b = st; b.bold = true;
        gradient(px, cy, cw, 210, {{0, "#a9c9cd"_c}, {.6f, "#e9d9b4"_c}, {.604f, "#a79a54"_c}, {1, "#8f8548"_c}});
        ui::bust(n.id, px, cy, cw, 210);
        float c = 217 + text(std::wstring(T(n.name)) + L", " + T(n.where), b, px, cy + 217, cw);
        h = std::max(h, c + text(T(m[j].t), st, px, cy + c, cw));
      } else {
        /* все картинки подсказки одной высоты */
        const bool map = !D::photo(m[j].photo).file;
        fill(px, cy, cw, 210, map ? "#e2cf9f"_c : "#15100d"_c); photo(m[j].photo, px, cy, cw, 210);
        if (cw * aspect(m[j].photo) >= 210) ui::picture(m[j].photo, {}, px, cy, cw, 210);
        h = std::max(h, 217 + text(T(m[j].t), st, px, cy + 217, cw));
      }
    }
    cy += h + 14;
  }
  return cy - y;
}
static float options(float x, float y, float w) {
  float cy = y;
  for (int n : a.order) {
    const bool on = a.picked.count(n), bad = a.bad.count(n), good = a.over && isAnswer(n), off = a.over || bad;
    Style st{16, bad ? alpha(INK, .55) : INK, true}; st.strike = bad;
    const float h = std::max(48.f, 22 + measure([&] { return text(T(q().options[n]), st, 0, 0, w - 32); }));
    const bool hot = !off && hovered(x, cy, w, h);
    fill(x, cy, w, h, good ? RIGHT : bad ? alpha(FELT2, .55) : hot ? "#dbc794"_c : FELT2);
    if (on && !a.over) border(x, cy, w, h, 4, INK);
    text(T(q().options[n]), st, x + 16, cy + (h - (h > 49 ? h - 22 : 23)) / 2, w - 32);
    if (!off && !measuring()) zone({x, cy, w, h, [n] {
      snd::click();
      if (q().kind == Kind::Choice) a.picked = {n};
      else if (!a.picked.erase(n) && a.picked.size() < q().answers.size()) a.picked.insert(n);
    }, true});
    cy += h + 8;
  }
  return cy - y - 8;
}
static float typed(float x, float y, float w) {
  const float bw = std::min(380.f, w); const Style st{19.2f, INK, true};
  fill(x, y, bw, 54, "#ffffff"_c); border(x, y, bw, 54, 3, a.over ? INK2 : PORTAL);
  if (a.typed.empty()) text(U("write"), {19.2f, alpha(INK2, .6)}, x + 15, y + 13, bw - 30); else text(a.typed, st, x + 15, y + 13, 2000);
  if (!a.over && !measuring() && std::fmod(now, 1000) < 550) fill(x + 16 + (a.typed.empty() ? 0 : width(a.typed, st)), y + 14, 2, 26, INK);
  return 54;
}
static float sequence(float x, float y, float w) {
  float cy = y; const int n = int(a.order.size());
  for (int i = 0; i < n; i++) {
    Style st{16, INK, true}; const float h = std::max(50.f, 24 + measure([&] { return text(T(q().items[a.order[i]]), st, 0, 0, w - 130); }));
    fill(x, cy, w, h, a.over ? RIGHT : FELT2);
    text(num(i + 1) + L".", {16, INK2, true, true}, x + 14, cy + (h - 23) / 2, 26); text(T(q().items[a.order[i]]), st, x + 42, cy + (h - (h > 51 ? h - 24 : 23)) / 2, w - 150);
    if (!a.over) for (int d : {-1, 1}) {
      const float bx = x + w - (d < 0 ? 97 : 50), by = cy + (h - 44) / 2; const bool off = i + d < 0 || i + d >= n;
      fill(bx, by, 44, 44, off ? alpha(INK, .3) : hovered(bx, by, 44, 44) ? MADDER : INK); text(d < 0 ? L"↑" : L"↓", {19, FELT, true}, bx, by + 8, 44, Center);
      if (!off && !measuring()) zone({bx, by, 44, 44, [i, d] { std::swap(a.order[i], a.order[i + d]); snd::click(); }});
    }
    cy += h + 6;
  }
  return cy - y - 6;
}
static float pairs(float x, float y, float w) {
  static const Col tint[] = {"#e9b8a6"_c, "#b5dcd4"_c, "#f0d27f"_c};
  const int n = int(q().pairs.size()); const float cw = (w - 14) / 2, rx = x + cw + 14; float cy = y; const Style st{16, INK, true};
  auto freeLeft = [n] { for (int i = 0; i < n; i++) if (!a.got.count(i)) return i; return -1; };
  for (int i = 0; i < n; i++) {
    const Pair& l = q().pairs[i]; const int r = a.order[i]; const float tx = l.photo.empty() ? 16.f : 92.f;
    const float lh = measure([&] { return text(T(l.left), st, 0, 0, cw - tx - 12); }), rh = measure([&] { return text(T(q().pairs[r].right), st, 0, 0, cw - 32); });
    const float h = std::max({l.photo.empty() ? 62.f : 78.f, lh + 22, rh + 22});
    const bool mine = a.got.count(i);
    fill(x, cy, cw, h, mine ? tint[i % 3] : hovered(x, cy, cw, h) && !a.over ? "#dbc794"_c : FELT2); if (a.cur == i) border(x, cy, cw, h, 4, INK);
    if (!l.photo.empty()) photo(l.photo, x + 8, cy + (h - 62) / 2, 74, 62, Cover);
    text(T(l.left), st, x + tx, cy + (h - lh) / 2, cw - tx - 12);
    int owner = -1; for (auto& [k, v] : a.got) if (v == r) owner = k;
    fill(rx, cy, cw, h, owner >= 0 ? tint[owner % 3] : hovered(rx, cy, cw, h) && !a.over ? "#dbc794"_c : FELT2);
    text(T(q().pairs[r].right), st, rx + 16, cy + (h - rh) / 2, cw - 32);
    if (!a.over && !measuring()) {
      zone({x, cy, cw, h, [i] { a.cur = i; snd::click(); }});
      zone({rx, cy, cw, h, [r, freeLeft] {
        if (a.cur < 0) a.cur = freeLeft();
        if (a.cur < 0) return;
        std::erase_if(a.got, [r](auto& p) { return p.second == r; });
        a.got[a.cur] = r; a.cur = freeLeft(); snd::click();
      }});
    }
    cy += h + 8;
  }
  return cy - y - 8;
}

static void frame(const Block& body) {
  ui::section(860, 0, PAPER, [](float x, float y, float w) {
    fill(x, y, w, 8, FELT2); fill(x, y, w * float(std::min(at, D::QUIZ.size())) / D::QUIZ.size(), 8, PORTAL); return 8.f;
  }, body, 24, 18);
}
static void drawQuestion() {
  frame([](float x, float y, float w) {
    const Style dim{15.2f, INK2}; float cy = y;
    cy += text(std::wstring(U("qn")) + L" " + num(int(at) + 1) + L" / " + num(int(D::QUIZ.size())), dim, x, cy, w) + 3;
    cy += text(T(q().q), ui::h2(), x, cy, w) + 8;
    const char* hint = q().kind == Kind::Multi ? "multihint" : q().kind == Kind::Order ? "ordhint" : q().kind == Kind::Match ? "matchhint" : nullptr;
    if (hint) cy += text(U(hint), dim, x, cy, w) + 6;
    if (a.note != None) {
      const Col ink = a.note == Hint ? FELT : INK; Style b{16, ink, true};
      const std::vector<Run> r{{a.head + L" ", b, L""}, {a.body, {16, ink}, L""}};
      const float h = measure([&] { return text(r, 0, 0, w - 32); }) + 22;
      fill(x, cy, w, h, a.note == Hint ? INK : a.note == Ok ? RIGHT : WRONG); text(r, x + 16, cy + 11, w - 32); cy += h + 12;
    }
    if (a.tried && a.note != Ok) cy += memory(x, cy, w);
    cy += 4;
    switch (q().kind) {
      case Kind::Choice: case Kind::Multi: cy += options(x, cy, w); break;
      case Kind::Text: cy += typed(x, cy, w); break;
      case Kind::Order: cy += sequence(x, cy, w); break;
      case Kind::Match: cy += pairs(x, cy, w); break;
    }
    cy += 18;
    const std::wstring go = a.over ? U("next") : a.tried ? U("retry") : U("answer");
    button(go, x + w - buttonW(go), cy, submit, {.look = Main, .off = !a.over && !ready()});
    return cy + 44 - y;
  });
}
static void ask() {
  a = {};
  if (choice()) a.order = mixed(q().options.size());
  if (q().kind == Kind::Match) a.order = mixed(q().pairs.size());
  if (q().kind == Kind::Order) do a.order = mixed(q().items.size()); while (sorted());
  ui::open(drawQuestion);
  if (q().kind == Kind::Text) ui::typeInto(&a.typed, submit);
}

/* ---------- результат ---------- */
static void finish() {
  const int n = int(D::QUIZ.size()); game::Result r{};
  for (int i = 0; i < n; i++) { r.right += points[i] > 0; r.half += points[i] == .5; r.wrong += points[i] == 0; if (points[i] < 1) r.bad.push_back(i); }
  r.pct = int(jsRound(std::accumulate(points.begin(), points.end(), 0.) / n * 100));
  r.grade = r.pct >= 85 ? 5 : r.pct >= 70 ? 4 : r.pct >= game::PASS ? 3 : 2;
  const auto all = game::count("all"); r.studied = int(jsRound(100. * all.have / all.total));
  const bool ok = r.pct >= game::PASS;
  if (ok) game::reach(game::Done);
  game::s->result = r; game::save();
  ok ? snd::find() : snd::bad();
  result();
}
static void begin() { at = 0; points.clear(); ask(); }
static void result() {
  at = D::QUIZ.size();
  ui::open([] {
    frame([](float x, float y, float w) {
      const game::Result& r = *game::s->result; const bool ok = r.pct >= game::PASS; float cy = y;
      fill(x, cy, 118, 118, ok ? PORTAL : MADDER); const Col ink = ok ? "#07282b"_c : CREAM;
      text(num(r.grade), {64, ink, true, true, false, 1.f}, x, cy + 16, 118, Center); text(U("grade"), {16, ink}, x, cy + 82, 118, Center);
      const float th = text(U("result"), ui::h2(), x + 138, cy + 14, w - 138); text(U(ok ? "pass" : "fail"), {16, INK}, x + 138, cy + 20 + th, w - 138);
      cy += 136;
      const auto art = game::count("art"); const auto quests = game::quests(); const int done = int(std::count_if(quests.begin(), quests.end(), [](auto& z) { return z.done; }));
      struct Cell { const char* k; std::wstring v, s; };
      const std::vector<Cell> cells{{"correct", num(r.right) + L" / " + num(int(D::QUIZ.size())), r.half ? num(r.half) + L" " + U("helped") : L""}, {"incorrect", num(r.wrong), L""}, {"studied", num(r.studied) + L"%", L""},
                                    {"arts", num(art.have) + L" / " + num(art.total), L""}, {"tasks", num(done) + L" / " + num(int(quests.size())), L""}};
      const float cw = (w - 40) / 5;
      for (size_t i = 0; i < cells.size(); i++) {
        const float px = x + (cw + 10) * float(i); fill(px, cy, cw, 104, FELT2);
        const float h = text(U(cells[i].k), {13.4f, INK2, false, false, false, 1.25f}, px + 11, cy + 9, cw - 18);
        text(cells[i].v, {21.6f, INK, true, true}, px + 11, cy + 10 + h, cw - 16); if (!cells[i].s.empty()) text(cells[i].s, {12.4f, INK2, false, false, false, 1.15f}, px + 11, cy + 72, cw - 14);
      }
      cy += 122;
      if (!r.bad.empty()) {
        cy += text(U("mistakes"), ui::h3(), x, cy, w) + 10;
        for (int n : r.bad) {
          const Question& z = D::QUIZ[n]; auto m = std::find_if(z.mem.begin(), z.mem.end(), [](auto& e) { return !e.photo.empty(); });
          if (m != z.mem.end()) { fill(x, cy, 110, 80, "#15100d"_c); photo(m->photo, x, cy, 110, 80); } else ui::bust(z.mem[0].npc, x, cy, 110, 80);
          Style b{16, INK, true}; float h = text(T(z.q), b, x + 122, cy, w - 122); h += text(T(z.ex), {16, INK}, x + 122, cy + h + 2, w - 122) + 2;
          cy += std::max(80.f, h) + 14;
        }
      }
      return cy + buttons({{U("review"), [] { snd::click(); ui::archive("npcs", result); }, {.look = ok ? Plain : Main}}, {U("again"), [] { snd::click(); begin(); }, {}}, {U("close"), [] { snd::click(); ui::close(); }, {.look = ok ? Main : Plain}}}, x, cy + 4, w, Right) + 4 - y;
    });
  });
}
void open() {
  if (game::s->result) return result();
  at = 0;
  ui::open([] {
    frame([](float x, float y, float w) {
      float cy = y + text(U("intro"), ui::h2(), x, y, w) + 10;
      cy += text(U("introt"), {16, INK}, x, cy, w) + 18;
      return cy + buttons({{U("close"), [] { snd::click(); ui::close(); }, {.look = Ghost}}, {U("start"), [] { snd::click(); begin(); }, {.look = Main}}}, x, cy, w, Right) - y;
    });
  });
}
}  // namespace quiz
