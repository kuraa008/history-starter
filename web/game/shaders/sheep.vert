// Баран: прямоугольник, внутри которого sheep.frag рисует животное.
in vec2 aCorner;                  // 0…1
in vec4 aPlace;                   // x, y копыт, размер (1 — взрослый), куда смотрит (−1 или 1)
in vec4 aPose;                    // фаза шага, насколько идёт 0…1, насколько опустил голову 0…1, номер
in vec4 aLook;                    // цвет шерсти rgb, рога (0 или 1)
out vec2 vLocal;                  // пиксели барана: 0,0 — между копытами, y вверх, смотрит вправо
flat out vec4 vPose;
flat out vec4 vLook;
flat out float vLight;
flat out float vPixel;            // один пиксель экрана в координатах барана

const vec2 SIZE = vec2(52., 40.); // с запасом под рога и опущенную голову

void main() {
  vec2 local = vec2(aCorner.x - .5, 1. - aCorner.y) * SIZE - vec2(0., 4.);
  vec2 foot = floor(aPlace.xy + .5);               // целые пиксели: рисунок не дрожит
  vec2 p = foot + vec2(local.x * aPlace.w, -local.y) * aPlace.z;
  vLocal = local; vPose = aPose; vLook = aLook; vPixel = 1. / aPlace.z;
  float cloud = smoothstep(.5, .72, noise(foot * vec2(.006, .009) - uTime * vec2(.05, .015)));
  vLight = 1. - cloud * .2;
  gl_Position = project(p, foot.y);
}
