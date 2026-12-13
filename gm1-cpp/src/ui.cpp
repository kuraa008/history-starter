#include "ui.hpp"
#include <windows.h>
#include <algorithm>
#include <cmath>
#include <map>
#include <set>
#include "art.hpp"
#include "sound.hpp"
#include "state.hpp"
#include "world.hpp"

namespace ui {
using namespace gfx;
using game::T; using game::U; using game::s;

Portrait3D portrait3d = nullptr;

const Style& h2() { static const Style st{25.6f, INK, true, true, false, 1.2f}; return st; }
const Style& h3() { static const Style st{17.3f, INK, true, true, false, 1.25f}; return st; }
static Style body(Col c = INK) { return {16, c}; }
static Style small(Col c = INK2) { return {13.8f, c}; }
static std::wstring num(int n) { return std::to_wstring(n); }

/* ---------- состояние ---------- */
static bool inMenu = true;
static Fn modal, closer;
static std::string zoomed;                         // снимок во весь экран
static std::vector<std::pair<double, Fn>> timers;
static std::vector<Run> note; static double noteFrom = 0, noteTo = 0;
static std::wstring place; static double placeAt = -1e9;
static std::wstring* field = nullptr; static Fn fieldEnter;
static struct { bool on = false, past = false, out = false; double t = 0; Fn done; } trip;

void later(double ms, const Fn& fn) { timers.push_back({now + ms, fn}); }
void typeInto(std::wstring* f, const Fn& e) { field = f; fieldEnter = e; }

void open(const Fn& d, const Fn& onClose) {
  modal = d; closer = onClose ? onClose : Fn(close); noteTo = 0; typeInto(nullptr, {});
  world::lock(true); scrollTo("modal", 0); resetFocus();
}
void close() {
  modal = nullptr; closer = nullptr; typeInto(nullptr, {}); resetFocus();
  if (!inMenu) { world::lock(false); world::refresh(); }
}
static void showToast(std::vector<Run> r, double ms) { note = std::move(r); noteFrom = now; noteTo = now + ms; dirty = true; }
void toast(const std::wstring& t, double ms) { showToast({{t, body(SAND), L""}}, ms); }
static void learned(bool fresh, const Clue* clue, const std::wstring& title) {
  if (!fresh) return;
  Style b = body(GOLD); b.bold = true;
  if (clue) {
    snd::find();
    showToast({{U("clue") + (L" " + num(game::cluesKnown()) + L"/" + num(int(D::CLUES.size())) + L": "), b, L""}, {T(clue->a), body(SAND), L""}}, 4200);
  } else showToast({{U("added") + std::wstring(L": "), b, L""}, {title, body(SAND), L""}}, 2600);
  if (s->stage == game::Era && game::expeditionDone()) later(2800, [] { toast(U("ready"), 6500); });
}
void entered(const std::string& map) { place = U(map); placeAt = now; dirty = true; }

/* ---------- общие части ---------- */
static const Canvas& bustFrame(const std::string& id, bool blink, bool mouth) {
  static std::map<std::string, Canvas> cache;
  auto [it, fresh] = cache.try_emplace(id + (blink ? "b" : "-") + (mouth ? "m" : "-"));
  if (fresh) {
    Look l = id == "hero" ? art::HERO : D::npc(id).look; l.item.clear();
    it->second = Canvas(24, 27); it->second.blit(art::charFrame(l, art::Down, 0, blink), 0, 0);
    if (mouth) it->second.rect(11, 16, 2, 1, "#5a2018"_c);
  }
  return it->second;
}
void bust(const std::string& id, float x, float y, float w, float h, bool talking) {
  if (measuring()) return;
  const double own = now + std::hash<std::string>{}(id) % 4000;  // моргают не все разом
  const bool blink = std::fmod(own, 3700) < 130, mouth = talking && std::fmod(now, 240) < 120;
  const float k = std::min(w / 24, h / 27), bw = 24 * k, bh = 27 * k;
  pixels(bustFrame(id, blink, mouth), x + (w - bw) / 2, y + h - bh + (talking && std::fmod(now, 480) < 240 ? -k * .5f : 0), bw, bh);
}
float picture(const std::string& id, const std::vector<Run>& cap, float x, float y, float w, float maxH) {
  const bool isMap = !D::photo(id).file;
  const float h = std::min(maxH, w * aspect(id));
  fill(x, y, w, h, isMap ? "#e2cf9f"_c : "#15100d"_c);
  photo(id, x, y, w, h);
  if (hovered(x, y, w, h)) border(x, y, w, h, 3, GOLD);
  if (!measuring()) zone({x, y, w, h, [id] { zoomed = id; }});
  return h + (cap.empty() ? 0 : 6 + text(cap, x, y + h + 6, w));
}
static std::vector<Run> caption(const std::string& id, bool credit = true) {
  auto& p = D::photo(id);
  std::vector<Run> r{{T(p.title), {14.4f, INK}, L""}};
  if (credit) r.push_back({std::wstring(L"  ") + p.artist + L", " + p.lic, {12.5f, INK2}, L""});
  return r;
}
static float sources(const Ids& ids, float x, float y, float w) {
  if (ids.empty()) return 0;
  std::vector<Run> r{{U("src") + std::wstring(L": "), small(), L""}};
  for (size_t i = 0; i < ids.size(); i++) {
    auto& q = D::source(ids[i]);
    if (i) r.push_back({L"; ", small(), L""});
    r.push_back({T(q.t), small(q.url ? MADDER : INK2), q.url ? q.url : L""});
  }
  return text(r, x, y, w);
}
static void ornament(float x, float y, float w) {  // войлочная кайма
  for (float i = 0; i < w; i += 24) {
    auto bar = [&](float a, float n, Col c) { if (i + a < w) fill(x + i + a, y, std::min(n, w - i - a), 10, c); };
    bar(0, 12, MADDER); bar(12, 4, GOLD); bar(16, 4, MADDER); bar(20, 4, GOLD);
  }
}
static void shadowBox(float x, float y, float w, float h) { for (int i = 1; i <= 6; i++) fill(x - i * 2.f, y - i * 1.f + 6, w + i * 4.f, h + i * 3.f, alpha("#050a0c"_c, .07)); }
void section(float maxW, float fixedH, Col back, const Block& header, const Block& inner, float padX, float padY) {
  const float w = std::min(maxW, W - 32), top = header ? measure([&] { return header(0, 0, w); }) : 0;
  const float h = std::min(fixedH ? fixedH : 10 + top + measure([&] { return inner(0, 0, w - 2 * padX); }) + 2 * padY, H - 32);
  const float x = std::round((W - w) / 2), y = std::round((H - h) / 2);
  shadowBox(x, y, w, h); fill(x, y, w, h, back); ornament(x, y, w);
  if (header) header(x, y + 10, w);
  scroll("modal", x, y + 10 + top, w, h - 10 - top, inner, padX, padY);
}
static Block titled(const std::wstring& title) {  // заголовок окна и кнопка «Закрыть»
  return [title](float x, float y, float w) {
    const float bw = buttonW(U("close"));
    text(title, h2(), x + 21, y + 22, w - bw - 60);
    button(U("close"), x + w - bw - 21, y + 14, [] { snd::click(); if (const Fn f = closer) f(); }, {.look = Ghost});
    return 70.f;
  };
}
static void sheet(const std::wstring& title, float w, const Block& b, const Fn& back = {}) { open([=] { section(w, 0, FELT, titled(title), b, 21, 14); }, back); }

/* ---------- диалог ---------- */
static struct { std::string npc, photo; Ids src; std::wstring say; double shown = 0; int beeps = 0; bool talking() const { return shown < double(say.size()); } } talk;

static void speak(const std::wstring& t) { talk.say = t; talk.shown = 0; talk.beeps = 0; dirty = true; }
static void ask(const Npc& n, const Topic& t) {
  snd::click(); speak(T(t.a)); talk.photo = t.photo; talk.src = t.src; scrollTo("talk", 0);
  const Clue* clue; const bool fresh = game::learn(n.id + "." + t.id, clue);
  if (n.id == "professor" && t.id == "debrief") game::reach(game::Exam);
  learned(fresh, clue, T(t.q));
}
static void drawDialog() {
  const Npc& n = D::npc(talk.npc);
  const float w = std::min(1120.f, W - 32), h = std::min(680.f, H - 32), x = std::round((W - w) / 2), y = std::round((H - h) / 2), lw = std::round(w * .38f), top = y + 10, vh = h - 10;
  shadowBox(x, y, w, h); fill(x, y, w, h, FELT); ornament(x, y, w);
  if (n.lab) gradient(x, top, lw, vh, {{0, "#1b3a44"_c}, {.62f, "#2f5f69"_c}, {.624f, "#b4c0c0"_c}, {1, "#8fa0a2"_c}});
  else gradient(x, top, lw, vh, {{0, "#8fbcc9"_c}, {.56f, "#e9d9b4"_c}, {.563f, "#a79a54"_c}, {1, "#7f7a3e"_c}});
  bool own = false;
  if (portrait3d) {
    Canvas c{int(lw), int(vh)};
    own = portrait3d(n.id.c_str(), c.w, c.h, c.px.data(), now, talk.talking());
    if (own) { pixels(c, x, top, lw, vh); dirty = true; }
  }
  if (!own) {
    const float bw = std::min(lw, 440.f), bh = std::min(bw * 27 / 24, vh * .96f);
    bust(n.id, x + (lw - bw) / 2, top + vh - bh, bw, bh, talk.talking());
  }
  scroll("talk", x + lw, top, w - lw, vh, [&](float px, float py, float pw) {
    float cy = py;
    cy += text(T(n.name), h2(), px, cy, pw) + 3;
    Style role = body(MADDER); role.bold = true;
    cy += text(T(n.role), role, px, cy, pw);
    if (!n.lab) cy += text(U("composite"), small(), px, cy, pw);
    cy += 14;
    const std::vector<Run> say{{talk.say, {17.6f, INK}, L""}};
    const float sh = std::max(92.f, measure([&] { return text(say, px, cy, pw); }));
    text(say, px, cy, pw, Left, talk.talking() ? int(talk.shown) : -1);
    if (talk.talking()) zone({px, cy, pw, sh, [] { talk.shown = double(talk.say.size()); }, false, false, false});
    cy += sh + 14;
    if (!talk.photo.empty()) { const bool map = !D::photo(talk.photo).file; cy += picture(talk.photo, caption(talk.photo), px, cy, map ? pw : std::min(380.f, pw), map ? 1000.f : 210.f) + 8; }
    if (!talk.src.empty()) cy += sources(talk.src, px, cy, pw) + 14;
    /* вопросы прижаты к низу окна */
    std::vector<const Topic*> list;
    if (!n.debrief.id.empty() && game::after(game::Back)) list.push_back(&n.debrief);
    for (auto& t : n.topics) list.push_back(&t);
    auto rows = [&](float ry) {
      const float from = ry; int i = 0;
      for (auto* t : list) {
        const bool seen = s->seen.count(n.id + "." + t->id); i++;
        Style q = body(); q.bold = !seen;
        const float rh = std::max(44.f, 18 + measure([&] { return text(T(t->q), q, 0, 0, pw - 56); }));
        const bool hot = hovered(px, ry, pw, rh);
        if (!seen || hot) fill(px, ry, pw, rh, hot ? "#d6c08e"_c : FELT2); else border(px, ry, pw, rh, 2, FELT2);
        text(t->key ? L"★" : num(i), {16, t->key ? MADDER : INK2, true, true}, px + 10, ry + (rh - 23) / 2, 22, Center);
        text(T(t->q), q, px + 42, ry + (rh - (rh > 45 ? rh - 18 : 23)) / 2, pw - 56);
        if (!measuring()) zone({px, ry, pw, rh, [&n, t] { ask(n, *t); }, true});
        ry += rh + 6;
      }
      button(U("bye"), px, ry, [] { snd::click(); close(); }, {.look = Ghost, .w = pw});
      return ry + 44 - from;
    };
    const float rh = measure([&] { return rows(0); }), bottom = top + vh - 19;
    cy = std::max(cy, std::min(bottom - rh, py + vh - 38 - rh));
    return cy + rows(cy) - py;
  }, 22, 19);
}
void dialog(const std::string& id) {
  const Npc& n = D::npc(id);
  s->met.insert(id); game::save();
  talk = {}; talk.npc = id;
  open(drawDialog); scrollTo("talk", 0);
  speak(T(id != "professor" ? n.greet : s->stage == game::Done ? n.greet3 : game::after(game::Back) ? n.greet2 : n.greet));
}

/* ---------- находка ---------- */
void find(const std::string& id) {
  const Find& f = D::find(id);
  const Clue* clue; const bool fresh = game::learn(id, clue);
  if (fresh) snd::find();
  open([&f] {
    section(860, 0, FELT, {}, [&](float x, float y, float w) {
      const float cw = (w - 22) / 2, rx = x + cw + 22;
      const float a = picture(f.photo, caption(f.photo), x, y, cw, H * .56f);
      float cy = y + text(T(f.title), h2(), rx, y, cw) + 12;
      cy += text(T(f.text), body(), rx, cy, cw) + 12;
      cy += sources(f.src, rx, cy, cw) + 16;
      button(U("close"), rx, cy, [] { snd::click(); close(); }, {.look = Main});
      return std::max(a, cy + 44 - y);
    }, 21, 21);
  });
  learned(fresh, clue, T(f.title));
}

/* ---------- архив ---------- */
static std::string tabId = "quests";
static std::set<std::string> unfolded;

static float entry(float x, float y, float w, const Block& left, const Block& right) {
  const float a = left(x, y, 150), b = right(x + 168, y, w - 168), h = std::max({a, b, 56.f}) + 14;
  fill(x, y + h, w, 2, FELT2);
  return h + 16;
}
static float unknown(float x, float y, float w) { fill(x, y, w, 56, FELT2); text(L"?", {25.6f, INK2, true, true}, x, y + 9, w, Center); return 56; }

static float tabQuests(float x, float y, float w) {
  float cy = y;
  for (auto& q : game::quests()) {
    const Style st = body(q.done ? INK2 : INK); Style n = st; n.bold = true;
    const float h = std::max(44.f, 20 + measure([&] { return text(q.text, st, 0, 0, w - 110); }));
    fill(x, cy + 13, 18, 18, q.done ? INK : INK2); fill(x + 3, cy + 16, 12, 12, q.done ? PORTAL : FELT);
    text(q.text, st, x + 32, cy + 10, w - 110); text(q.count, n, x + w - 70, cy + 10, 70, Right);
    fill(x, cy + h, w, 2, FELT2); cy += h + 2;
  }
  return cy - y;
}
static float tabCase(float x, float y, float w) {
  const int cols = std::max(1, int((w + 12) / 242)); const float cw = (w - 12 * (cols - 1)) / cols; float cy = y;
  for (size_t i = 0; i < D::CLUES.size(); i += cols) {
    auto card = [&](const Clue& c, float px, float py) {
      const bool on = game::knows(c.by); const Col ink = on ? INK : INK2; Style h = h3(); h.color = ink;
      const float a = text(T(c.q), h, px + 14, py + 16, cw - 28) + 5;
      return 16 + a + text(on ? T(c.a) : U("notyet"), body(ink), px + 14, py + 16 + a, cw - 28) + 14;
    };
    float h = 0; const size_t n = std::min(D::CLUES.size(), i + cols);
    for (size_t j = i; j < n; j++) h = std::max(h, measure([&] { return card(D::CLUES[j], 0, 0); }));
    for (size_t j = i; j < n; j++) {
      const float px = x + (cw + 12) * float(j - i); const bool on = game::knows(D::CLUES[j].by);
      fill(px, cy, cw, h, on ? "#fffaf0"_c : FELT2); if (on) fill(px, cy, cw, 5, MADDER);
      card(D::CLUES[j], px, cy);
    }
    cy += h + 12;
  }
  if (game::cluesKnown() == int(D::CLUES.size())) {
    const Style st{16.8f, FELT}; const float h = 30 + measure([&] { return text(T(D::VERDICT), st, 0, 0, w - 38); });
    fill(x, cy, w, h, INK); text(T(D::VERDICT), st, x + 19, cy + 15, w - 38); cy += h;
  }
  return cy - y;
}
static float tabNpcs(float x, float y, float w) {
  float cy = y;
  for (auto& n : D::NPCS) {
    const bool on = s->met.count(n.id);
    cy += entry(x, cy, w, [&](float px, float py, float pw) {
      if (!on) return unknown(px, py, pw);
      fill(px + 25, py, 100, 112, "#b9c9b0"_c); bust(n.id, px + 25, py, 100, 112); return 112.f;
    }, [&](float px, float py, float pw) {
      Style t = h3(); if (!on) t.color = INK2;
      float c = py + (on ? 0 : 17); c += text(on ? T(n.name) : U("unknpc"), t, px, c, pw);
      if (!on) return c - py;
      c += text(T(n.role), small(), px, c, pw) + 4;
      auto topic = [&](const Topic& q) {
        const std::string id = n.id + "." + q.id; if (!s->seen.count(id)) return;
        const bool openNow = unfolded.count(id); Style b = body(); b.bold = true;
        const float h = measure([&] { return text(T(q.q), b, 0, 0, pw - 22); });
        if (hovered(px, c, pw, h + 6)) fill(px - 4, c, pw + 4, h + 6, alpha(INK, .06));
        text(openNow ? L"▾" : L"▸", b, px, c + 3, 20); text(T(q.q), b, px + 20, c + 3, pw - 22);
        if (!measuring()) zone({px, c, pw, h + 6, [id, openNow] { snd::click(); if (openNow) unfolded.erase(id); else unfolded.insert(id); }});
        c += h + 8;
        if (openNow) {
          c += text(T(q.a), body(), px + 20, c, pw - 22) + 6;
          if (!q.photo.empty()) c += picture(q.photo, caption(q.photo, false), px + 20, c, 220, 220) + 6;
          c += sources(q.src, px + 20, c, pw - 22) + 8;
        }
      };
      for (auto& q : n.topics) topic(q);
      if (!n.debrief.id.empty()) topic(n.debrief);
      return c - py;
    });
  }
  return cy - y;
}
static float tabFinds(const std::string& kind, float x, float y, float w) {
  float cy = y;
  for (auto& f : D::FINDS) if (f.kind == kind) {
    const bool on = s->finds.count(f.id);
    cy += entry(x, cy, w, [&](float px, float py, float pw) { return on ? picture(f.photo, {}, px, py, pw, 320) : unknown(px, py, pw); }, [&](float px, float py, float pw) {
      Style t = h3(); if (!on) t.color = INK2;
      float c = py + (on ? 0 : 17); c += text(on ? T(f.title) : U("unk"), t, px, c, pw);
      if (on) { c += 5 + text(T(f.text), body(), px, c + 5, pw) + 5; c += sources(f.src, px, c, pw); }
      return c - py;
    });
  }
  return cy - y;
}
static float tabChrono(float x, float y, float w) {
  const auto on = game::chronology(); float cy = y;
  for (auto& c : D::CHRONO) {
    const bool k = on.count(c.id); Style d{16, k ? INK : alpha(INK, .6), true, true}; const Style t = body(k ? INK : alpha(INK, .6));
    auto row = [&](float py) { return std::max(text(T(c.d), d, x + 22, py + 8, 190), text(k ? T(c.t) : U("notyet"), t, x + 228, py + 8, w - 228)) + 16; };
    const float h = measure([&] { return row(0); });
    fill(x, cy, 5, h, MADDER); disc(x + 2.5f, cy + 19, 8, k ? GOLD : FELT2); row(cy); cy += h;
  }
  return cy - y;
}
static float tabSources(float x, float y, float w) {
  float cy = y;
  auto row = [&](const std::vector<Run>& r) { disc(x + 5, cy + 11, 3, INK2); cy += text(r, x + 19, cy, w - 19) + 6; };
  const Style st{15.2f, INK2}, link{15.2f, MADDER};
  for (auto& q : D::SOURCES) row({{T(q.t), q.url ? link : st, q.url ? q.url : L""}});
  cy += 10; cy += text(U("photocred"), h3(), x, cy, w) + 8;
  for (auto& p : D::PHOTOS) if (p.page) row({{T(p.title), link, p.page}, {std::wstring(L" — ") + p.artist + L", " + p.lic + L", Wikimedia Commons", st, L""}});
  return cy - y;
}
void archive(const std::string& to, const Fn& back) {
  if (!to.empty()) tabId = to;
  open([] {
    const Block head = [](float x, float y, float w) {
      const float top = titled(U("archive"))(x, y, w); float cx = x + 21, cy = y + top;
      for (auto& [id, name] : D::TABS) {
        Style st = body(); st.bold = true; const bool on = id == tabId; const float bw = width(T(name), st) + 26;
        if (cx + bw > x + w - 21) { cx = x + 21; cy += 44; }
        fill(cx, cy, bw, 40, on ? INK : hovered(cx, cy, bw, 40) ? "#d6c08e"_c : FELT2);
        if (on) st.color = FELT;
        text(T(name), st, cx - 8, cy + 8, bw + 16, Center);
        if (!measuring()) zone({cx, cy, bw, 40, [id = id] { snd::click(); tabId = id; scrollTo("modal", 0); }});
        cx += bw + 4;
      }
      fill(x, cy + 52, w, 3, FELT2);
      return cy + 55 - y;
    };
    section(940, 720, FELT, head, [](float x, float y, float w) {
      if (tabId == "quests") return tabQuests(x, y, w);
      if (tabId == "case") return tabCase(x, y, w);
      if (tabId == "npcs") return tabNpcs(x, y, w);
      if (tabId == "chrono") return tabChrono(x, y, w);
      if (tabId == "src") return tabSources(x, y, w);
      return tabFinds(tabId, x, y, w);
    }, 21, 18);
  }, back);
}

/* ---------- меню и настройки ---------- */
static bool sure = false;  // первое нажатие на опасную кнопку только спрашивает
static void menu() { inMenu = true; sure = false; world::lock(true); modal = nullptr; closer = nullptr; noteTo = 0; resetFocus(); }
static void play(bool fresh) {
  if (fresh || !s) game::start();
  inMenu = false; sure = false; modal = nullptr; closer = nullptr; resetFocus();
  world::go(s->loc, s->pos); world::lock(false);
}
static void settings() {
  sure = false;
  sheet(U("settings"), 600, [](float x, float y, float w) {
    float cy = y; Style b = body(); b.bold = true;
    auto row = [&](const wchar_t* label, const std::vector<std::pair<std::wstring, bool>>& v, const std::function<void(int)>& pick) {
      text(label, b, x, cy + 12, w / 2);
      const float sw = measure([&] { return segment(v, pick, 0, 0, alpha(INK, .16)); });
      segment(v, pick, x + w - sw, cy, alpha(INK, .16)); cy += 60;
    };
    row(U("lang"), {{L"Русский", !game::lang}, {L"Қазақша", game::lang == 1}}, [](int i) { game::lang = i; game::save(); if (!inMenu) place.clear(); });
    row(U("sound"), {{U("on"), game::sound}, {U("off"), !game::sound}}, [](int i) { game::sound = !i; game::save(); snd::click(); });
    cy += text(U("controls"), h3(), x, cy, w) + 8;
    cy += text(U("ctext"), body(), x, cy, w) + 16;
    std::vector<gfx::Item> v;
    if (!inMenu) v.push_back({U("tomenu"), [] { world::remember(); menu(); }, {}});
    if (s) v.push_back({sure ? U("resetq") : U("reset"), [] { if (!sure) { sure = true; return; } game::wipe(); menu(); }, {.look = Danger}});
    return cy + buttons(v, x, cy, w) - y;
  });
}
static void chapters() {
  sheet(U("chapters"), 720, [](float x, float y, float w) {
    const bool passed = game::after(game::Done); float cy = y;
    for (size_t i = 0; i < D::CHAPTERS.size(); i++) {
      const bool on = i == 0 || (i == 1 && passed); const Col ink = on ? INK : INK2;
      fill(x, cy, w, 62, on ? "#fffaf0"_c : FELT2);
      text(num(int(i + 1)), {24, ink, true, true}, x + 14, cy + 13, 30);
      Style h = h3(); h.color = ink;
      text(T(D::CHAPTERS[i].title), h, x + 58, cy + 10, w - 230); text(T(D::CHAPTERS[i].years), {13.5f, ink}, x + 58, cy + 33, w - 230);
      if (i == 0) { const std::wstring l = passed ? U("done") : U("play"); button(l, x + w - buttonW(l) - 12, cy + 9, [] { snd::click(); play(!s); }, {.look = Main}); }
      else text(i == 1 && passed ? U("soon") : U("locked"), {14.4f, ink}, x + w - 190, cy + 20, 176, Right);
      cy += 70;
    }
    return cy - y - 8;
  });
}
static void drawMenu() {
  gradient(0, 0, W, H, {{0, alpha("#0d1f26"_c, .9)}, {.5f, alpha("#12303a"_c, .66)}, {.8f, alpha("#1c2f2c"_c, .2)}, {1, alpha("#0d1418"_c, .45)}});
  const float w = std::min(620.f, W * .9f), x = (W - w) / 2, cast = std::clamp(H * .21f, 90.f, 210.f), big = std::clamp(W * .13f, 54.f, 115.f);
  std::vector<gfx::Item> v;
  if (s) v.push_back({U("cont"), [] { snd::click(); play(false); }, {.look = Main}});
  v.push_back({s && sure ? U("overwrite") : U("newgame"), [] { snd::click(); if (s && !sure) { sure = true; return; } play(true); }, {.look = s ? Plain : Main}});
  v.push_back({U("chapters"), [] { snd::click(); chapters(); }, {}});
  v.push_back({U("settings"), [] { snd::click(); settings(); }, {}});
  v.push_back({U("sources"), [] { snd::click(); sheet(U("sources"), 860, tabSources); }, {}});
  const Style tag{17.3f, "#f7ecd3"_c};
  auto block = [&](float y) {
    float cy = y;
    const Style t{big, GOLD, true, true, false, .95f}, sub{big * .27f, "#8ff0e0"_c, true, true, false, 1.2f};
    Style sh = t; sh.color = alpha("#0a1418"_c, .7);
    text(L"TARIKH", sh, x + 3, cy + 5, w); cy += text(L"TARIKH", t, x, cy, w);
    cy += text(L"TIME TRAVEL", sub, x + 4, cy + 2, w) + 18;
    cy += text(U("tagline"), tag, x, cy, std::min(w, 544.f)) + 20;
    cy += buttons(v, x, cy, w) + 18;
    segment({{L"Русский", !game::lang}, {L"Қазақша", game::lang == 1}}, [](int i) { game::lang = i; game::save(); }, x, cy, alpha("#000000"_c, .34));
    return cy + 48 - y;
  };
  const float bh = measure([&] { return block(0); });
  block(std::max(12.f, (H - cast - bh) / 2 + 6));
  const char* who[] = {"elder", "commander", "hero", "keeper", "warrior"};
  const float bw = cast * 24 / 27, gap = std::min(40.f, W * .03f), from = (W - bw * 5 - gap * 4) / 2;
  for (int i = 0; i < 5; i++) bust(who[i], from + (bw + gap) * i, H - cast, bw, cast);
}

/* ---------- экран игры ---------- */
static void drawHud(double scale) {
  /* задания */
  const Style qs{14, SAND}; Style qn{14, GOLD, true, true}; const auto list = game::current();
  float natural = 0; for (auto& q : list) natural = std::max(natural, width(q.text, qs) + (q.count.empty() ? 0 : width(q.count, qn) + 16));
  const float qw = std::min(natural + 2, std::min(320.f, W * .5f)); float qh = 18;
  auto rows = [&](float y) {
    float cy = y;
    for (auto& q : list) {
      const float cw = q.count.empty() ? 0 : width(q.count, qn) + 16;
      const float h = text(q.text, qs, 30, cy, qw - cw + 1); text(q.count, qn, 30 + qw - cw, cy, cw, Right); cy += h + 4;
    }
    return cy - y;
  };
  qh += measure([&] { return rows(0); });
  fill(12, 12, qw + 36, qh, alpha(NIGHT, hovered(12, 12, qw + 36, qh) ? .96 : .86)); fill(12, 12, 5, qh, GOLD); rows(23);
  zone({12, 12, qw + 36, qh, [] { if (!world::locked()) archive("quests"); }, false, false, false});
  /* кнопки справа */
  float bx = W - 12; const Style bs{16, SAND, true, true};
  auto tool = [&](const wchar_t* label, const Fn& fn) {
    const float w = width(label, bs) + 27; bx -= w;
    fill(bx, 12, w, 44, hovered(bx, 12, w, 44) ? STEEL : alpha(NIGHT, .86)); text(label, bs, bx - 8, 22, w + 16, Center);
    zone({bx, 12, w, 44, [fn] { if (!world::locked()) { snd::click(); fn(); } }, false, false, false}); bx -= 8;
  };
  tool(U("settings"), settings); tool(U("archive"), [] { archive(); });
  if (const Canvas* m = world::minimap()) { const float w = 194, h = w * m->h / m->w; fill(W - 212, 66, w + 6, h + 6, NIGHT); pixels(*m, W - 209, 69, w, h); }
  /* название места */
  const double t = (now - placeAt) / 3600;
  if (t < 1 && !place.empty()) {
    const double a = t < .15 ? t / .15 : t > .75 ? (1 - t) / .25 : 1;
    Style st{std::clamp(W * .034f, 18.f, 32.f), alpha("#0c191e"_c, a * .6), true, true, false, 1.2f};
    for (auto [dx, dy] : {std::pair{-2, 0}, {2, 0}, {0, -2}, {0, 4}}) text(place, st, W * .05f + dx, H * .66f + dy, W * .9f, Center);
    st.color = alpha(CREAM, a); text(place, st, W * .05f, H * .66f, W * .9f, Center);
  }
  /* подсказка «E» */
  if (auto p = world::hint()) {
    static const std::map<std::string, const char*> VERB = {{"npc", "talk"}, {"bark", "talk"}, {"portal", "enter"}, {"pult", "pult"}, {"door", "door"}, {"art", "scan"}, {"doc", "read"}, {"place", "look"}};
    const std::wstring verb = U(VERB.at(p->act == "find" ? D::find(p->find).kind : p->act)), name = p->npc.empty() ? L"" : T(D::npc(p->npc).name);
    const Style a{14.7f, INK, true}, b{12.8f, INK2}; const float w = 56 + std::max(width(verb, a), width(name, b)), h = name.empty() ? 40.f : 46.f;
    const float x = std::clamp(float(p->x / scale) - w / 2, 6.f, W - w - 6), y = std::max(60.f, float(p->y / scale)) - h;
    fill(x, y + 3, w, h, alpha("#000000"_c, .35)); fill(x, y, w, h, FELT); fill(x + 5, y + (h - 30) / 2, 30, 30, MADDER);
    text(L"E", {16, CREAM, true, true}, x + 5, y + (h - 30) / 2 + 3, 30, Center);
    if (name.empty()) text(verb, a, x + 44, y + 9, w); else { text(verb, a, x + 44, y + 3, w); text(name, b, x + 44, y + 23, w); }
    zone({x, y, w, h, [] { world::interact(); }, false, false, false});
  }
}

/* ---------- переход во времени ---------- */
void tunnel(bool past, const Fn& done) { trip.on = true; trip.past = past; trip.out = false; trip.t = 0; trip.done = done; }
static void drawTunnel(uint32_t* px, int w, int h, double scale) {
  const double t = std::min(1., trip.t / 3000), e = t * t * (3 - 2 * t), a = trip.out ? 1 - std::clamp((trip.t - 3350) / 500, 0., 1.) : 1;
  static const Col cols[] = {"#0d3b45"_c, "#1c7c80"_c, "#3fb8a9"_c, "#8ff5e4"_c, "#f0b94a"_c, "#a63d2f"_c};
  const int cw = 320, ch = std::max(120, cw * h / w); Canvas c(cw, ch, "#0a1c22"_c);
  struct Ring { double r, half, dash, gap, off, a; Col c; };
  Ring rings[23];
  for (int i = 22; i >= 0; i--) {
    const double z = std::fmod(i / 22. + (trip.past ? -1 : 1) * (1 - t) * 3 + 9, 1.);
    rings[22 - i] = {std::pow(z, 2.2) * cw * .85, (1 + z * 9) / 2, 11 + z * 40, 5 + z * 16, t * 340 * (i % 2 ? 1 : -1), .25 + z * .75, cols[i % 6]};
  }
  for (int y = 0; y < ch; y++) for (int x = 0; x < cw; x++) {
    const double dx = x - cw / 2. + .5, dy = y - ch / 2. + .5, d = std::hypot(dx, dy); double an = -1;
    for (auto& q : rings) if (std::abs(d - q.r) < q.half) {
      if (an < 0) an = std::atan2(dy, dx) + 3.14159265;
      double m = std::fmod(an * q.r + q.off, q.dash + q.gap); if (m < 0) m += q.dash + q.gap;
      if (m < q.dash) c.at(x, y) = over(c.at(x, y), alpha(q.c, q.a));
    }
    const double glow = std::max(0., 1 - d / (cw * .16)); if (glow > 0) c.at(x, y) = over(c.at(x, y), alpha("#e8fffb"_c, glow * glow * .8));
  }
  const int k = int(a * 256);
  for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) {
    const Col q = c.at(x * cw / w, y * ch / h); uint32_t& d = px[size_t(y) * w + x]; Col r = 0xFF000000u;
    for (int sft : {0, 8, 16}) { const int o = (d >> sft) & 255, n = (q >> sft) & 255; r |= Col(o + ((n - o) * k >> 8)) << sft; }
    d = r;
  }
  if (a < .05) return;
  begin(px, w, h, scale);
  const int from = trip.past ? 2126 : -500, to = trip.past ? -500 : 2126, yr = int(jsRound(from + (to - from) * e));
  const std::wstring bc = U("bc"), label = yr < 0 ? (game::lang ? bc + L" " + num(-yr) : num(-yr) + L" " + bc) : num(yr) + L" " + U("ce");
  auto line = [&](const std::wstring& q, Style st, float y) { const Col c0 = st.color; st.color = alpha("#0a1c22"_c, a * .55); for (auto [dx, dy] : {std::pair{-2, 0}, {2, 0}, {0, -2}, {0, 3}}) text(q, st, float(dx), y + dy, W, Center); st.color = alpha(c0, a); text(q, st, 0, y, W, Center); };
  line(U(trip.past ? "tunnel1" : "tunnel2"), {20, CREAM}, H / 2 - 62);
  line(label, {std::clamp(W * .08f, 32.f, 72.f), "#f3c65e"_c, true, true, false, 1.2f}, H / 2 - 34);
  end();
}

