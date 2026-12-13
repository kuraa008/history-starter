// Холст в памяти: замена <canvas> для пиксельной графики.
#pragma once
#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <vector>

using Col = uint32_t;  // 0xAARRGGBB; 0 — прозрачный (нет цвета)

constexpr int hexDigit(char c) { return c <= '9' ? c - '0' : (c | 32) - 'a' + 10; }
// "#rrggbb"_c → непрозрачный цвет
constexpr Col operator""_c(const char* s, size_t) {
  Col v = 0;
  for (int i = 1; i < 7; i++) v = v * 16 + hexDigit(s[i]);
  return 0xFF000000u | v;
}
constexpr Col rgba(int r, int g, int b, double a) { return (Col(a * 255 + .5) << 24) | (Col(r) << 16) | (Col(g) << 8) | Col(b); }

inline double jsRound(double v) { return std::floor(v + .5); }

// наложение цвета c поверх d (цвета без предварительного умножения на альфу)
inline Col over(Col d, Col c) {
  const uint32_t a = c >> 24, da = d >> 24;
  if (a == 255 || da == 0) return a ? c : d;
  if (a == 0) return d;
  const uint32_t oa = a * 255 + da * (255 - a);  // ×255
  auto ch = [&](int s) { return (((c >> s) & 255) * a * 255 + ((d >> s) & 255) * da * (255 - a) + oa / 2) / oa; };
  return (((oa + 127) / 255) << 24) | (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

struct Canvas {
  int w = 0, h = 0;
  std::vector<Col> px;
  Canvas() = default;
  Canvas(int w_, int h_, Col fill = 0) : w(w_), h(h_), px(size_t(w_) * h_, fill) {}
  Col& at(int x, int y) { return px[size_t(y) * w + x]; }
  Col at(int x, int y) const { return px[size_t(y) * w + x]; }

  void rect(int x, int y, int rw, int rh, Col c) {
    const int x1 = std::min(w, x + rw), y1 = std::min(h, y + rh);
    for (int j = std::max(0, y); j < y1; j++)
      for (int i = std::max(0, x); i < x1; i++) at(i, j) = over(at(i, j), c);
  }
  // кусок src рисуется в (dx, dy); flip — зеркально, k — общая непрозрачность
  void blit(const Canvas& s, int sx, int sy, int sw, int sh, int dx, int dy, bool flip = false, double k = 1) {
    for (int j = std::max(0, -dy); j < sh && dy + j < h; j++)
      for (int i = std::max(0, -dx); i < sw && dx + i < w; i++) {
        Col c = s.at(sx + (flip ? sw - 1 - i : i), sy + j);
        if (!(c >> 24)) continue;
        if (k < 1) c = (Col((c >> 24) * k) << 24) | (c & 0xFFFFFF);
        Col& d = at(dx + i, dy + j);
        d = over(d, c);
      }
  }
  void blit(const Canvas& s, int dx, int dy, bool flip = false, double k = 1) { blit(s, 0, 0, s.w, s.h, dx, dy, flip, k); }
};
