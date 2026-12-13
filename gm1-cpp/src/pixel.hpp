// Кисти пиксельной графики, общие для персонажей и окружения.
#pragma once
#include <vector>
#include "canvas.hpp"

namespace art {
using Cols = std::vector<Col>;

inline Col shade(Col c, double f) {
  auto ch = [&](int s) { return Col(std::clamp(jsRound(((c >> s) & 255) * f), 0., 255.)); };
  return 0xFF000000u | (ch(16) << 16) | (ch(8) << 8) | ch(0);
}
// плавный переход между цветами с упорядоченным растром 4×4
inline Col ramp(const Cols& cols, double t, int x, int y) {
  static const int M[16] = {0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5};
  const double v = std::max(0., std::min(.999, t)) * double(cols.size() - 1);
  const int i = int(v);
  return cols[i + (v - i > (M[(y & 3) * 4 + (x & 3)] + .5) / 16 ? 1 : 0)];
}
inline void R(Canvas& g, int x, int y, int w, int h, Col c) { g.rect(x, y, w, h, c); }
// блок с лёгкой тенью справа и снизу
inline void B(Canvas& g, int x, int y, int w, int h, Col c) {
  R(g, x, y, w, h, c);
  if (w > 2) R(g, x + w - 1, y, 1, h, shade(c, .78));
  if (h > 3) R(g, x, y + h - 1, w, 1, shade(c, .8));
}
// фигура по функции: fn(x, y) → цвет или 0
template <class F>
Canvas plot(int w, int h, F fn) {
  Canvas c(w, h);
  for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) c.at(x, y) = fn(x, y);
  return c;
}
inline Canvas outline(Canvas c, Col col = "#2a1712"_c) {
  const Canvas s = c;
  auto a = [&](int x, int y) { return x >= 0 && y >= 0 && x < s.w && y < s.h && (s.at(x, y) >> 24) > 200; };
  for (int y = 0; y < s.h; y++) for (int x = 0; x < s.w; x++)
    if (!a(x, y) && (a(x - 1, y) || a(x + 1, y) || a(x, y - 1) || a(x, y + 1))) c.at(x, y) = col;
  return c;
}
}  // namespace art
