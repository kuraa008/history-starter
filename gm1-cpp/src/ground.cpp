// Земля: степь с горами и рекой, полы лаборатории.
#include "art.hpp"
#include "pixel.hpp"

namespace art {
using std::abs; using std::hypot; using std::max; using std::min;

// Промежуточные числа перемножаются в double, как в исходной версии игры: от этого зависит узор земли.
double hash(double x, double y) {
  const int32_t h = int32_t(uint32_t(int64_t(x * 374761393.0 + y * 668265263.0)));
  const int32_t a = h ^ int32_t(uint32_t(h) >> 13);
  const uint32_t b = uint32_t(int64_t(double(a) * 1274126177.0));
  return (b ^ (b >> 16)) / 4294967296.0;
}
double noise(double x, double y) {
  const double i = std::floor(x), j = std::floor(y);
  auto s = [](double v) { return v * v * (3 - 2 * v); };
  const double u = s(x - i), v = s(y - j);
  return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v;
}
double segDist(double px, double py, const Line& l) {
  double m = 1e9;
  for (size_t i = 0; i + 1 < l.size(); i++) {
    const double ax = l[i].x, ay = l[i].y, dx = l[i + 1].x - ax, dy = l[i + 1].y - ay;
    const double t = max(0., min(1., ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
    m = min(m, hypot(px - ax - t * dx, py - ay - t * dy));
  }
  return m;
}

Canvas steppe(const MapDef& M) {
  const Cols grass = {"#8c8446"_c, "#a39a52"_c, "#b8ab5c"_c, "#cbbb6c"_c}, green = {"#6d8040"_c, "#84954a"_c, "#9aa855"_c}, dirt = {"#a98353"_c, "#c09a66"_c, "#d2ae79"_c},
             sand = {"#cdb47c"_c, "#dfc992"_c}, water = {"#2c6c80"_c, "#3b8496"_c, "#57a3ad"_c}, far = {"#5c6f80"_c, "#778a98"_c, "#93a4ac"_c},
             near = {"#4d5348"_c, "#6b6d58"_c, "#8c8a6c"_c}, snow = {"#c4d2da"_c, "#eef4f5"_c}, sky = {"#9cc3cf"_c, "#e4dcc0"_c}, wood = {"#8a6238"_c, "#a8793f"_c};
  auto r1 = [](double x) { return 70 + noise(x * .011, 3) * -58 + noise(x * .05, 9) * 22; };
  auto r2 = [](double x) { return 128 - noise(x * .014, 21) * 52 + noise(x * .07, 5) * 14; };
  return plot(M.w, M.h, [&](int x, int y) -> Col {
    const double n = noise(x * .02, y * .02) * .6 + noise(x * .09, y * .09) * .4;
    if (y < 190) {  // небо и два хребта
      const double b = r2(x), a = r1(x);
      if (y < min(a, b)) return ramp(sky, y / 90., x, y);
      if (y < b) {
        const double sl = r1(x + 5 + y * .35) > r1(x + y * .35) ? .75 : .25;
        return y < a + 16 + n * 14 ? ramp(snow, sl, x, y) : ramp(far, sl * .8 + n * .3 - (y - a) * .002, x, y);
      }
      const double sl = r2(x + 5 + y * .4) > r2(x + y * .4) ? .7 : .3;
      if (y < 176 + n * 14) return ramp(near, sl * .7 + n * .4, x, y);
    }
    const double rd = segDist(x, y, M.river) + n * 10 - 5;
    if (abs(x - M.bridge.x) < 44 && abs(y - M.bridge.y) < 15) return x % 7 == 0 ? "#543822"_c : abs(y - M.bridge.y) > 12 ? "#604026"_c : ramp(wood, .5 + n * .4, x, y);
    if (rd < 24) return ramp(water, .3 + n * .5 + (rd > 19 ? .3 : 0), x, y);
    if (rd < 32) return ramp(sand, n, x, y);
    double pd = 1e9;
    for (auto& p : M.paths) pd = min(pd, segDist(x, y, p));
    if (pd + n * 9 < 15) return ramp(dirt, .25 + n * .7, x, y);
    for (auto& q : M.yards) if (hypot(x - q.x, (y - q.y) * 1.4) + n * 26 < q.r) return ramp(dirt, .35 + n * .6, x, y);
    const double s = hash(x, y);
    if (s > .994) return "#e2d696"_c;
    if (s < .004) return "#c46048"_c;
    return rd < 90 ? ramp(green, n * 1.1 + (90 - rd) * -.002, x, y) : ramp(grass, n * 1.15 - .05, x, y);
  });
}

Canvas room(const MapDef& M) {
  const bool H = M.hall;
  const Cols fl = H ? Cols{"#163840"_c, "#1b434b"_c} : Cols{"#b4c0c0"_c, "#c3cdcb"_c}, wall = H ? Cols{"#0f2b32"_c, "#17414a"_c} : Cols{"#41606a"_c, "#547782"_c}, rug = {"#a63d2f"_c, "#b5533c"_c};
  const std::vector<int> rings = H ? std::vector<int>{150, 112, 74} : std::vector<int>{84};
  return plot(M.w, M.h, [&](int x, int y) -> Col {
    if (x < 12 || x >= M.w - 12 || y >= M.h - 12) return "#1a2b32"_c;
    if (y < 62) return y > 56 ? "#1a2b32"_c : y > 50 ? "#d9a441"_c : x % 64 < 2 ? "#2c4650"_c : ramp(wall, y / 60., x, y);
    const double d = hypot(x - M.ring.x, (y - M.ring.y) * 1.25);
    for (int r : rings) if (abs(d - r) < 2) return H ? "#3fb8a9"_c : "#d9a441"_c;
    if (!H && abs(x - M.ring.x) < 22 && y > M.ring.y) return ramp(rug, .4, x, y);
    if (x % 32 == 0 || (y - 62) % 32 == 0) return H ? "#102c33"_c : "#98a7a8"_c;
    return ramp(fl, .3 + noise(x * .03, y * .03) * .5, x, y);
  });
}
}  // namespace art
