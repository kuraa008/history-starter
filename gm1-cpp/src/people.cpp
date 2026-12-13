// Персонажи: один рисунок на всех, отличия задаёт Look.
#include "art.hpp"
#include "pixel.hpp"

namespace art {
const Look HERO = {.skin = "#e8b88e"_c, .hair = "#3b2416"_c, .top = "#2f6f78"_c, .trim = "#f0b94a"_c, .under = "#efe3c8"_c, .pants = "#39424f"_c, .boots = "#232a33"_c, .gadget = true, .pack = true};

Canvas charFrame(const Look& L, Dir dir, double swing, bool blink) {
  Canvas g(FW, FH);
  const int step = swing > 0 ? 1 : swing < 0 ? -1 : 0;
  const bool full = std::abs(swing) == 1, side = dir == Side, back = dir == Up;
  const int up = full ? -1 : 0;  // в конце шага тело чуть поднимается
  auto r = [&](int x, int y, int w, int h, Col k) { R(g, x, y + up, w, h, k); };
  auto b = [&](int x, int y, int w, int h, Col k) { B(g, x, y + up, w, h, k); };
  const Col gold = L.trim, pants = L.pants, boots = L.boots;

  if (L.cape && !back) b(6, 18, side ? 5 : 12, 13, L.cape);
  /* ноги */
  auto leg = [&](int x, int w, int lift, Col k) { R(g, x, 26, w, 6 - lift, k); R(g, x, 31 - lift, w, 3, boots); };
  if (side) {
    if (!step) leg(9, 5, 0, pants);
    else {
      const int fore = full ? 13 : 11, rear = full ? 6 : 8;
      leg(step > 0 ? rear : fore, 4, 1, shade(pants, .75));
      R(g, step > 0 ? 8 : 10, 26, 4, 3, pants);
      leg(step > 0 ? fore : rear, 4, 0, pants);
    }
  } else {
    const int lift = full ? 2 : 1;
    leg(8, 3, step > 0 ? lift : 0, pants); leg(13, 3, step < 0 ? lift : 0, shade(pants, .88));
  }
  /* туловище */
  const int bx = side ? 8 : 7, bw = side ? 8 : 10, cx = bx - (side ? 0 : 1), cw = bw + (side ? 0 : 2);
  b(bx, 18, bw, 9, L.top);
  if (L.coat) { b(cx, 25, cw, 6, L.top); r(cx, 30, cw, 1, gold); }
  if (!side && !back) { r(11, 18, 2, L.coat ? 12 : 9, gold); r(10, 18, 4, 2, L.under ? L.under : L.top); }
  r(bx, 24, bw, 1, shade(boots, 1.15));
  if (!back && !side) r(11, 24, 2, 1, gold);
  if (L.apron && !back) b(side ? 12 : 8, 20, side ? 4 : 8, 10, L.apron);
  if (L.cape && back) b(6, 18, 12, 14, L.cape);
  if (L.pack && back) { b(8, 18, 8, 8, "#8a6238"_c); r(8, 21, 8, 1, "#5a3a22"_c); }
  if (L.hat == "pointedGold" && !back)
    for (int y = 19; y < 24; y += 2) for (int x = bx + (y % 4 ? 1 : 2); x < bx + bw - 1; x += 3) r(x, y, 1, 1, gold);
  /* руки */
  if (side) {
    const int s = full ? step * 3 : step;
    b(10 + s, 19, 3, 6, shade(L.top, .9)); r(10 + s, 25, 3, 2, L.skin);
    if (L.gadget) r(10 + s, 23, 3, 1, "#62e6d2"_c);
  } else {
    const int p = full && step > 0, q = full && step < 0;
    b(5, 19 + p, 2, 6, shade(L.top, .93)); b(17, 19 + q, 2, 6, shade(L.top, .82));
    r(5, 25 + p, 2, 1, L.skin); r(17, 25 + q, 2, 1, L.skin);
    if (L.gadget) r(17, 23, 2, 1, "#62e6d2"_c);
  }
  /* голова */
  const int hx = side ? 8 : 7, hw = side ? 9 : 10;
  const Col hair = L.hair, eye = blink ? shade(L.skin, .7) : "#22140f"_c;
  const int ey = blink ? 13 : 12, eh = blink ? 1 : 2;
  if (back) { b(hx, 8, hw, 10, hair); r(9, 17, 6, 1, L.skin); }
  else {
    b(hx, 8, hw, 10, L.skin);
    if (side) {
      r(8, 8, 4, 8, hair); r(8, 8, 9, 2, hair); r(17, 13, 1, 2, L.skin); r(14, ey, 1, eh, eye);
      r(13, 11, 3, 1, shade(hair, .8)); r(15, 16, 2, 1, shade(L.skin, .6));
    } else {
      r(7, 8, 10, 2, hair); r(7, 8, 1, 7, hair); r(16, 8, 1, 7, hair); r(9, ey, 1, eh, eye); r(14, ey, 1, eh, eye);
      r(8, 11, 3, 1, shade(hair, .8)); r(13, 11, 3, 1, shade(hair, .8)); r(11, 14, 2, 1, shade(L.skin, .82)); r(10, 16, 4, 1, shade(L.skin, .62));
      if (L.fem) { r(8, 14, 1, 1, "#d98a75"_c); r(15, 14, 1, 1, "#d98a75"_c); }
    }
  }
  if (L.glasses && !back) {
    const Col gl = "#bfeee6"_c, fr = "#333333"_c;
    if (side) { r(13, 12, 3, 2, gl); r(10, 12, 3, 1, fr); }
    else { r(8, 12, 3, 2, gl); r(13, 12, 3, 2, gl); r(11, 12, 2, 1, fr); }
  }
  /* бороды */
  const std::string& bd = L.beard;
  if (!bd.empty() && !back) {
    const int x = side ? 12 : 8, w = side ? 5 : 8, mx = side ? 14 : 10, mw = side ? 3 : 4;
    if (bd == "mustache") r(mx, 15, mw, 1, hair);
    else if (bd == "goatee") r(mx, 17, mw, 3, hair);
    else {
      r(x, 16, w, 2, hair); r(mx, 15, mw, 1, hair);
      if (bd != "short") r(x + 1, 18, w - 2, 2, hair);
      if (bd == "long") r(side ? 13 : 10, 20, mw, 3, hair);
    }
  }
  /* причёски */
  if (L.hairstyle == "bun") r(10, 5, 4, 3, hair);
  if (L.hairstyle == "bob") { if (side) r(7, 8, 4, 9, hair); else { r(6, 9, 2, 8, hair); r(16, 9, 2, 8, hair); } }
  if (L.hairstyle == "braids") { if (side) r(8, 16, 2, 9, hair); else { r(6, 15, 2, 9, hair); r(16, 15, 2, 9, hair); } }
  if (L.hairstyle == "tail") { if (side) r(5, 11, 3, 8, hair); else if (back) r(10, 16, 4, 7, hair); }
  /* шапки */
  const Col k = L.hatc;
  if (L.hat == "pointed" || L.hat == "pointedGold") {
    r(6, 8, 12, 2, shade(k, .8)); r(7, 6, 10, 2, k); r(8, 4, 8, 2, k); r(9, 2, 6, 2, k); r(10, 0, 4, 3, k); r(side ? 8 : 12, 0, 2, 1, shade(k, .8));
    if (back) r(6, 10, 12, 7, k);
    else if (side) r(7, 10, 3, 8, k);
    else { r(6, 10, 2, 7, k); r(16, 10, 2, 7, k); }
    r(6, 8, 12, 1, gold);
    if (L.hat == "pointedGold") { r(9, 1, 1, 6, gold); r(14, 1, 1, 6, gold); r(11, 5, 2, 2, gold); }
  }
  else if (L.hat == "felt") { r(5, 8, 14, 2, k); r(7, 5, 10, 3, k); r(9, 2, 6, 3, k); r(5, 9, 14, 1, gold); }
  else if (L.hat == "band") r(7, 9, hw, 1, k);
  else if (L.hat == "sun") { r(3, 9, 18, 2, k); r(7, 5, 10, 4, k); r(7, 8, 10, 1, gold); }
  else if (L.hat == "cap") { r(7, 6, 10, 4, k); r(8, 5, 8, 1, k); r(7, 9, 10, 1, shade(k, .7)); }
  else if (L.hat == "fur") { r(6, 6, 12, 4, k); r(7, 4, 10, 2, shade(k, 1.2)); for (int x = 6; x < 18; x += 2) r(x, 9, 1, 1, shade(k, 1.35)); }
  else if (L.hat == "tall") { r(7, 1, 10, 9, k); r(7, 8, 10, 2, gold); r(7, 4, 10, 1, shade(k, .75)); }
  g = outline(g);
  /* предмет в руке поверх контура */
  const int ix = back ? 3 : 20;
  const std::string& it = L.item;
  if (it == "spear") { r(ix, 3, 1, 31, "#8a6238"_c); r(ix - 1, 1, 3, 3, "#d7dde0"_c); r(ix, 0, 1, 1, "#ffffff"_c); }
  if (it == "staff") { r(ix, 8, 1, 26, "#6d4a2b"_c); r(ix - 1, 7, 3, 2, "#8a6238"_c); }
  if (it == "hammer" && !back) { r(19, 19, 1, 8, "#6d4a2b"_c); r(17, 17, 5, 3, "#8b969c"_c); }
  if (it == "sword" && !side) { r(back ? 16 : 7, 24, 1, 8, "#c9a24c"_c); r(back ? 15 : 6, 23, 3, 1, gold); }
  if (it == "bag") { r(side ? 7 : 15, 23, 5, 5, "#a8793f"_c); r(side ? 7 : 15, 23, 5, 1, "#6d4a2b"_c); }
  if (it == "brush" && !back) { r(19, 22, 1, 5, "#c9a24c"_c); r(19, 20, 1, 2, "#f0ead8"_c); }
  return g;
}

Canvas charSheet(const Look& L) {
  static const double PHASE[WALK] = {0, .5, 1, .5, 0, -.5, -1, -.5};
  Canvas c(FW * COLS, FH * 3);
  for (int d = 0; d < 3; d++) {
    for (int f = 0; f < WALK; f++) c.blit(charFrame(L, Dir(d), PHASE[f]), f * FW, d * FH);
    c.blit(charFrame(L, Dir(d), 0, true), BLINK * FW, d * FH);
  }
  return c;
}
}  // namespace art
