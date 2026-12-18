// Трава. Каждая травинка — узкая полоска, которую гнёт этот шейдер.
in vec2 aBlade;                   // x: край полоски −1 или 1; y: высота по травинке, 0 — корень, 1 — кончик
in vec4 aRoot;                    // своё у каждой травинки: x, y корня и два случайных числа 0…1
out vec3 vColor;

void main() {
  vec2 root = aRoot.xy;
  float u = aBlade.y, patchy = noise(root * .025);
  float h = mix(5., 11., aRoot.z) * mix(.75, 1.25, patchy);

  /* ветер: общий наклон от порыва и мелкая дрожь */
  float g = gust(root);
  float bend = uWind * ((g - .25) * 9. + sin(uTime * 3.1 + root.x * .06 + aRoot.w * 6.28) * (.5 + g));

  /* травинка отклоняется от того, кто на ней стоит, и прижимается к земле */
  vec2 push = vec2(0);
  float flatten_ = 0.;
  for (int i = 0; i < uCount; i++) {
    vec2 d = (root - uFlock[i].xy) / (vec2(19., 10.) * uFlock[i].z);
    float q = length(d);
    if (q < 1.) { float k = 1. - q; push += d / max(q, .05) * k * 8.; flatten_ = max(flatten_, k); }
  }
  bend += push.x;
  h *= 1. - flatten_ * .5;

  float curve = u * u;            // корень стоит, кончик отклоняется сильнее всего
  vec2 p = root + vec2(bend * curve, -h * u + push.y * .4 * curve + abs(bend) * .25 * curve);
  p.x += aBlade.x * mix(1., .4, u);

  /* цвет: тёмный корень, светлый кончик; порыв высветляет траву, и по полю бегут волны */
  vec3 low = mix(vec3(.278, .369, .176), vec3(.400, .420, .200), patchy);
  vec3 high = mix(vec3(.580, .690, .318), vec3(.863, .804, .502), smoothstep(.35, .8, patchy * .7 + aRoot.w * .3));
  vColor = mix(low, high, u * (.55 + .6 * g * min(uWind, 1.5) + .12 * aRoot.z)) * daylight(root);
  gl_Position = project(p, root.y);
}
