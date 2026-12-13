#include "light.hpp"

namespace light {
void Shadows::begin(int w_, int h_) { w = w_; h = h_; m.assign(size_t(w) * h, 0); }
void Shadows::put(int x, int y, double v) {
  if (x < 0 || y < 0 || x >= w || y >= h) return;
  uint8_t& p = m[size_t(y) * w + x];
  p = std::max(p, uint8_t(std::clamp(v, 0., 1.) * 255));
}
void Shadows::cast(const Canvas& s, int sx, int sy, int sw, int rows, int x, int foot, bool flip, const Sun& sun, double k) {
  const int len = int(rows * sun.dy);
  if (x + sw + rows * sun.dx < 0 || x > w || foot + len < 0 || foot > h) return;
  for (int j = 0; j <= len; j++) {
    const double up = j / sun.dy;  // высота точки, которая бросает тень в эту строку
    const int row = rows - 1 - int(up), last = std::max(0, row - int(1 / sun.dy));
    if (row < 0) break;
    const int shift = int(up * sun.dx);
    const double v = k * (1 - .5 * up / rows);  // чем дальше от опоры, тем светлее
    for (int i = 0; i < sw; i++)
      for (int r = row; r >= last; r--)  // строка тени собирает все строки рисунка, которые на неё попали
        if ((s.at(sx + (flip ? sw - 1 - i : i), sy + r) >> 24) > 60) { put(x + i + shift, foot + j, v); break; }
  }
}
void Shadows::contact(int cx, int cy, double rx, double ry, double k) {
  for (int y = int(-ry); y <= ry; y++) for (int x = int(-rx); x <= rx; x++) {
    const double d = (x / rx) * (x / rx) + (y / ry) * (y / ry);
    if (d < 1) put(cx + x, cy + y, k * (1 - d * .45));
  }
}
void Shadows::apply(Canvas& view, double strength) {
  // размытие 3×3 смягчает край
  tmp = m;
  for (int y = 1; y + 1 < h; y++) for (int x = 1; x + 1 < w; x++) {
    const size_t i = size_t(y) * w + x;
    if (!(m[i] | m[i - 1] | m[i + 1] | m[i - w] | m[i + w])) continue;
    tmp[i] = uint8_t((m[i] * 4 + (m[i - 1] + m[i + 1] + m[i - w] + m[i + w]) * 2 + m[i - w - 1] + m[i - w + 1] + m[i + w - 1] + m[i + w + 1]) / 16);
  }
  const int s = int(strength * 256);
  for (size_t i = 0; i < tmp.size(); i++) if (tmp[i]) {
    const int a = tmp[i] * s / 255; const Col c = view.px[i];
    // тень не чёрная, а холодная: синий канал теряет меньше
    const int r = int((c >> 16) & 255) * (256 - a) >> 8, g = int((c >> 8) & 255) * (256 - a * 15 / 16) >> 8, b = int(c & 255) * (256 - a * 3 / 4) >> 8;
    view.px[i] = 0xFF000000u | Col(r << 16 | g << 8 | b);
  }
}

void Lights::begin(int w_, int h_, float r, float g, float b) {
  w = w_; h = h_; v.resize(size_t(w) * h * 3);
  for (size_t i = 0; i < v.size(); i += 3) { v[i] = r; v[i + 1] = g; v[i + 2] = b; }
}
void Lights::lamp(double cx, double cy, double radius, Col c, double power) {
  const double ry = radius * .75;  // пол виден под углом
  const int x0 = std::max(0, int(cx - radius)), x1 = std::min(w - 1, int(cx + radius)), y0 = std::max(0, int(cy - ry)), y1 = std::min(h - 1, int(cy + ry));
  const float r = float(((c >> 16) & 255) / 255. * power), g = float(((c >> 8) & 255) / 255. * power), b = float((c & 255) / 255. * power);
  for (int y = y0; y <= y1; y++) for (int x = x0; x <= x1; x++) {
    const double dx = (x - cx) / radius, dy = (y - cy) / ry, d = dx * dx + dy * dy;
    if (d >= 1) continue;
    const float k = float((1 - d) * (1 - d));
    float* p = &v[(size_t(y) * w + x) * 3];
    p[0] += r * k; p[1] += g * k; p[2] += b * k;
  }
}
void Lights::apply(Canvas& view) const {
  const float* p = v.data();
  for (Col& c : view.px) {
    const int r = std::min(255, int(float((c >> 16) & 255) * p[0])), g = std::min(255, int(float((c >> 8) & 255) * p[1])), b = std::min(255, int(float(c & 255) * p[2]));
    c = 0xFF000000u | Col(r << 16 | g << 8 | b);
    p += 3;
  }
}
}  // namespace light
