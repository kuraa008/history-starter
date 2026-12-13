// Общая часть: добавляется в начало каждого шейдера.
// Координаты мира: пиксели, x вправо, y вниз.
precision highp float;
precision highp int;

#define MAX_FLOCK 24

uniform vec2 uView;               // размер кадра в пикселях
uniform float uTime;              // секунды
uniform float uWind;              // сила ветра: 0 — штиль, 1 — обычный, 2 — сильный
uniform vec4 uFlock[MAX_FLOCK];   // кто приминает траву: x, y, размер, есть ли тень (0 или 1)
uniform int uCount;

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * .1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p), u = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
// порыв ветра: волны, которые бегут по полю слева направо, 0…1
float gust(vec2 p) {
  return noise(p * vec2(.012, .02) - vec2(uTime * .75, uTime * .12)) * .65 + noise(p * .035 - vec2(uTime * 1.5, 0.)) * .35;
}
// освещение: тени облаков и тени баранов
float daylight(vec2 p) {
  float cloud = smoothstep(.5, .72, noise(p * vec2(.006, .009) - uTime * vec2(.05, .015)));
  float shade = 0.;
  for (int i = 0; i < uCount; i++) {
    vec2 d = (p - uFlock[i].xy - vec2(5., 2.) * uFlock[i].z) / (vec2(17., 6.) * uFlock[i].z);
    shade = max(shade, uFlock[i].w * smoothstep(1., .55, length(d)));
  }
  return 1. - cloud * .2 - shade * .36;
}
// упорядоченный растр 4×4: плавный переход в стиле пиксельной графики
float bayer(vec2 pixel) {
  ivec2 p = ivec2(pixel) & 3;
  int m[16] = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5);
  return (float(m[p.y * 4 + p.x]) + .5) / 16.;
}
vec3 ramp4(vec3 a, vec3 b, vec3 c, vec3 d, float t, float dither) {
  float v = floor(clamp(t, 0., .999) * 3. + dither);
  return v < 1. ? a : v < 2. ? b : v < 3. ? c : d;
}
// точка мира → экран; depth — линия опоры предмета: что ниже на экране, то ближе
vec4 project(vec2 p, float depth) {
  return vec4(p.x / uView.x * 2. - 1., 1. - p.y / uView.y * 2., .9 - clamp(depth / uView.y * .8 + .1, 0., 1.) * 1.8, 1.);
}
