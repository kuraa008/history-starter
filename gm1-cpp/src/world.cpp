#include "world.hpp"
#include <cstring>
#include <map>
#include <memory>
#include <random>
#include "art.hpp"
#include "light.hpp"
#include "quiz.hpp"
#include "sound.hpp"
#include "state.hpp"
#include "ui.hpp"

namespace world {
using art::Dir; using art::FW; using art::FH;
using game::s;

constexpr double WALK_SPEED = 108, RUN_SPEED = 168;
constexpr int FOOT = 34;  // строка кадра, на которой стоит персонаж

Input input;

struct Box { double x0, y0, x1, y1; };
struct Actor {
  const Canvas* sheet; Pt p; Pt v{0, 0};
  Dir dir = art::Down; bool flip = false;
  double phase = 0, idle = 0, blink = 2000;
  Line route; size_t next = 1; double wait = 0, speed = 0;
  std::string id; bool mark = false, near = false;
};
struct Prop { Obj o; const std::vector<Canvas>* tex; int frame = 0; double every = 0, t = 0, alpha = 1; bool moves = false; };
struct Spot { std::string act, npc, find, to; Str bark; Pt p; double r; int prop = -1, actor = -1; double h = 0; bool mark = false; };
struct Tuft { int x, y, h; Col c; };
struct Ground { Canvas img, mini; std::vector<uint8_t> water; std::vector<Tuft> tufts; };
enum class Puff { Dust, Smoke, Spark, Mote };
struct Particle { Puff kind; Pt p, v; double t, life; Col c; };

static const MapDef* M = nullptr;
static const Ground* G = nullptr;
static Actor hero;
static std::vector<Actor> people;
static std::vector<Prop> props;
static std::vector<Spot> spots;
static std::vector<Box> solids;
static Box bounds;
static std::vector<Particle> puffs;
static int nearSpot = -1;
static bool isLocked = true;
static double clock_ = 0, saveT = 0, sinceEnter = 0, portalT = -1;
static Pt cam{0, 0}, half{200, 150};
static bool camSnap = true;
static double viewZ = 3, viewL = 0, viewT = 0;

static std::mt19937 rng{std::random_device{}()};
static double rnd(double a = 1) { return std::uniform_real_distribution<double>(0, a)(rng); }
static bool outdoors() { return !M->river.empty(); }

/* ---------- повторяющийся узор для облаков и бликов ---------- */
static const std::vector<float>& cloudTile() {
  static const auto tile = [] {
    std::vector<float> t(256 * 256);
    auto layer = [&](int cells, float k) {
      auto at = [&](int i, int j) { return art::hash((i % cells + cells) % cells + cells * 100, (j % cells + cells) % cells); };
      for (int y = 0; y < 256; y++) for (int x = 0; x < 256; x++) {
        const double fx = x * cells / 256., fy = y * cells / 256.; const int i = int(fx), j = int(fy);
        auto sm = [](double v) { return v * v * (3 - 2 * v); };
        const double u = sm(fx - i), v = sm(fy - j);
        t[y * 256 + x] += float(k * ((at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v));
      }
    };
    layer(5, .55f); layer(11, .3f); layer(23, .15f);
    return t;
  }();
  return tile;
}
static float tile(double x, double y) { return cloudTile()[(int(std::floor(y)) & 255) * 256 + (int(std::floor(x)) & 255)]; }

/* ---------- загрузка карты ---------- */
static const Ground& ground(const MapDef& m) {
  static std::map<std::string, std::unique_ptr<Ground>> cache;
  auto& g = cache[m.id];
  if (g) return *g;
  g = std::make_unique<Ground>();
  if (m.river.empty()) { g->img = art::room(m); return *g; }
  g->img = art::steppe(m);
  const Canvas& im = g->img;
  g->water.resize(im.px.size());
  auto is = [](Col c, std::initializer_list<Col> l) { return std::find(l.begin(), l.end(), c) != l.end(); };
  for (size_t i = 0; i < im.px.size(); i++) g->water[i] = is(im.px[i], {"#2c6c80"_c, "#3b8496"_c, "#57a3ad"_c});
  /* пучки травы там, где нет троп и воды */
  for (int i = 0; i < 6500; i++) {
    const int x = 12 + int(art::hash(i, 501) * (m.w - 24)), y = m.top + 8 + int(art::hash(i, 733) * (m.h - m.top - 14));
    const Col c = im.at(x, y);
    const bool dry = is(c, {"#8c8446"_c, "#a39a52"_c, "#b8ab5c"_c, "#cbbb6c"_c}), green = is(c, {"#6d8040"_c, "#84954a"_c, "#9aa855"_c});
    if (!dry && !green) continue;
    const double k = art::hash(i, 97);
    g->tufts.push_back({x, y, 3 + int(k * 3), green ? (k < .5 ? "#5c7338"_c : "#a9b863"_c) : (k < .5 ? "#7d783c"_c : "#dccd80"_c)});
  }
  /* мини-карта: среднее по квадратам */
  const int k = m.w / 160; g->mini = Canvas(160, m.h / k);
  for (int y = 0; y < g->mini.h; y++) for (int x = 0; x < 160; x++) {
    int r = 0, gr = 0, b = 0;
    for (int j = 0; j < k; j++) for (int i = 0; i < k; i++) { const Col c = im.at(x * k + i, y * k + j); r += (c >> 16) & 255; gr += (c >> 8) & 255; b += c & 255; }
    g->mini.at(x, y) = 0xFF000000u | Col(r / (k * k)) << 16 | Col(gr / (k * k)) << 8 | Col(b / (k * k));
  }
  return *g;
}
static const Canvas* sheet(const std::string& key, const Look& look) {
  static std::map<std::string, std::unique_ptr<Canvas>> cache;
  auto& c = cache[key];
  if (!c) c = std::make_unique<Canvas>(art::charSheet(look));
  return c.get();
}
static void block(double cx, double cy, double w, double h) { solids.push_back({cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2}); }

static void put(const Obj& o) {
  Prop p{o, &art::sprite(o.tex)};
  p.every = o.anim ? o.anim : o.find.empty() ? 140 : 420;
  p.t = rnd(500);
  p.moves = p.tex->size() > 1 && (o.anim || o.swap || o.tex == "relic" || o.tex == "capsule");
  if (o.sw) block(o.x, o.y - o.sh / 2 - (o.flat ? 11 : 2), o.sw, o.sh);
  if (!o.act.empty() || !o.find.empty())
    spots.push_back({.act = o.act.empty() ? "find" : o.act, .find = o.find, .to = o.to, .p = {o.x, o.y - (o.flat ? 34 : 6)}, .r = o.r ? o.r : 34, .prop = int(props.size()), .h = double((*p.tex)[0].h)});
  props.push_back(std::move(p));
}
static void scatter() {
  int n = 0;
  for (int i = 0; n < M->scatter && i < 2000; i++) {
    const double x = 20 + art::hash(i, 7) * (M->w - 40), y = M->top + 14 + art::hash(i, 31) * (M->h - M->top - 30);
    auto near = [&](const Line& l, double d) { return art::segDist(x, y, l) < d; };
    auto loop = [&](Line l) { l.push_back(l[0]); return near(l, 26); };
    if (near(M->river, 44) || std::any_of(M->paths.begin(), M->paths.end(), [&](auto& p) { return near(p, 34); })) continue;
    if (std::any_of(M->yards.begin(), M->yards.end(), [&](auto& q) { return std::hypot(x - q.x, y - q.y) < q.r + 26; })) continue;
    if (std::any_of(M->objects.begin(), M->objects.end(), [&](auto& o) { return std::abs(o.x - x) < (o.sw ? o.sw / 2 : 20) + 34 && std::abs(o.y - 14 - y) < 62; })) continue;
    if (std::any_of(M->npcs.begin(), M->npcs.end(), [&](auto& q) { return loop(q.route); }) || std::any_of(M->walkers.begin(), M->walkers.end(), [&](auto& q) { return loop(q.route); })) continue;
    const double k = art::hash(i, 77);
    Obj o{.tex = y < 260 ? (k < .7 ? "spruce" : "rock") : k < .28 ? "tree" : k < .8 ? "bush" : "rock", .x = jsRound(x), .y = jsRound(y)};
    if (o.tex == "rock") { o.sw = 20; o.sh = 8; } else if (o.tex != "bush") { o.sw = 8; o.sh = 6; }
    put(o); n++;
  }
}
static void person(const Canvas* tex, const Line& route, Spot spot) {
  Actor a{.sheet = tex, .p = route[0]};
  a.route = route; a.wait = 600 + rnd(1500); a.speed = 26 + rnd(8); a.id = spot.npc; a.blink = rnd(4000); a.idle = rnd(1600);
  spot.p = a.p; spot.r = 34; spot.h = 38; spot.actor = int(people.size());
  spots.push_back(spot); people.push_back(std::move(a));
}

void go(const std::string& id, std::optional<Pt> at) {
  M = &mapDef(id); G = &ground(*M);
  props.clear(); people.clear(); spots.clear(); solids.clear(); puffs.clear();
  input = {}; nearSpot = -1; portalT = -1; sinceEnter = 0; saveT = 0; camSnap = true;
  const double top = M->top ? M->top : 66, side = outdoors() ? 10 : 16;
  bounds = {side, top, M->w - side, M->h - 18.};
  for (auto& o : M->objects) put(o);
  if (M->scatter) scatter();
  if (outdoors()) for (double y = M->top - 10; y < M->h; y += 12) {  // вода непроходима, кроме моста
    if (std::abs(y + 6 - M->bridge.y) < 16) continue;
    double x0 = 1e9, x1 = -1;
    for (double x = 950; x < 1220; x += 4) if (art::segDist(x, y + 6, M->river) < 23) { x0 = std::min(x0, x); x1 = std::max(x1, x); }
    if (x1 > 0) block((x0 + x1) / 2, y + 6, x1 - x0, 12);
  }
  hero = Actor{.sheet = sheet("hero", art::HERO), .p = at ? *at : M->spawn};
  for (auto& n : M->npcs) person(sheet(n.id, D::npc(n.id).look), n.route, {.act = "npc", .npc = n.id});
  int i = 0;
  for (auto& w : M->walkers) person(sheet(id + std::to_string(i++), w.look), w.route, {.act = "bark", .bark = w.bark});
  if (s) { s->loc = id; s->pos = at; game::save(); }
  refresh(); ui::entered(id);
}
bool active() { return M; }
void lock(bool on) { isLocked = on; if (on) { input = {}; nearSpot = -1; } }
bool locked() { return isLocked; }

static bool portalOn() { return outdoors() ? game::expeditionDone() : game::knows("professor.mission"); }
void refresh() {
  if (!M || !s) return;
  for (auto& q : spots) {
    if (!q.find.empty()) q.mark = !s->finds.count(q.find);
    if (!q.npc.empty()) {
      auto& n = D::npc(q.npc);
      bool todo = std::any_of(n.topics.begin(), n.topics.end(), [&](auto& t) { return t.key && !s->seen.count(n.id + "." + t.id); });
      if (n.id == "professor" && s->stage == game::Back) todo = true;
      people[q.actor].mark = q.mark = todo;
    }
    if (q.act == "portal") props[q.prop].tex = &art::sprite(portalOn() ? "portal_on" : "portal_off");
    if (q.act == "door" && q.to == "hall") props[q.prop].tex = &art::sprite(game::after(game::Exam) ? "door_open" : "door");
  }
}
void remember() {
  if (!M || !s || portalT >= 0) return;
  s->loc = M->id; s->pos = Pt{jsRound(hero.p.x), jsRound(hero.p.y)}; game::save();
}

/* ---------- движение ---------- */
static bool blocked(double x, double y) {
  const Box b{x - 6, y - 6, x + 6, y + 1};
  if (b.x0 < bounds.x0 || b.x1 > bounds.x1 || b.y0 < bounds.y0 || b.y1 > bounds.y1) return true;
  for (auto& q : solids) if (b.x0 < q.x1 && b.x1 > q.x0 && b.y0 < q.y1 && b.y1 > q.y0) return true;
  return false;
}
static void puff(Puff k, Pt p, Pt v, double life, Col c) { if (puffs.size() < 260) puffs.push_back({k, p, v, 0, life, c}); }

static void animate(Actor& a, double ms) {
  const double sp = std::hypot(a.v.x, a.v.y);
  if (sp > 6) {
    if (std::abs(a.v.x) > std::abs(a.v.y) * 1.05) { a.dir = art::Side; a.flip = a.v.x < 0; } else a.dir = a.v.y < 0 ? art::Up : art::Down;
    if (a.phase == 0) a.phase = 1;                         // сразу начинаем с шага
    a.phase += sp * ms / 1000 / (24 + sp * .3) * art::WALK;  // чем быстрее, тем шире шаг
    if (a.phase >= art::WALK) a.phase -= art::WALK - .001;
    a.idle = 0;
  } else { a.phase = 0; a.idle += ms; }
  if ((a.blink -= ms) < -130) a.blink = 2400 + rnd(3200);
}
static bool onWood(Pt p) { return !outdoors() || (std::abs(p.x - M->bridge.x) < 44 && std::abs(p.y - M->bridge.y) < 15); }

static void moveHero(double ms) {
  double tx = 0, ty = 0;
  if (!isLocked) {
    tx = input.right - input.left; ty = input.down - input.up;
    const double l = std::hypot(tx, ty), v = input.run ? RUN_SPEED : WALK_SPEED;
    if (l > 0) { tx *= v / l; ty *= v / l; }
  }
  /* разгон чуть медленнее торможения */
  const double k = 1 - std::exp(-ms / (tx || ty ? 85 : 55));
  hero.v.x += (tx - hero.v.x) * k; hero.v.y += (ty - hero.v.y) * k;
  if (!tx && !ty && std::hypot(hero.v.x, hero.v.y) < 5) hero.v = {0, 0};
  const double dx = hero.v.x * ms / 1000, dy = hero.v.y * ms / 1000;
  const int n = std::max(1, int(std::ceil(std::max(std::abs(dx), std::abs(dy)) / 1.5)));
  for (int i = 0; i < n; i++) {
    if (!blocked(hero.p.x + dx / n, hero.p.y)) hero.p.x += dx / n; else hero.v.x = 0;
    if (!blocked(hero.p.x, hero.p.y + dy / n)) hero.p.y += dy / n; else hero.v.y = 0;
  }
  const int was = int(hero.phase);
  animate(hero, ms);
  const int now = int(hero.phase);
  if (now != was && (now == 2 || now == 6)) {  // нога коснулась земли
    const bool hard = onWood(hero.p);
    snd::step(hard);
    if (!hard) for (int i = 0; i < (input.run ? 5 : 2); i++)
      puff(Puff::Dust, {hero.p.x - hero.v.x * .03 + rnd(6) - 3, hero.p.y - rnd(2)}, {-hero.v.x * .12 + rnd(10) - 5, -4 - rnd(8)}, 320 + rnd(260), "#d9c08c"_c);
  }
}
static void movePerson(Actor& a, double ms) {
  a.near = std::hypot(a.p.x - hero.p.x, a.p.y - hero.p.y) < 32;
  Pt want{0, 0};
  if (a.near) {
    const double ex = hero.p.x - a.p.x, ey = hero.p.y - a.p.y;
    a.dir = std::abs(ex) > std::abs(ey) ? art::Side : ey < 0 ? art::Up : art::Down; a.flip = ex < 0;
  } else if (a.wait > 0) a.wait -= ms;
  else {
    const Pt t = a.route[a.next]; const double dx = t.x - a.p.x, dy = t.y - a.p.y, l = std::hypot(dx, dy);
    if (l < 1) { a.next = (a.next + 1) % a.route.size(); a.wait = 500 + rnd(1800); }
    else { const double v = std::min(a.speed, 8 + l * 2.5); want = {dx / l * v, dy / l * v}; }  // перед остановкой замедляется
  }
  if (a.near) a.v = {0, 0};
  else { const double k = 1 - std::exp(-ms / 110); a.v.x += (want.x - a.v.x) * k; a.v.y += (want.y - a.v.y) * k; }
  a.p.x += a.v.x * ms / 1000; a.p.y += a.v.y * ms / 1000;
  animate(a, ms);
}

void update(double ms) {
  if (!M) return;
  ms = std::min(ms, 50.); clock_ += ms; sinceEnter += ms;
  if (portalT < 0) moveHero(ms);
  else {
    portalT += ms; hero.v = {0, 0}; hero.dir = art::Up; animate(hero, ms);
    if (rnd() < .5) { const Spot* q = nullptr; for (auto& x : spots) if (x.act == "portal") q = &x; if (q) { const double a = rnd(6.28), r = 40 + rnd(26); puff(Puff::Mote, {props[q->prop].o.x + std::cos(a) * r, props[q->prop].o.y - 52 + std::sin(a) * r}, {-std::cos(a) * r * 1.6, -std::sin(a) * r * 1.6}, 560, "#c8fff5"_c); } }
  }
  for (auto& a : people) movePerson(a, ms);
  for (auto& q : spots) if (q.actor >= 0) q.p = people[q.actor].p;

  for (auto& p : props) {
    if (p.moves && (p.t += ms) > p.every) { p.t = 0; p.frame = (p.frame + 1) % int(p.tex->size()); }
    if (p.frame >= int(p.tex->size())) p.frame = 0;
    /* высокий предмет становится прозрачным, если герой за ним */
    const Canvas& c = (*p.tex)[0];
    const bool hides = !p.o.flat && c.h >= 40 && p.o.swap == false && p.o.act != "door" && std::abs(hero.p.x - p.o.x) < c.w / 2. - 1 && hero.p.y < p.o.y && hero.p.y > p.o.y - c.h + 10;
    p.alpha += ((hides ? .45 : 1) - p.alpha) * (1 - std::exp(-ms / 110));
    if (p.alpha > .99) p.alpha = 1;
    const std::string& k = p.o.tex;
    if (k == "fire") {
      if (rnd() < ms / 90) puff(Puff::Smoke, {p.o.x + rnd(6) - 3, p.o.y - 26}, {3 + rnd(5), -15 - rnd(8)}, 1500 + rnd(900), "#8f8a84"_c);
      if (rnd() < ms / 130) puff(Puff::Spark, {p.o.x + rnd(8) - 4, p.o.y - 18}, {rnd(16) - 8, -26 - rnd(24)}, 500 + rnd(500), "#ffc966"_c);
    } else if (k == "forge") {
      if (rnd() < ms / 140) puff(Puff::Smoke, {p.o.x + rnd(6) - 3, p.o.y - 45}, {3 + rnd(5), -13 - rnd(6)}, 1600 + rnd(800), "#77716b"_c);
      if (rnd() < ms / 260) puff(Puff::Spark, {p.o.x + rnd(10) - 5, p.o.y - 12}, {rnd(26) - 13, -18 - rnd(18)}, 380 + rnd(300), "#ffd98a"_c);
    } else if (k == "yurt" && rnd() < ms / 420) puff(Puff::Smoke, {p.o.x + rnd(4) - 2, p.o.y - 61}, {3 + rnd(4), -9 - rnd(5)}, 2000 + rnd(900), "#a39d95"_c);
    else if (p.o.swap && portalOn() && rnd() < ms / 120) puff(Puff::Mote, {p.o.x + rnd(56) - 28, p.o.y - 20 - rnd(60)}, {rnd(8) - 4, -12 - rnd(10)}, 700 + rnd(500), "#8ff5e4"_c);
  }
  for (auto& p : puffs) { p.t += ms; p.p.x += p.v.x * ms / 1000; p.p.y += p.v.y * ms / 1000; if (p.kind == Puff::Dust) { p.v.x *= .95; p.v.y *= .95; } }
  std::erase_if(puffs, [](const Particle& p) { return p.t >= p.life; });

  /* ближайшее, с чем можно взаимодействовать */
  nearSpot = -1; double best = 34;
  if (!isLocked) for (size_t i = 0; i < spots.size(); i++) {
    const double d = std::hypot(spots[i].p.x - hero.p.x, spots[i].p.y - hero.p.y) - (spots[i].r - 34);
    if (d < best) { best = d; nearSpot = int(i); }
  }
  /* камера плавно догоняет и чуть смотрит вперёд */
  const Pt to{std::clamp(hero.p.x + hero.v.x * .22, std::min(half.x, M->w / 2.), std::max(M->w - half.x, M->w / 2.)), std::clamp(hero.p.y - 14 + hero.v.y * .16, std::min(half.y, M->h / 2.), std::max(M->h - half.y, M->h / 2.))};
  const double k = camSnap ? 1 : 1 - std::exp(-ms / 130); camSnap = false;
  cam.x += (to.x - cam.x) * k; cam.y += (to.y - cam.y) * k;
  if (!isLocked && (saveT += ms) > 1500) { saveT = 0; remember(); }
}

/* ---------- рисование ---------- */
static Canvas view;                  // кадр в пикселях мира
static std::vector<uint8_t> front;   // чем закрыт герой: 0 — ничем, 255 — непрозрачным предметом
static light::Shadows shadows;
static light::Lights lights;

static int frameOf(const Actor& a) { return a.phase > 0 ? int(a.phase) % art::WALK : a.blink < 0 ? art::BLINK : 0; }
static int breath(const Actor& a) { return a.phase == 0 && std::fmod(a.idle, 1700) > 1000 ? 1 : 0; }  // вдох опускает плечи на пиксель
static int footRow(const Canvas& c) {  // нижняя непрозрачная строка
  static std::map<const Canvas*, int> cache;
  auto [it, fresh] = cache.try_emplace(&c, c.h - 1);
  if (fresh) for (int y = c.h - 1; y >= 0; y--) { bool any = false; for (int x = 0; x < c.w; x++) any |= (c.at(x, y) >> 24) > 60; if (any) { it->second = y; break; } }
  return it->second;
}
static void drawProp(const Prop& p, int ox, int oy, bool overHero) {
  const Canvas& c = (*p.tex)[p.frame];
  const int x = int(std::floor(p.o.x - c.w / 2.)) - ox, y = int(p.o.y) - c.h - oy;
  if (x > view.w || x + c.w < 0 || y > view.h || y + c.h < 0) return;
  const std::string& k = p.o.tex;
  const double amp = k == "tree" || k == "spruce" ? 1.7 : k == "bush" ? 1.1 : 0;
  const double wind = amp ? std::sin(clock_ * .0013 + p.o.x * .02) * .7 + std::sin(clock_ * .0031 + p.o.x * .05) * .3 : 0;
  for (int j = 0; j < c.h; j++) {
    const int sway = amp ? int(std::lround(wind * amp * std::pow(1 - double(j) / c.h, 1.2))) : 0;
    view.blit(c, 0, j, c.w, 1, x + sway, y + j, p.o.flip, p.alpha);
    if (overHero && y + j >= 0 && y + j < view.h)
      for (int i = 0; i < c.w; i++) { const int vx = x + sway + i; if (vx >= 0 && vx < view.w) { const int a = int((c.at(p.o.flip ? c.w - 1 - i : i, j) >> 24) * p.alpha); uint8_t& f = front[size_t(y + j) * view.w + vx]; f = uint8_t(std::max<int>(f, a)); } }
  }
}
static void drawPerson(const Actor& a, int ox, int oy, bool overHero) {
  const int x = int(std::lround(a.p.x)) - 12 - ox, y = int(std::lround(a.p.y)) - FOOT - oy, sx = frameOf(a) * FW, sy = a.dir * FH, b = breath(a);
  const bool f = a.dir == art::Side && a.flip;
  view.blit(*a.sheet, sx, sy + 24, FW, FH - 24, x, y + 24, f);
  view.blit(*a.sheet, sx, sy, FW, 24, x, y + b, f);
  if (overHero) for (int j = 0; j < FH; j++) for (int i = 0; i < FW; i++) {
    const int vx = x + i, vy = y + j;
    if (vx >= 0 && vy >= 0 && vx < view.w && vy < view.h && (a.sheet->at(sx + (f ? FW - 1 - i : i), sy + j) >> 24) > 60) front[size_t(vy) * view.w + vx] = 255;
  }
}
static void dot(int x, int y, int w, int h, Col c, double a) { view.rect(x, y, w, h, (Col(std::clamp(a, 0., 1.) * 255) << 24) | (c & 0xFFFFFF)); }

static void compose(int ox, int oy) {
  const bool out = outdoors();
  const double t = clock_ / 1000;
  /* земля и вода */
  for (int y = 0; y < view.h; y++) for (int x = 0; x < view.w; x++) {
    const int gx = std::clamp(x + ox, 0, M->w - 1), gy = std::clamp(y + oy, 0, M->h - 1);
    Col c = G->img.at(gx, gy);
    if (out && G->water[size_t(gy) * M->w + gx]) {
      const float a = tile(gx * 1.6 + std::sin(gy * .11 + t) * 5, gy * 4.6 - t * 42), b = tile(gx * 2.3 + 90, gy * 3.1 - t * 64);
      const float k = a * .6f + b * .4f;
      if (k > .64f) c = "#a9dbe0"_c; else if (k > .58f) c = "#6cb4bf"_c; else if (k < .33f) c = "#286478"_c;
    }
    view.at(x, y) = c;
  }
  /* трава: колышется от ветра и отклоняется от героя */
  if (out) for (auto& g : G->tufts) {
    const int x = g.x - ox, y = g.y - oy;
    if (x < -4 || y < -2 || x > view.w + 4 || y > view.h + 8) continue;
    double bend = std::sin(t * 1.7 + g.x * .035 + g.y * .02) * 1.3;
    const double hx = g.x - hero.p.x, hy = g.y - hero.p.y;
    if (std::abs(hx) < 11 && std::abs(hy) < 7) bend = hx < 0 ? -2.4 : 2.4;
    for (int b = -1; b <= 1; b++) for (int j = 0; j < g.h - std::abs(b); j++) { const int px = x + b + int(std::lround(b * j * .5 + bend * j / g.h)); if (px >= 0 && px < view.w && y - j >= 0 && y - j < view.h) view.at(px, y - j) = g.c; }
  }
  for (auto& p : props) if (p.o.flat) drawProp(p, ox, oy, false);

  /* тени */
  const light::Sun sun = out ? light::Sun{.62, .34, .44} : light::Sun{.16, .2, .36};
  shadows.begin(view.w, view.h);
  auto cast = [&](const Actor& a, double k) {
    const int x = int(std::lround(a.p.x)) - ox, y = int(std::lround(a.p.y)) - oy;
    shadows.cast(*a.sheet, frameOf(a) * FW, a.dir * FH, FW, FOOT, x - 12, y - 1, a.dir == art::Side && a.flip, sun, k);
    shadows.contact(x, y - 1, 8, 3, k);
  };
  for (auto& p : props) {
    if (p.o.flat || p.o.act == "door" || p.o.tex == "wallmap") continue;
    const Canvas& c = (*p.tex)[p.frame];
    const int foot = footRow(c), y = int(p.o.y) - c.h + foot - oy, x = int(std::floor(p.o.x - c.w / 2.)) - ox;
    shadows.cast(c, 0, 0, c.w, foot + 1, x, y, p.o.flip, sun);
    if (p.o.sw) shadows.contact(x + c.w / 2, y - 1, p.o.sw * .56, std::max(2., p.o.sh * .3), .85);
  }
  for (auto& a : people) cast(a, 1);
  cast(hero, portalT < 0 ? 1 : std::max(0., 1 - portalT / 700));
  shadows.apply(view, sun.strength);

  /* предметы и люди — по глубине */
  struct Item { double depth; const Prop* p; const Actor* a; };
  static std::vector<Item> order; order.clear();
  for (auto& p : props) if (!p.o.flat) order.push_back({p.o.y, &p, nullptr});
  for (auto& a : people) order.push_back({a.p.y, nullptr, &a});
  std::stable_sort(order.begin(), order.end(), [](auto& a, auto& b) { return a.depth < b.depth; });
  front.assign(view.px.size(), 0);
  const double hd = portalT < 0 ? hero.p.y : 1e9;
  for (auto& i : order) { if (i.p) drawProp(*i.p, ox, oy, i.depth > hd); else drawPerson(*i.a, ox, oy, i.depth > hd); }
  for (auto& p : puffs) {
    const double k = p.t / p.life; const int x = int(p.p.x) - ox, y = int(p.p.y) - oy;
    if (p.kind == Puff::Dust) { const int r = 1 + int(k * 2); dot(x, y, r, r, p.c, .6 * (1 - k)); }
    else if (p.kind == Puff::Smoke) { const int r = 2 + int(k * 5); dot(x - r / 2, y - r / 2, r, r, p.c, .34 * (1 - k) * std::min(1., k * 6)); dot(x - r / 2 + 1, y - r / 2 - 1, std::max(1, r - 2), r + 2, p.c, .2 * (1 - k)); }
  }

  /* свет */
  if (out) lights.begin(view.w, view.h, 1.05f, 1.01f, .95f);
  else if (M->hall) lights.begin(view.w, view.h, .72f, .8f, .88f);
  else lights.begin(view.w, view.h, .84f, .87f, .92f);
  if (out) for (int y = std::max(0, 186 - oy); y < view.h; y++) for (int x = 0; x < view.w; x++) {  // тени облаков плывут по степи
    const float n = tile((x + ox) / 4. - t * 2.6, (y + oy) / 3. - t * .9), k = std::clamp((n - .5f) * 6, 0.f, 1.f);
    if (k > 0) lights.dim(x, y, 1 - k * .17f);
  }
  auto lamp = [&](double x, double y, double r, Col c, double p) { lights.lamp(x - ox, y - oy, r, c, p); };
  if (!out && !M->hall) { lamp(M->w * .25, 190, 230, "#fff2d6"_c, .26); lamp(M->w * .75, 190, 230, "#fff2d6"_c, .26); lamp(320, 330, 220, "#fff2d6"_c, .2); }
  for (auto& p : props) {
    const std::string& k = p.o.tex; const double x = p.o.x, y = p.o.y, f = std::sin(t * 11 + x) * .06 + std::sin(t * 17.3 + y) * .05;
    if (k == "fire") lamp(x, y - 10, 88 + f * 60, "#ffa552"_c, .34 + f * .7);
    else if (k == "forge") lamp(x, y - 4, 62 + f * 40, "#ff9a4a"_c, .32 + f * .7);
    else if (k == "holo") lamp(x, y - 14, 125, "#8fe6dc"_c, .34 + std::sin(t * 2) * .04);
    else if (k == "desk") lamp(x, y - 20, 44, "#62e6d2"_c, .2);
    else if (k == "server") lamp(x, y - 14, 34, "#62e6d2"_c, .16);
    else if (k == "caseg") lamp(x, y - 22, 34, "#ffd98a"_c, .24);
    else if (p.o.swap && portalOn()) lamp(x, y - 40, 135, "#5ff0dc"_c, .3 + std::sin(t * 3) * .05 + (portalT > 0 ? portalT / 1000 : 0));
    else if ((k == "relic" || k == "capsule") && s && !s->finds.count(p.o.find)) lamp(x, y - 10, 34 + std::sin(t * 3 + x) * 4, k == "relic" ? "#ffd166"_c : "#62e6d2"_c, .28);
    else if (k == "door_open" || (p.o.act == "door" && p.tex == &art::sprite("door_open"))) lamp(x, y, 60, "#62e6d2"_c, .34);
  }
  const double cx = view.w / 2., cy = view.h / 2.;  // края кадра чуть темнее
  for (int y = 0; y < view.h; y++) for (int x = 0; x < view.w; x++) {
    const double dx = (x - cx) / cx, dy = (y - cy) / cy, d = (dx * dx + dy * dy) * .5;
    if (d > .4) lights.dim(x, y, float(1 - (d - .4) * .38));
  }
  lights.apply(view);

  /* искры и значки светятся сами */
  for (auto& p : puffs) {
    const double k = p.t / p.life; const int x = int(p.p.x) - ox, y = int(p.p.y) - oy;
    if (p.kind == Puff::Spark) dot(x, y, 1, 1, p.c, 1 - k);
    if (p.kind == Puff::Mote) dot(x, y, k < .5 ? 2 : 1, k < .5 ? 2 : 1, p.c, .9 * (1 - k));
  }
  const Canvas& mark = art::sprite("mark")[0];
  for (auto& q : spots) if (q.mark && (isLocked || &q != spots.data() + nearSpot)) {
    double x = q.p.x, y;
    if (q.actor >= 0) { if (people[q.actor].near) continue; y = q.p.y - 37 + std::sin(t * 3.85) * 2; }
    else { const Prop& p = props[q.prop]; x = p.o.x; y = p.o.y - q.h + (p.o.r ? 2 : -2) - 2 + std::cos(t * 6.04) * 2; }
    view.blit(mark, int(std::lround(x)) - 5 - ox, int(std::lround(y)) - 14 - oy);
  }
}

/* Герой рисуется уже на экране, без округления до пикселя мира: поэтому при ходьбе не дрожит. */
static void drawHero(uint32_t* dst, int W, int H, double z, double L, double T, int ox, int oy) {
  double x = hero.p.x, y = hero.p.y, size = 1, alpha = 1;
  if (portalT >= 0) {
    const double k = std::min(1., portalT / 1000), e = 1 - std::cos(k * 1.5707963);
    for (auto& q : spots) if (q.act == "portal") { const Obj& o = props[q.prop].o; x += (o.x - x) * e; y += (o.y - 18 - y) * e; }
    size = 1 - .45 * e; alpha = 1 - e;
  }
  const int sx = frameOf(hero) * FW, sy = hero.dir * FH, b = breath(hero);
  const bool flip = hero.dir == art::Side && hero.flip;
  const double px = z * size, left = std::round((x - L) * z - 12 * px), top = std::round((y - T) * z - FOOT * px);
  for (int j = std::max(0, int(top)); j < std::min(H, int(top + (FH + 1) * px)); j++) for (int i = std::max(0, int(left)); i < std::min(W, int(left + FW * px)); i++) {
    int u = int((i - left) / px), v = int((j - top) / px);
    if (b && v <= 24) v--;  // верх тела опущен на вдохе
    if (u < 0 || u >= FW || v < 0 || v >= FH) continue;
    const Col c = hero.sheet->at(sx + (flip ? FW - 1 - u : u), sy + v);
    if (!(c >> 24)) continue;
    const size_t at = size_t(std::clamp(int(std::floor(j / z + T)) - oy, 0, view.h - 1)) * view.w + std::clamp(int(std::floor(i / z + L)) - ox, 0, view.w - 1);
    const double a = alpha * (1 - front[at] / 255.);
    if (a <= 0) continue;
    const float* l = lights.data() + at * 3;  // герой освещён так же, как место под ним
    uint32_t& d = dst[size_t(j) * W + i];
    auto ch = [&](int s, float k) { return Col(std::min(255., ((c >> s) & 255) * double(k)) * a + ((d >> s) & 255) * (1 - a)) << s; };
    d = 0xFF000000u | ch(16, l[0]) | ch(8, l[1]) | ch(0, l[2]);
  }
}

void render(uint32_t* dst, int W, int H, double scale) {
  if (!M) return;
  double z = std::max(2., std::round(std::clamp(std::round(std::min(W, H) / scale / 250), 2., 4.) * scale));
  z = std::max(z, std::ceil(std::max(W / double(M->w), H / double(M->h))));
  half = {W / z / 2, H / z / 2};
  Pt c = cam;
  if (portalT >= 0) {
    const double k = 1 - std::cos(std::min(1., portalT / 1100) * 1.5707963);
    z *= 1 + .8 * k;
    c.x += (hero.p.x - c.x) * k; c.y += (hero.p.y - 30 - c.y) * k;
    if (portalT < 900) { c.x += (rnd(2) - 1) * 1.6; c.y += (rnd(2) - 1) * 1.6; }
  }
  const double vw = W / z, vh = H / z;
  const double L = std::round(std::clamp(c.x - vw / 2, 0., std::max(0., M->w - vw)) * z) / z, T = std::round(std::clamp(c.y - vh / 2, 0., std::max(0., M->h - vh)) * z) / z;
  viewZ = z; viewL = L; viewT = T;
  const int ox = int(std::floor(L)), oy = int(std::floor(T)), cw = int(std::ceil(vw)) + 2, ch = int(std::ceil(vh)) + 2;
  if (view.w != cw || view.h != ch) view = Canvas(cw, ch);
  compose(ox, oy);

  static std::vector<int> xs; xs.resize(W);
  for (int i = 0; i < W; i++) xs[i] = std::clamp(int(std::floor(L + (i + .5) / z)) - ox, 0, cw - 1);
  int prev = -1;
  for (int j = 0; j < H; j++) {
    const int sy = std::clamp(int(std::floor(T + (j + .5) / z)) - oy, 0, ch - 1);
    uint32_t* row = dst + size_t(j) * W;
    if (sy == prev) { std::memcpy(row, row - W, size_t(W) * 4); continue; }
    const Col* src = &view.px[size_t(sy) * cw];
    for (int i = 0; i < W; i++) row[i] = src[xs[i]];
    prev = sy;
  }
  drawHero(dst, W, H, z, L, T, ox, oy);

  auto cover = [&](int r, int g, int b, double a) {
    if (a <= 0) return;
    const int k = int(a * 256);
    for (size_t i = 0, n = size_t(W) * H; i < n; i++) {
      const Col p = dst[i]; const int pr = (p >> 16) & 255, pg = (p >> 8) & 255, pb = p & 255;
      dst[i] = 0xFF000000u | Col(pr + ((r - pr) * k >> 8)) << 16 | Col(pg + ((g - pg) * k >> 8)) << 8 | Col(pb + ((b - pb) * k >> 8));
    }
  };
  if (portalT >= 0) cover(140, 245, 228, std::min(.85, portalT / 1150));
  cover(16, 28, 34, 1 - sinceEnter / 450);
}

void backdrop(uint32_t* dst, int W, int H, double ms) {
  const MapDef& m = mapDef("steppe"); const Canvas& im = ground(m).img;
  if (!dst) return;
  const double z = std::max({1., std::round(H / 250.), std::ceil(W / double(m.w))}), vw = W / z;
  const double L = std::round((m.w - vw) * (.5 - .5 * std::cos(ms / 60000)) * z) / z;  // взгляд медленно скользит вдоль гор
  static std::vector<int> xs; xs.resize(W);
  for (int i = 0; i < W; i++) xs[i] = std::clamp(int(L + (i + .5) / z), 0, m.w - 1);
  for (int j = 0; j < H; j++) {
    const Col* src = &im.px[size_t(std::min(m.h - 1, int(j / z))) * m.w]; uint32_t* row = dst + size_t(j) * W;
    for (int i = 0; i < W; i++) row[i] = src[xs[i]];
  }
}

std::optional<Hint> hint() {
  if (nearSpot < 0 || isLocked) return {};
  const Spot& q = spots[nearSpot];
  const double top = q.actor >= 0 ? q.p.y - 46 : std::max(props[q.prop].o.y - q.h - 6, viewT + 30);
  return Hint{q.act, q.npc, q.find, (q.p.x - viewL) * viewZ, (top - viewT) * viewZ};
}

static void enterPortal() {
  const bool era = outdoors();
  if (!portalOn()) {
    if (!era) return ui::toast(game::U("needmission"));
    std::wstring left; const char* kinds[] = {"keys", "clues", "art", "doc", "place"}; const auto q = game::quests();
    for (int i = 0; i < 5; i++) if (!game::count(kinds[i]).full()) left += (left.empty() ? L" " : L"; ") + q[i + 2].text + L" " + q[i + 2].count;
    return ui::toast(game::U("portalwait") + left, 6500);
  }
  remember(); lock(true); snd::portal(); portalT = 0;
  ui::later(1050, [era] {
    ui::tunnel(!era, [era] { game::reach(era ? game::Back : game::Era); go(era ? "lab" : "steppe"); lock(false); });
  });
}
void interact() {
  if (isLocked || nearSpot < 0) return;
  const Spot q = spots[nearSpot];
  if (q.act == "npc") ui::dialog(q.npc);
  else if (q.act == "bark") ui::toast(game::T(q.bark));
  else if (q.act == "find") ui::find(q.find);
  else if (q.act == "pult") quiz::open();
  else if (q.act == "portal") enterPortal();
  else if (q.act == "door") {
    if (q.to == "hall" && !game::after(game::Exam)) return ui::toast(game::U("doorlocked"));
    go(q.to, q.to == "lab" ? Pt{574, 92} : Pt{60, 92});
  }
}

const Canvas* minimap() {
  if (!M || !outdoors()) return nullptr;
  static Canvas c; c = G->mini;
  const double k = 160. / M->w;
  auto pin = [&](Pt p, Col col, double r) {
    const int x = int(p.x * k - r), y = int(p.y * k - r), d = int(r * 2);
    c.rect(x - 1, y - 1, d + 2, d + 2, "#1d1410"_c); c.rect(x, y, d, d, col);
  };
  for (auto& q : spots) {
    if (q.act == "portal") pin(q.p, portalOn() ? "#62e6d2"_c : "#8b9aa0"_c, 2);
    else if (!q.find.empty()) { if (q.mark) pin(q.p, "#f0b94a"_c, 1); }
    else if (!q.npc.empty()) pin(q.p, q.mark ? "#e2543f"_c : "#efe3c8"_c, 1.5);
  }
  pin(hero.p, "#ffffff"_c, 2);
  return &c;
}
}  // namespace world
