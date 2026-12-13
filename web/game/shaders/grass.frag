// Травинка: цвет посчитан в grass.vert, здесь он только округляется до ступеней, как в пиксельной графике.
in vec3 vColor;
out vec4 color;

void main() {
  color = vec4(floor(vColor * 18. + bayer(gl_FragCoord.xy) * .6 + .2) / 18., 1.);
}
