// Земля под травой: пятна почвы и зелени, тени облаков и баранов.
in vec2 vWorld;
out vec4 color;

void main() {
  vec2 p = floor(vWorld);
  float n = noise(p * .02) * .6 + noise(p * .09) * .4;
  vec3 c = ramp4(vec3(.322, .392, .184), vec3(.384, .455, .216), vec3(.463, .525, .255), vec3(.545, .580, .306), n * 1.15 - .05, bayer(p));
  color = vec4(c * daylight(p), 1.);
}
