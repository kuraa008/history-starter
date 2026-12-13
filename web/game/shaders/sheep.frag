// Баран целиком рисуется формулами: шерсть, ноги, голова, рога. Картинок нет.
in vec2 vLocal;
flat in vec4 vPose;               // фаза шага, идёт, голова опущена, номер
flat in vec4 vLook;               // цвет шерсти, рога
flat in float vLight;
flat in float vPixel;
out vec4 color;

const vec3 LEG = vec3(.247, .200, .169), HOOF = vec3(.130, .100, .090), FACE = vec3(.294, .239, .200), HORN = vec3(.840, .740, .530), LINE = vec3(.165, .090, .071);

float oval(vec2 p, vec2 r) { return length(p / r); }

// цвет в точке; a = 0 — пусто
vec4 sheep(vec2 p) {
  float phase = vPose.x, walk = vPose.y, graze = vPose.z, id = vPose.w;
  float breath = sin(uTime * 2.2 + id * 2.) * .35 * (1. - walk);
  float bob = abs(sin(phase)) * 1.3 * walk;
  vec4 c = vec4(0);

  /* ноги: диагональные пары шагают вместе, дальние темнее */
  for (int i = 0; i < 4; i++) {
    bool far = i < 2;
    float hip = (i % 2 == 0 ? -7.5 : 6.5) + (far ? 2.5 : 0.);
    float a = phase + (i == 0 || i == 3 ? 0. : 3.1416);
    float lift = max(0., cos(a)) * 2.2 * walk, down = clamp(1. - p.y / 9., 0., 1.);
    float x = hip + sin(a) * 3. * walk * down;
    if (abs(p.x - x) < 1.3 && p.y > lift && p.y < 10.) c = vec4((p.y < lift + 2. ? HOOF : LEG) * (far ? .72 : 1.), 1.);
  }

  /* голова следует за шеей: стоя — вверху, на выпасе — у травы, и жуёт */
  float chew = graze * sin(uTime * 7. + id) * .5;
  vec2 head = mix(vec2(15.5, 20. + breath), vec2(17.5, 6.5 + chew), graze) + vec2(0., bob * .6);
  vec2 h = p - head;
  float tilt = mix(-.25, -.95, graze);
  h = mat2(cos(tilt), sin(tilt), -sin(tilt), cos(tilt)) * h;

  /* туловище: овал с неровным краем, который чуть дышит */
  vec2 b = p - vec2(0., 14.5 + bob);
  float ang = atan(b.y, b.x), lumps = cos(ang * 9. + id * 3.) * .05 + cos(ang * 5. - id) * .03;
  float body = oval(b, vec2(13.5, 8.6 + breath)) + lumps;
  float tail = oval(p - vec2(-13.5 + sin(uTime * 9. + id) * .6 * (1. - walk), 16. + bob), vec2(2.6, 3.4));
  vec2 neckEnd = head - vec2(2., -.5);
  vec2 from = vec2(8., 16. + bob), along = neckEnd - from;
  float k = clamp(dot(p - from, along) / dot(along, along), 0., 1.);
  float neck = length(p - from - along * k) / mix(6., 3.6, k);

  if (min(min(body, tail), neck) < 1.) {
    /* завитки шерсти */
    vec2 q = b * vec2(.36, .42) + vec2(id, 0.); q.x += .5 * mod(floor(q.y), 2.);
    vec2 cell = fract(q) - .5;
    float curl = smoothstep(.5, .1, length(cell - vec2(-.1, .12)));
    float light = .52 + b.y * .045 - b.x * .012 + curl * .3 - smoothstep(.75, 1., body) * .12;
    c = vec4(ramp4(vLook.rgb * vec3(.56, .52, .54), vLook.rgb * vec3(.76, .73, .72), vLook.rgb * .92, min(vLook.rgb * 1.1, 1.), light, bayer(gl_FragCoord.xy)), 1.);
  }

  /* морда, ухо, глаз */
  float ear = oval(h - vec2(-3.6, .8 + sin(uTime * 1.7 + id * 5.) * .4), vec2(3.2, 1.5));
  float face = min(oval(h - vec2(.5, 0.), vec2(4.6, 3.7)), oval(h - vec2(3.8, -.9), vec2(3., 2.6)));
  if (face < 1.) {
    c = vec4(FACE * (h.y > 1.2 ? 1.3 : h.y < -1.6 ? .78 : 1.), 1.);
    bool blink = fract(uTime * .23 + id * .37) > .965;
    if (!blink && abs(h.x - 1.6) < 1.05 && abs(h.y - 1.) < .95) c.rgb = h.x > 1.6 ? vec3(.07, .05, .05) : vec3(.95, .90, .78);
    if (oval(h - vec2(6., -.6), vec2(.8)) < 1.) c.rgb = HOOF;
  }
  if (ear < 1.) c = vec4(FACE * .85, 1.);
  if (oval(h - vec2(-.8, 3.7), vec2(3.4, 2.1)) < 1.) c = vec4(vLook.rgb * (h.y > 3.6 ? 1. : .8), 1.);

  /* рог: спираль с поперечными кольцами */
  if (vLook.a > .5) {
    vec2 r = h - vec2(-3.9, .4);
    float a = atan(r.y, r.x), turn = (a + 3.1416) / 6.2832;
    float d = abs(length(r) - mix(4.5, 2.6, turn));
    if (d < mix(1.7, .9, turn)) c = vec4(HORN * (sin(a * 11.) > .2 ? 1. : .78) * (r.y > 0. ? 1.05 : .86), 1.);
  }
  return c;
}

void main() {
  vec2 e = vec2(vPixel, 0.);
  vec4 c = sheep(vLocal);
  if (c.a < .5) {                 // контур: пустая точка рядом с рисунком
    float near = sheep(vLocal + e.xy).a + sheep(vLocal - e.xy).a + sheep(vLocal + e.yx).a + sheep(vLocal - e.yx).a;
    if (near < .5) discard;
    c = vec4(LINE, 1.);
  }
  color = vec4(c.rgb * vLight, 1.);
}
