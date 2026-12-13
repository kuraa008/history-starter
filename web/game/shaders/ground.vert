// Земля: один прямоугольник на весь кадр.
in vec2 aCorner;                  // 0…1
out vec2 vWorld;

void main() {
  vWorld = aCorner * uView;
  gl_Position = vec4(aCorner.x * 2. - 1., 1. - aCorner.y * 2., .99, 1.);
}