/* ---------- кадр ---------- */
void init() { menu(); world::backdrop(nullptr, 0, 0, 0); }
void update(double ms) {
  gfx::update(ms);
  for (size_t i = 0; i < timers.size();) if (now >= timers[i].first) { const Fn f = timers[i].second; timers.erase(timers.begin() + i); f(); i = 0; dirty = true; } else i++;
  if (trip.on) {
    trip.t += ms;
    if (trip.t >= 3000 && !trip.out) { trip.out = true; const Fn f = trip.done; f(); }
    if (trip.t >= 3850) trip.on = false;
    dirty = true;
  }
  if (modal && talk.talking()) {  // реплика печатается
    talk.shown += ms / 11; dirty = true;
    if (int(talk.shown) / 8 > talk.beeps && talk.talking()) { talk.beeps = int(talk.shown) / 8; snd::talk(); }
  }
  if (noteTo && now >= noteTo) { noteTo = 0; dirty = true; }
  if (!inMenu && !modal && (!trip.on || trip.out)) { world::update(ms); dirty = true; }
  if (inMenu && !modal) dirty = true;
  static double beat = 0; if (modal && now - beat > 60) { beat = now; dirty = true; }  // собеседник моргает, курсор мигает
}
bool idle() { return !dirty; }

void draw(uint32_t* px, int w, int h, double scale) {
  dirty = false;
  if (trip.on && !trip.out) return drawTunnel(px, w, h, scale);
  if (inMenu) world::backdrop(px, w, h, now); else world::render(px, w, h, scale);
  begin(px, w, h, scale);
  if (inMenu) { if (!modal) drawMenu(); } else if (!modal && !world::locked()) drawHud(scale);
  if (modal) { fill(0, 0, W, H, alpha("#0e181d"_c, .72)); const Fn f = modal; f(); }
  if (!zoomed.empty()) {
    dropZones(); fill(0, 0, W, H, alpha("#0a1013"_c, .95));
    auto& p = D::photo(zoomed);
    if (p.file) photo(zoomed, 16, 16, W - 32, H - 96); else { const float mw = std::min({1100.f, W - 32, (H - 96) * 900 / 520}); gfx::map((W - mw) / 2, 16 + (H - 96 - mw * 520 / 900) / 2, mw); }
    text(T(p.title), body(SAND), 16, H - 66, W - 32, Center); text(std::wstring(p.artist) + L", " + p.lic, small(alpha(SAND, .8)), 16, H - 40, W - 32, Center);
    zone({0, 0, W, H, [] { zoomed.clear(); }});
  }
  if (noteTo && !note.empty()) {
    float natural = 0; for (auto& r : note) natural += width(r.text, r.st);
    const float tw = std::min({natural + 4, 584.f, W * .92f - 36}), th = measure([&] { return text(note, 0, 0, tw); }) + 26;
    const double a = std::min(1., (now - noteFrom) / 220); if (a < 1) dirty = true;
    const float x = (W - tw) / 2, slide = float(14 * (1 - a) * (1 - a)), y = modal ? 4 - slide : H - 26 - th + slide;  // поверх окна — сверху, чтобы не закрывать кнопки
    fill(x - 18, y, tw + 36, th, alpha(NIGHT, a)); fill(x - 18, y, tw + 36, 4, alpha(GOLD, a));
    if (a > .4) text(note, x, y + 14, tw + 1);
  }
  end();
  if (trip.on) drawTunnel(px, w, h, scale);
}

