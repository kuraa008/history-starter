// Окружение: юрты, кони, памятники, оборудование лаборатории.
#include <map>
#include <stdexcept>
#include "art.hpp"
#include "pixel.hpp"

namespace art {
using std::abs; using std::cos; using std::hypot; using std::max; using std::pow; using std::sin; using std::sqrt;
using Frames = std::vector<Canvas>;

template <class F>
static Frames frames(int n, F fn) { Frames v; for (int f = 0; f < n; f++) v.push_back(fn(f)); return v; }
static int rnd(double v) { return int(jsRound(v)); }

static Frames horse(Col k) {
  return frames(2, [k](int f) {
    Canvas g(46, 38); const Col d = shade(k, .65); const int lx[4] = {10, 14, 28, 32};
    for (int i = 0; i < 4; i++) R(g, lx[i], 24, 3, 12, i % 2 ? shade(k, .8) : k);
    B(g, 8, 13, 27, 12, k); R(g, 5, 14, 3, 14, d);
    if (f) { B(g, 32, 16, 6, 10, k); B(g, 34, 24, 9, 6, k); R(g, 31, 14, 3, 9, d); }
    else { B(g, 32, 6, 6, 12, k); B(g, 34, 4, 9, 6, k); R(g, 31, 4, 3, 11, d); R(g, 39, 5, 1, 1, "#111111"_c); }
    return outline(g);
  });
}
static Frames portal(bool on) {
  const Cols metal = {"#33434b"_c, "#5c6d75"_c, "#93a3a9"_c}, glow = {"#0d3b45"_c, "#1c7c80"_c, "#3fb8a9"_c, "#8ff5e4"_c, "#f2fffb"_c};
  return frames(4, [&](int f) {
    return plot(92, 100, [&](int x, int y) -> Col {
      const double dx = (x - 46) / 38., dy = (y - 46) / 42., d = hypot(dx, dy), a = std::atan2(dy, dx);
      if (y > 84 && x > 16 && x < 76 && y < 97) return y < 87 ? "#8b9aa0"_c : y > 94 ? "#26343b"_c : x % 12 < 2 && on ? "#62e6d2"_c : "#4a5a63"_c;
      if (d > .82 && d < 1.03) {
        if (rnd(a * 4 + f * .5) % 3 == 0) return on ? "#c8fff5"_c : "#d9a441"_c;
        return ramp(metal, .8 - dy * .5 - dx * .3, x, y);
      }
      if (d > .82) return 0;
      if (!on) return d > .78 ? "#17343b"_c : 0;
      return ramp(glow, .45 + .4 * sin(a * 3 + d * 11 - f * 1.57) + (.35 - d * .5), x, y);
    });
  });
}
static Canvas door(bool open) {
  Canvas g(40, 46); B(g, 0, 0, 40, 46, "#8b9aa0"_c); R(g, 4, 4, 32, 42, open ? "#0f2e35"_c : "#4a5a63"_c);
  if (open) { R(g, 6, 6, 28, 40, "#1c7c80"_c); R(g, 10, 12, 20, 34, "#3fb8a9"_c); }
  else { R(g, 19, 4, 2, 42, "#26343b"_c); R(g, 9, 20, 6, 3, "#a63d2f"_c); }
  return g;
}
static Canvas yurt() {
  const Cols felt = {"#8f7d5e"_c, "#b9a67f"_c, "#d9c9a2"_c, "#efe3c8"_c};
  Canvas g = plot(84, 64, [&](int x, int y) -> Col {
    const double u = (x - 42) / 39.;
    if (abs(u) > 1) return 0;
    const double top = 32 - 26 * sqrt(max(0., 1 - u * u * .98));
    if (y < top || y > 60 - u * u * 4) return 0;
    if (y > 33 && y < 38) return (x / 3 + y) % 2 ? "#8f3327"_c : "#d9a441"_c;
    return ramp(felt, .78 - u * .42 - (y > 38 ? .1 : 0), x, y);
  });
  R(g, 34, 38, 16, 22, "#5a2a1e"_c); R(g, 36, 40, 12, 20, "#8f3327"_c);
  for (int y = 42; y < 58; y += 4) R(g, 38, y, 8, 1, "#d9a441"_c);
  R(g, 36, 4, 12, 3, "#4b2e1e"_c);
  return outline(g);
}
static Canvas wagon() {
  const Cols cloth = {"#9c8a68"_c, "#c9b891"_c, "#e6d8b6"_c};
  Canvas g = plot(68, 44, [&](int x, int y) {
    const double u = (x - 34) / 30.;
    return abs(u) < 1 && y > 24 - 20 * sqrt(1 - u * u) && y < 28 ? ramp(cloth, .8 - u * .4, x, y) : 0;
  });
  B(g, 3, 28, 62, 5, "#6d4a2b"_c);
  for (int w : {14, 54})
    for (int y = -8; y <= 8; y++) for (int x = -8; x <= 8; x++) {
      const double d = hypot(x, y);
      if (d < 8.5 && (d > 6 || x == 0 || y == 0)) R(g, w + x, 33 + y, 1, 1, "#4b2e1e"_c);
    }
  return outline(g);
}
static Frames fire() {
  return frames(4, [](int f) {
    Canvas g(30, 34);
    for (int i = 0; i < 9; i++) { const double a = i / 9. * 6.28; B(g, rnd(13 + cos(a) * 11), rnd(26 + sin(a) * 5), 4, 3, i % 2 ? "#8b8378"_c : "#a39a8c"_c); }
    R(g, 8, 25, 14, 3, "#4b2e1e"_c);
    const int hs[4] = {16, 19, 15, 18}, h = hs[f];
    for (int y = 0; y < h; y++) {
      const int w = rnd((1 - double(y) / h) * 6 + sin(y * .8 + f * 1.7) * 1.4);
      if (w <= 0) continue;
      R(g, 15 - w, 26 - y, w * 2, 1, "#d9542b"_c);
      if (w > 2) R(g, 15 - w + 2, 26 - y, w * 2 - 4, 1, y < h * .5 ? "#ffe08a"_c : "#f59a35"_c);
    }
    return g;
  });
}
static Frames forge() {
  return frames(2, [](int f) {
    Canvas g(46, 46); B(g, 6, 14, 34, 30, "#7d7267"_c);
    for (int y = 16; y < 42; y += 5) for (int x = 8 + (y % 2) * 3; x < 36; x += 8) R(g, x, y, 5, 1, "#5f564d"_c);
    B(g, 16, 2, 14, 13, "#6a6057"_c); R(g, 14, 26, 18, 16, "#2a1712"_c); R(g, 16, 30, 14, 12, f ? "#f59a35"_c : "#e2702d"_c); R(g, 19, 34, 8, 8, "#ffe08a"_c);
    return outline(g);
  });
}
static Canvas anvil() { Canvas g(22, 18); B(g, 7, 8, 8, 8, "#6d4a2b"_c); B(g, 2, 3, 18, 5, "#8b969c"_c); return outline(g); }
static Canvas stall() {
  Canvas g(70, 40); B(g, 2, 4, 66, 32, "#8f3327"_c); R(g, 5, 7, 60, 26, "#b5533c"_c);
  for (int x = 8; x < 62; x += 8) { R(g, x, 9, 4, 2, "#d9a441"_c); R(g, x, 29, 4, 2, "#d9a441"_c); }
  B(g, 12, 13, 9, 10, "#3c7f7a"_c); B(g, 25, 14, 8, 8, "#c9a24c"_c); B(g, 38, 12, 10, 11, "#8a6238"_c); B(g, 52, 14, 8, 8, "#e6d7b0"_c);
  return g;
}
static Canvas rack() {
  Canvas g(40, 34); R(g, 3, 10, 34, 2, "#6d4a2b"_c); R(g, 5, 8, 2, 24, "#6d4a2b"_c); R(g, 33, 8, 2, 24, "#6d4a2b"_c);
  for (int i = 0; i < 4; i++) { const int x = 11 + i * 6; R(g, x, 2, 1, 28, "#8a6238"_c); R(g, x - 1, i % 2 ? 2 : 4, 3, 4, "#cfd6d9"_c); }
  return outline(g);
}
static Canvas target() {
  return outline(plot(26, 34, [](int x, int y) -> Col {
    const double d = hypot(x - 13, y - 13);
    if (d < 11) return d < 3 ? "#d9542b"_c : d < 7 ? "#efe3c8"_c : "#a8793f"_c;
    return y > 22 && (x == 7 || x == 8 || x == 18 || x == 19) ? "#6d4a2b"_c : 0;
  }));
}
static Frames banner() {
  return frames(2, [](int f) {
    Canvas g(30, 60); R(g, 4, 2, 2, 56, "#6d4a2b"_c);
    for (int x = 0; x < 20; x++) R(g, 6 + x, 5 + rnd(sin(x * .45 + f * 2.2) * 1.5), 1, 16 - x / 4, x % 6 < 1 ? "#d9a441"_c : "#a63d2f"_c);
    return outline(g);
  });
}
static Frames sheep() {
  return frames(2, [](int f) {
    Canvas g(24, 20); for (int x : {6, 9, 14, 17}) R(g, x, 12, 2, 6, "#3f332b"_c);
    B(g, 4, 5, 16, 9, "#e9e0cd"_c); for (int i = 0; i < 8; i++) R(g, 5 + i * 2, 5 + (i % 3) * 2, 1, 1, "#cbbfa6"_c);
    B(g, 18, f ? 10 : 4, 5, 5, "#4b3d33"_c); return outline(g);
  });
}
static Canvas fence() {
  Canvas g(36, 18); R(g, 0, 5, 36, 2, "#8a6238"_c); R(g, 0, 10, 36, 2, "#7a5430"_c);
  for (int x : {2, 17, 32}) B(g, x, 2, 3, 14, "#6d4a2b"_c);
  return g;
}
static Canvas tree() {
  const Cols leaf = {"#33502b"_c, "#48692f"_c, "#658a3a"_c, "#8aa84a"_c};
  Canvas g = plot(44, 52, [&](int x, int y) -> Col {
    static const int c[4][3] = {{22, 16, 14}, {12, 24, 10}, {32, 24, 10}, {22, 27, 12}};
    for (auto& q : c) if (hypot(x - q[0], y - q[1]) < q[2] + ((x * 7 + y * 13) % 3) - 1) return ramp(leaf, .85 - (y / 40.) * .7 - (x - 16) * .012, x, y);
    return 0;
  });
  B(g, 19, 36, 6, 14, "#6d4a2b"_c); return outline(g);
}
static Canvas spruce() {
  const Cols leaf = {"#1f3b2e"_c, "#2c5340"_c, "#437257"_c};
  Canvas g = plot(34, 56, [&](int x, int y) -> Col {
    if (y < 2 || y > 46) return 0;
    const double w = ((y % 12) + 4) * .55 + y * .16;
    return abs(x - 17) < w ? ramp(leaf, .75 - (x - 10) * .03, x, y) : 0;
  });
  B(g, 15, 46, 4, 8, "#5a3a22"_c); return outline(g);
}
static Canvas bush() {
  const Cols c = {"#5d6b35"_c, "#7c8a42"_c, "#a3a957"_c};
  return outline(plot(24, 18, [&](int x, int y) { return hypot((x - 12) / 1.2, y - 10) < 7.4 + (x * 5 + y * 3) % 2 ? ramp(c, .9 - y / 18., x, y) : 0; }));
}
static Canvas rock() {
  const Cols c = {"#6a635b"_c, "#8b8378"_c, "#aba294"_c};
  return outline(plot(26, 20, [&](int x, int y) { return hypot((x - 13) / 1.35, y - 12) < 7.5 ? ramp(c, .95 - y / 20. - x * .01, x, y) : 0; }));
}
static Canvas petro() {
  const Cols c = {"#6a4a38"_c, "#8a6247"_c, "#a87c5a"_c}; const Col p = "#ecd3ad"_c;
  Canvas g = plot(78, 56, [&](int x, int y) {
    return y > 8 + abs(x - 34) * .25 + (x % 9 < 2 ? 2 : 0) && x > 2 && x < 76 && y < 54 ? ramp(c, .85 - y / 80. - ((x * 3 + y) % 7 < 1 ? .2 : 0), x, y) : 0;
  });
  auto deer = [&](int x, int y) {
    R(g, x, y, 11, 4, p); for (int q : {0, 3, 7, 10}) R(g, x + q, y + 4, 1, 4, p);
    R(g, x + 11, y - 3, 1, 5, p); R(g, x + 12, y - 4, 3, 2, p); R(g, x + 5, y - 5, 7, 1, p); R(g, x + 6, y - 7, 1, 2, p); R(g, x + 9, y - 7, 1, 2, p);
  };
  deer(14, 26); deer(40, 24); deer(26, 40);
  R(g, 58, 36, 2, 8, p); R(g, 55, 38, 8, 1, p); R(g, 57, 44, 1, 4, p); R(g, 60, 44, 1, 4, p);
  return outline(g);
}
static Canvas kurgan() {
  const Cols c = {"#4e4a3c"_c, "#6b6449"_c, "#8f8458"_c, "#b5a669"_c};
  return outline(plot(180, 84, [&](int x, int y) {
    const double u = (x - 90) / 86., t = 78 - 70 * pow(max(0., 1 - u * u), .75);
    return abs(u) < 1 && y > t && y < 80 - u * u * 6 ? ramp(c, .75 - u * .5 - (y - t) * .003 - ((x * 13 + y * 7) % 11 < 2 ? .18 : 0), x, y) : 0;
  }));
}
static Canvas mound() {
  const Cols c = {"#5a5450"_c, "#7d7670"_c, "#a39c92"_c, "#c8c2b6"_c};
  return outline(plot(104, 50, [&](int x, int y) {
    const double u = (x - 52) / 49., t = 46 - 38 * pow(max(0., 1 - u * u), .7);
    return abs(u) < 1 && y > t && y < 47 ? ramp(c, .75 - u * .45 - ((x * 5 + y * 11) % 7 < 2 ? .22 : 0), x, y) : 0;
  }));
}
static Canvas menhir() {
  const Cols c = {"#57514b"_c, "#7d7670"_c, "#9d958a"_c};
  return outline(plot(16, 32, [&](int x, int y) { return x > 3 + (y < 5 ? 2 : 0) && x < 12 - (y < 3 ? 2 : 0) && y > 2 && y < 30 ? ramp(c, .9 - x * .05, x, y) : 0; }));
}
static Canvas pit() {
  Canvas g(128, 84); B(g, 2, 2, 124, 80, "#a98a5c"_c); R(g, 8, 8, 112, 66, "#5e4430"_c); R(g, 8, 8, 112, 8, "#463122"_c); R(g, 14, 18, 100, 54, "#76573c"_c);
  for (int x = 14; x < 114; x += 25) R(g, x, 18, 1, 54, "#e6d7b0"_c);
  for (int y = 18; y < 72; y += 18) R(g, 14, y, 100, 1, "#e6d7b0"_c);
  const Col k = "#f0c05a"_c, s = "#d19a35"_c;
  R(g, 34, 40, 10, 8, k); R(g, 22, 42, 12, 4, s); R(g, 16, 43, 6, 2, k); R(g, 45, 37, 24, 14, s);
  for (int x = 46; x < 68; x += 3) for (int y = 38; y < 50; y += 3) R(g, x, y, 1, 1, "#ffe9a8"_c);
  R(g, 69, 38, 24, 5, s); R(g, 69, 45, 24, 5, s); R(g, 50, 33, 18, 3, k); R(g, 50, 52, 18, 3, k);
  return g;
}
static Frames capsule() {
  return frames(2, [](int f) {
    Canvas g(18, 24); B(g, 3, 16, 12, 6, "#4a5a63"_c); R(g, 5, 4, 8, 12, f ? "#8ff5e4"_c : "#5cd6c4"_c); R(g, 7, 6, 4, 8, "#efe3c8"_c);
    R(g, 8, 8, 2, 1, "#8f3327"_c); R(g, 8, 10, 2, 1, "#8f3327"_c); B(g, 3, 2, 12, 3, "#4a5a63"_c);
    return outline(g, "#17343b"_c);
  });
}
static Frames relic() {
  return frames(2, [](int f) {
    Canvas g(22, 24); B(g, 3, 14, 16, 8, "#8f3327"_c); R(g, 3, 14, 16, 2, "#b5533c"_c); R(g, 7, 7, 8, 7, "#e0a93f"_c); R(g, 9, 5, 4, 3, "#f0c05a"_c);
    R(g, f ? 8 : 12, f ? 6 : 8, 2, 2, "#fff6d6"_c); return outline(g);
  });
}
static Frames desk() {
  return frames(2, [](int f) {
    Canvas g(56, 42); B(g, 2, 22, 52, 6, "#b9c4c7"_c); R(g, 4, 28, 48, 11, "#6f8087"_c);
    for (int i = 0; i < 2; i++) {
      const int x = 6 + i * 24; B(g, x, 4, 20, 14, "#26343b"_c); R(g, x + 2, 6, 16, 10, "#123f47"_c);
      for (int k = 0; k < 4; k++) R(g, x + 3, 7 + k * 2, 4 + (k * 5 + f * 3 + i * 4) % 10, 1, k % 2 ? "#f0b94a"_c : "#62e6d2"_c);
      R(g, x + 8, 18, 4, 4, "#4a5a63"_c);
    }
    return outline(g, "#17262c"_c);
  });
}
static Frames server() {
  return frames(2, [](int f) {
    Canvas g(30, 52); B(g, 2, 2, 26, 48, "#33434b"_c);
    for (int y = 6; y < 46; y += 6) { R(g, 5, y, 20, 4, "#1b2a30"_c); R(g, 7 + (y * 3 + f * 7) % 14, y + 1, 2, 2, "#62e6d2"_c); R(g, 22, y + 1, 1, 2, f ? "#f0b94a"_c : "#a63d2f"_c); }
    return outline(g, "#17262c"_c);
  });
}
static Canvas shelf() {
  Canvas g(54, 50); B(g, 2, 2, 50, 46, "#6d4a2b"_c);
  const Col book[5] = {"#a63d2f"_c, "#3c7f7a"_c, "#d9a441"_c, "#efe3c8"_c, "#5b4a6a"_c};
  for (int r = 0; r < 3; r++) {
    const int y = 5 + r * 14; R(g, 5, y, 44, 12, "#3a2618"_c);
    for (int x = 6; x < 46; x += 4) { const int h = 7 + (x * 7 + r * 5) % 4; R(g, x, y + 12 - h, 3, h, book[(x + r * 3) % 5]); }
  }
  return outline(g);
}
static Canvas wallmap() {
  const Cols land = {"#2d8f8a"_c, "#62c9b8"_c};
  return plot(108, 40, [&](int x, int y) -> Col {
    if (x < 2 || y < 2 || x > 105 || y > 37) return "#8b9aa0"_c;
    const double l = sin(x * .09) * 5 + sin(x * .23) * 3;
    if (y > 12 + l && y < 30 + l * .5 && x > 10 && x < 98) return (x == 30 && y == 22) || (x > 70 && x < 73 && y > 22 && y < 25) ? "#f0b94a"_c : ramp(land, .6 - y / 60., x, y);
    return x % 12 == 0 || y % 10 == 0 ? "#1d4a53"_c : "#123840"_c;
  });
}
static Canvas plant() {
  Canvas g(22, 34); B(g, 6, 22, 10, 10, "#b5533c"_c);
  const int q[5][4] = {{10, 4, 3, 18}, {5, 9, 3, 12}, {15, 8, 3, 13}, {2, 14, 4, 4}, {17, 13, 4, 4}};
  for (auto& k : q) B(g, k[0], k[1], k[2], k[3], "#4c7f4a"_c);
  return outline(g);
}
static Canvas caseg() {
  Canvas g(30, 42); B(g, 3, 24, 24, 16, "#4a5a63"_c); R(g, 5, 4, 20, 20, rgba(160, 235, 225, .35)); R(g, 11, 11, 8, 9, "#e0a93f"_c); R(g, 13, 8, 4, 4, "#f0c05a"_c);
  R(g, 7, 5, 1, 17, "#e8fffb"_c); B(g, 3, 2, 24, 3, "#8b9aa0"_c); return outline(g, "#17262c"_c);
}
static Frames holo() {
  return frames(3, [](int f) {
    Canvas g(72, 64); const Col a = "#f0c05a"_c, b = "#e0a93f"_c;
    for (int y = 0; y < 44; y++) { const double w = 12 + y * .35; for (int x = rnd(36 - w); x < 36 + w; x++) if ((x + y + f) % 3 == 0) R(g, x, y, 1, 1, rgba(98, 230, 210, .5)); }
    R(g, 32, 6, 8, 9, a); R(g, 34, 0, 4, 7, a); R(g, 28, 16, 16, 15, b); R(g, 30, 31, 5, 8, b); R(g, 37, 31, 5, 8, b);
    B(g, 8, 44, 56, 8, "#8b9aa0"_c); B(g, 14, 52, 44, 10, "#4a5a63"_c);
    for (int x = 12; x < 60; x += 6) R(g, x, 46, 3, 2, (x / 6 + f) % 3 < 1 ? "#f0b94a"_c : "#62e6d2"_c);
    return outline(g, "#17262c"_c);
  });
}
static Canvas mark() { Canvas g(10, 14); R(g, 3, 1, 4, 7, "#f0b94a"_c); R(g, 3, 10, 4, 3, "#f0b94a"_c); return outline(g); }

const Frames& sprite(const std::string& key) {
  static const std::map<std::string, Frames> all = {
    {"yurt", {yurt()}}, {"wagon", {wagon()}}, {"fire", fire()}, {"forge", forge()}, {"anvil", {anvil()}}, {"stall", {stall()}}, {"rack", {rack()}}, {"target", {target()}},
    {"banner", banner()}, {"horse0", horse("#8a5230"_c)}, {"horse1", horse("#4b3a33"_c)}, {"sheep", sheep()}, {"fence", {fence()}}, {"tree", {tree()}}, {"spruce", {spruce()}},
    {"bush", {bush()}}, {"rock", {rock()}}, {"petro", {petro()}}, {"kurgan", {kurgan()}}, {"mound", {mound()}}, {"menhir", {menhir()}}, {"pit", {pit()}}, {"capsule", capsule()},
    {"relic", relic()}, {"portal_off", portal(false)}, {"portal_on", portal(true)}, {"desk", desk()}, {"server", server()}, {"shelf", {shelf()}}, {"wallmap", {wallmap()}},
    {"plant", {plant()}}, {"caseg", {caseg()}}, {"door", {door(false)}}, {"door_open", {door(true)}}, {"holo", holo()}, {"mark", {mark()}}};
  const auto it = all.find(key);
  if (it == all.end()) throw std::runtime_error("no such sprite: " + key);
  return it->second;
}
}  // namespace art
