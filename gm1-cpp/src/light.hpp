// Тени и свет. Всё считается в пикселях мира, до увеличения на экран.
#pragma once
#include <vector>
#include "canvas.hpp"

namespace light {
// Направление тени: на сколько точка высоты 1 смещается вправо и вниз
struct Sun { double dx, dy, strength; };

// Маска теней кадра: тени соседей сливаются и не темнеют дважды
class Shadows {
 public:
  void begin(int w, int h);
  // силуэт части листа s, отброшенный на землю; (x, foot) — левый край и линия опоры, rows — высота от верха кадра до опоры
  void cast(const Canvas& s, int sx, int sy, int sw, int rows, int x, int foot, bool flip, const Sun& sun, double k = 1);
  void contact(int cx, int cy, double rx, double ry, double k = 1);  // мягкое пятно под опорой
  void apply(Canvas& view, double strength);
 private:
  int w = 0, h = 0;
  std::vector<uint8_t> m, tmp;
  void put(int x, int y, double v);
};

// Карта освещённости: яркость каждого пикселя, 1 — без изменений
class Lights {
 public:
  void begin(int w, int h, float r, float g, float b);
  void dim(int x, int y, float k) { float* p = &v[(size_t(y) * w + x) * 3]; p[0] *= k; p[1] *= k; p[2] *= k; }
  void lamp(double cx, double cy, double radius, Col color, double power);
  void apply(Canvas& view) const;
  const float* data() const { return v.data(); }
 private:
  int w = 0, h = 0;
  std::vector<float> v;
};
}  // namespace light