/* ---------- клавиатура ---------- */
void key(int vk, bool shift, bool repeat) {
  if (trip.on && !trip.out) return;
  if (vk == VK_ESCAPE) {
    if (repeat) return;
    if (!zoomed.empty()) { zoomed.clear(); dirty = true; }
    else if (closer) { const Fn f = closer; f(); }
    else if (!inMenu && !world::locked()) settings();
    return;
  }
  if (field && zoomed.empty()) {
    if (vk == VK_BACK) { if (!field->empty()) field->pop_back(); dirty = true; return; }
    if (vk == VK_RETURN) { if (!repeat && fieldEnter) { const Fn f = fieldEnter; f(); dirty = true; } return; }
    if (vk != VK_TAB && vk != VK_PRIOR && vk != VK_NEXT) return;
  }
  if (modal || inMenu || !zoomed.empty()) {
    if (vk == VK_TAB) tab(shift);
    else if ((vk == VK_RETURN || vk == VK_SPACE) && !repeat) activate();
    else if (vk == VK_PRIOR) page(-.85); else if (vk == VK_NEXT) page(.85);
    else if (vk == VK_UP) page(-.16); else if (vk == VK_DOWN) page(.16);
    else if (vk >= '1' && vk <= '9' && !repeat) number(vk - '0');
    else if (vk >= VK_NUMPAD1 && vk <= VK_NUMPAD9 && !repeat) number(vk - VK_NUMPAD0);
    return;
  }
  if (world::locked() || repeat) return;
  if (vk == 'E') world::interact();
  if (vk == 'J') archive();
}
void letter(wchar_t c) { if (field && zoomed.empty() && c >= 32 && c != 127 && field->size() < 40) { *field += c; dirty = true; } }
}  // namespace ui
