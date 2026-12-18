/* Вся 2D-графика рисуется кодом: персонажи (8 направлений, шаг и бег), тени, окружение, земля. */
(function () {
  const FW = 24, FH = 36;
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const shade = (hex, f) => {
    const n = parseInt(hex.slice(1), 16);
    const ch = s => Math.max(0, Math.min(255, Math.round(((n >> s) & 255) * f)));
    return '#' + ((1 << 24) + (ch(16) << 16) + (ch(8) << 8) + ch(0)).toString(16).slice(1);
  };
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + .5) / 16);
  const ramp = (cols, t, x, y) => {
    const v = Math.max(0, Math.min(.999, t)) * (cols.length - 1), i = Math.floor(v);
    return cols[i + (v - i > BAYER[(y & 3) * 4 + (x & 3)] ? 1 : 0)];
  };
  const R = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  /* блок с лёгкой тенью справа и снизу */
  const B = (g, x, y, w, h, c) => { R(g, x, y, w, h, c); if (w > 2) R(g, x + w - 1, y, 1, h, shade(c, .78)); if (h > 3) R(g, x, y + h - 1, w, 1, shade(c, .8)); };
  /* фигура по функции: fn(x,y) → цвет или null */
  const plot = (w, h, fn) => { const c = mk(w, h), g = c.getContext('2d'); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const k = fn(x, y); if (k) R(g, x, y, 1, 1, k); } return c; };
  const outline = (c, col) => {
    const g = c.getContext('2d'), d = g.getImageData(0, 0, c.width, c.height).data, w = c.width, h = c.height;
    const a = (x, y) => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] > 200;
    g.fillStyle = col || '#2a1712';
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!a(x, y) && (a(x - 1, y) || a(x + 1, y) || a(x, y - 1) || a(x, y + 1))) g.fillRect(x, y, 1, 1);
    return c;
  };

  /* ---------------- персонажи ----------------
     5 ракурсов: вниз, вверх, вбок, вниз-вбок, вверх-вбок; влево — зеркально.
     Кадры листа: 0 стоит, 1 моргает, 2 вдох, 3–10 шаг, 11–18 бег (только у героя). */
  const DIRS = ['down', 'up', 'side', 'downside', 'upside'], STRIDE = 8, WALK0 = 3, RUN0 = 11, ROW = 20;
  function charFrame(L, dir, pose) {
    const { th = null, run = false, blink = false } = pose || {};
    const side = dir === 'side', back = dir === 'up' || dir === 'upside', dia = dir === 'downside' || dir === 'upside', front = !side && !back;
    const go = th !== null, sw = go ? Math.sin(th) : 0, wide = Math.abs(sw) > .5;
    const up = go && (run ? wide : !wide) ? -1 : 0;   // при шаге тело поднимается, когда ноги вместе, при беге — в полёте
    const lean = run && (side || dia) ? 1 : 0;
    let c = mk(FW, FH), g = c.getContext('2d');
    const r = (x, y, w, h, k) => R(g, x, y + up, w, h, k), b = (x, y, w, h, k) => B(g, x, y + up, w, h, k);
    const gold = L.trim, pants = L.pants, boots = L.boots;

    if (L.cape && !back) b(dia ? 5 : 6, 18, side ? 5 : 12, 13, L.cape);
    if (L.pack && (side || dir === 'downside')) { b(5, 19, 4, 7, '#8a6238'); r(5, 21, 4, 1, '#5a3a22'); }
    /* ноги: ступня идёт вперёд по воздуху и назад по земле */
    const leg = (hip, w, a, k) => {
      const s = go ? Math.sin(a) : 0, reach = side ? (run ? 5 : 4) : dia ? (run ? 4 : 3) : 0;
      const lift = go ? Math.round(Math.max(0, Math.cos(a)) * (run ? 4 : 2)) + (run && wide ? 1 : 0) : 0;
      const fx = hip + Math.round(s * reach), fy = 31 - lift + (go && !side ? Math.round(s * (back ? -1 : 1) * .8) : 0);
      for (let y = 26 + up; y < fy; y++) R(g, Math.round(hip + (fx - hip) * (y - 25) / Math.max(1, fy - 25)), y, w, 1, k);
      R(g, fx, fy, w + (side && go ? 1 : 0), 3, boots);
    };
    const dark = shade(pants, .76);
    if (side) { if (go) { leg(10, 4, th + Math.PI, dark); leg(10, 4, th, pants); } else leg(9, 5, 0, pants); }
    else if (dia) { leg(13, 3, th + Math.PI, dark); leg(8, 4, th, pants); }
    else { leg(8, 3, th, pants); leg(13, 3, th + Math.PI, shade(pants, .88)); }
    /* дальняя рука качается навстречу ближней */
    const arm = go ? Math.round(-sw * (run ? 4 : 3) * (dia ? (run ? .4 : .75) : 1)) : 0, sleeve = shade(L.top, .9), deep = shade(L.top, .68);
    const bent = (x, o, k, w) => { b(x + Math.round(o / 2), 19, w, 4, k); b(x + o, 22, dia ? w : w + 1, 2, k); r(x + o + (dia ? w - 1 : w), 21, 2, 2, L.skin); };
    const straight = (x, o, k, w) => { for (let i = 0; i < 6; i++) r(x + Math.round(o * i / 5), 19 + i, w, 1, k); r(x + o, 25, w, 2, L.skin); };
    if (side && go) (run ? bent : straight)(10, -arm, deep, 3);
    if (dia) (run && go ? bent : straight)(dir === 'upside' ? 5 : 16, -arm, deep, 2);
    /* туловище */
    const bx = side ? 8 : 7, bw = side ? 8 : 10, mid = dia ? 13 : 11;
    b(bx, 18, bw, 9, L.top);
    if (dia) r(back ? bx : bx + bw - 1, 18, 1, 9, shade(L.top, .78));
    if (L.coat) { b(bx - (side ? 0 : 1), 25, bw + (side ? 0 : 2), 6, L.top); r(bx - (side ? 0 : 1), 30, bw + (side ? 0 : 2), 1, gold); }
    if (front) { r(mid, 18, 2, L.coat ? 12 : 9, gold); r(mid - 1, 18, 4, 2, L.under || L.top); }
    r(bx, 24, bw, 1, shade(L.boots, 1.15)); if (front) r(mid, 24, 2, 1, gold);
    if (L.apron && !back) b(side ? 12 : dia ? 10 : 8, 20, side ? 4 : dia ? 7 : 8, 10, L.apron);
    if (L.cape && back) b(6, 18, dia ? 11 : 12, 14, L.cape);
    if (L.pack && back) { const x = dia ? 6 : 8; b(x, 18, 8, 8, '#8a6238'); r(x, 21, 8, 1, '#5a3a22'); }
    if ((L.hat === 'pointedGold' || L.plates) && !back) for (let y = 19; y < 24; y += 2) for (let x = bx + (y % 4 ? 1 : 2); x < bx + bw - 1; x += 3) r(x, y, 1, 1, gold);
    /* ближние руки */
    if (side || dia) {
      const x = side ? 10 : back ? 15 : 6; (run && go ? bent : straight)(x, arm, sleeve, 3);
      if (L.gadget) r(x + arm, run && go ? 22 : 23, 3, 1, '#62e6d2');
    } else {
      const k = run ? 2 : 1, p = sw > .5 ? k : 0, q = sw < -.5 ? k : 0, len = run && go ? 4 : 6;
      b(5, 19 + p, 2, len, shade(L.top, .93)); b(17, 19 + q, 2, len, shade(L.top, .82));
      r(5, 19 + len + p, 2, run && go ? 2 : 1, L.skin); r(17, 19 + len + q, 2, run && go ? 2 : 1, L.skin);
      if (L.gadget) r(17, 17 + len + q, 2, 1, '#62e6d2');
    }
    /* голова */
    const hx = side ? 8 : 7, hw = side ? 9 : 10, hair = L.hair, brow = shade(hair, .8), eye = blink ? shade(L.skin, .7) : '#22140f', ey = blink ? 13 : 12, eh = blink ? 1 : 2;
    if (back) { b(hx, 8, hw, 10, hair); r(9, 17, 6, 1, L.skin); if (dia) { r(15, 12, 2, 5, L.skin); r(14, 16, 2, 2, shade(L.skin, .86)); } }
    else {
      b(hx, 8, hw, 10, L.skin);
      if (side) { r(8, 8, 4, 8, hair); r(8, 8, 9, 2, hair); r(17, 13, 1, 2, L.skin); r(14, ey, 1, eh, eye); r(13, 11, 3, 1, brow); r(15, 16, 2, 1, shade(L.skin, .6)); }
      else if (dia) { r(7, 8, 10, 2, hair); r(7, 8, 3, 8, hair); r(16, 8, 1, 3, hair); r(11, ey, 1, eh, eye); r(15, ey, 1, eh, eye); r(10, 11, 3, 1, brow); r(14, 11, 2, 1, brow); r(14, 14, 1, 1, shade(L.skin, .82)); r(12, 16, 4, 1, shade(L.skin, .62)); if (L.fem) r(10, 14, 1, 1, '#d98a75'); }
      else { r(7, 8, 10, 2, hair); r(7, 8, 1, 7, hair); r(16, 8, 1, 7, hair); r(9, ey, 1, eh, eye); r(14, ey, 1, eh, eye); r(8, 11, 3, 1, brow); r(13, 11, 3, 1, brow); r(11, 14, 2, 1, shade(L.skin, .82)); r(10, 16, 4, 1, shade(L.skin, .62)); if (L.fem) { r(8, 14, 1, 1, '#d98a75'); r(15, 14, 1, 1, '#d98a75'); } }
    }
    if (L.glasses && !back) { if (side) { r(13, 12, 3, 2, '#bfeee6'); r(10, 12, 3, 1, '#333'); } else if (dia) { r(10, 12, 3, 2, '#bfeee6'); r(14, 12, 2, 2, '#bfeee6'); r(13, 12, 1, 1, '#333'); } else { r(8, 12, 3, 2, '#bfeee6'); r(13, 12, 3, 2, '#bfeee6'); r(11, 12, 2, 1, '#333'); } }
    /* бороды */
    const bd = L.beard;
    if (bd && !back) {
      const x = side ? 12 : dia ? 10 : 8, w = side ? 5 : dia ? 7 : 8, mx = side ? 14 : dia ? 12 : 10, mw = side ? 3 : 4;
      if (bd === 'mustache') r(mx, 15, mw, 1, hair);
      else if (bd === 'goatee') r(mx, 17, mw, 3, hair);
      else { r(x, 16, w, 2, hair); r(mx, 15, mw, 1, hair); if (bd !== 'short') r(x + 1, 18, w - 2, 2, hair); if (bd === 'long') r(side ? 13 : mx, 20, mw, 3, hair); }
    }
    /* причёски */
    if (L.hairstyle === 'bun') r(10, 5, 4, 3, hair);
    if (L.hairstyle === 'bob') { if (side) r(7, 8, 4, 9, hair); else { r(6, 9, dia && !back ? 4 : 2, 8, hair); if (!dia) r(16, 9, 2, 8, hair); } }
    if (L.hairstyle === 'braids') { if (side) r(8, 16, 2, 9, hair); else { r(6, 15, 2, 9, hair); if (!dia || back) r(dia ? 12 : 16, 15, 2, 9, hair); } }
    if (L.hairstyle === 'tail') { if (side || dir === 'downside') r(5, 11, 3, 8, hair); else if (back) r(dia ? 8 : 10, 16, 4, 7, hair); }
    /* шапки */
    const k = L.hatc;
    if (L.hat === 'pointed' || L.hat === 'pointedGold') {
      r(6, 8, 12, 2, shade(k, .8)); r(7, 6, 10, 2, k); r(8, 4, 8, 2, k); r(9, 2, 6, 2, k); r(10, 0, 4, 3, k); r(side ? 8 : 12, 0, 2, 1, shade(k, .8));
      if (back) r(6, 10, dia ? 9 : 12, 7, k); else if (side) r(7, 10, 3, 8, k); else if (dia) r(6, 10, 3, 7, k); else { r(6, 10, 2, 7, k); r(16, 10, 2, 7, k); }
      r(6, 8, 12, 1, gold);
      if (L.hat === 'pointedGold') { r(9, 1, 1, 6, gold); r(14, 1, 1, 6, gold); r(dia ? 12 : 11, 5, 2, 2, gold); }
    } else if (L.hat === 'felt') { r(5, 8, 14, 2, k); r(7, 5, 10, 3, k); r(9, 2, 6, 3, k); r(5, 9, 14, 1, gold); }
    else if (L.hat === 'band') r(7, 9, hw, 1, k);
    else if (L.hat === 'sun') { r(3, 9, 18, 2, k); r(7, 5, 10, 4, k); r(7, 8, 10, 1, gold); }
    else if (L.hat === 'cap') { r(7, 6, 10, 4, k); r(8, 5, 8, 1, k); r(7, 9, 10, 1, shade(k, .7)); }
    else if (L.hat === 'fur') { r(6, 6, 12, 4, k); r(7, 4, 10, 2, shade(k, 1.2)); for (let x = 6; x < 18; x += 2) r(x, 9, 1, 1, shade(k, 1.35)); }
    else if (L.hat === 'tall') { r(7, 1, 10, 9, k); r(7, 8, 10, 2, gold); r(7, 4, 10, 1, shade(k, .75)); }
    /* головные уборы Казахского ханства */
    else if (L.hat === 'helmet') { /* дулыға: остроконечный шлем с бармицей */
      r(7, 5, 10, 5, k); r(8, 3, 8, 2, k); r(10, 1, 4, 2, k); r(11, 0, 2, 1, gold); r(7, 9, 10, 1, gold); r(9, 4, 1, 5, shade(k, 1.25));
      const m = shade(k, .78); if (back) r(6, 10, dia ? 9 : 12, 8, m); else if (side) r(7, 10, 3, 8, m); else if (dia) { r(6, 10, 3, 8, m); r(9, 17, 7, 2, m); } else { r(6, 10, 2, 8, m); r(16, 10, 2, 8, m); r(8, 17, 8, 2, m); }
    }
    else if (L.hat === 'borik') { /* бөрік: высокий верх, меховая опушка; у знати перо филина — үкі */
      r(8, 2, 8, 5, k); r(9, 1, 6, 1, k); r(8, 4, 8, 1, gold); r(6, 7, 12, 3, '#6b4a30'); for (let x = 6; x < 18; x += 2) r(x, 7, 1, 1, '#8a6a48');
      if (L.uki) { r(14, 0, 1, 3, '#f4efe2'); r(15, 0, 1, 1, '#2a1712'); }
    }
    else if (L.hat === 'takiya') { r(7, 6, 10, 3, k); r(8, 5, 8, 1, k); for (let x = 8; x < 16; x += 2) r(x, 7, 1, 1, gold); }
    else if (L.hat === 'turban') { r(6, 5, 12, 5, k); r(7, 3, 10, 2, k); r(6, 7, 12, 1, shade(k, .85)); r(8, 4, 8, 1, shade(k, .9)); }
    else if (L.hat === 'kimeshek') { /* кимешек: белое покрывало замужней женщины */
      const w = '#f4efe2', w2 = '#ddd5c2';
      r(6, 4, 12, 6, w); r(7, 3, 10, 1, w); r(6, 6, 12, 1, gold);
      if (back) r(6, 10, dia ? 9 : 12, 10, w2); else if (side) { r(7, 10, 3, 9, w2); r(14, 17, 3, 2, w); } else if (dia) { r(6, 10, 4, 9, w2); r(10, 17, 7, 3, w); } else { r(6, 10, 2, 9, w2); r(16, 10, 2, 9, w2); r(8, 17, 8, 3, w); r(10, 19, 4, 2, w); }
    }
    /* на бегу корпус наклонён вперёд */
    if (lean) { const t = mk(FW, FH), q = t.getContext('2d'); q.drawImage(c, 0, 22, FW, 14, 0, 22, FW, 14); q.drawImage(c, 0, 0, FW, 22, 1, 0, FW, 22); c = t; g = q; }
    outline(c);
    /* предмет в руке поверх контура */
    const ix = dir === 'up' ? 3 : 20, it = L.item;
    if (it === 'spear') { r(ix, 3, 1, 31, '#8a6238'); r(ix - 1, 1, 3, 3, '#d7dde0'); r(ix, 0, 1, 1, '#fff'); }
    if (it === 'staff') { r(ix, 8, 1, 26, '#6d4a2b'); r(ix - 1, 7, 3, 2, '#8a6238'); }
    if (it === 'hammer' && !back) { r(19, 19, 1, 8, '#6d4a2b'); r(17, 17, 5, 3, '#8b969c'); }
    if (it === 'sword' && !side) { r(back ? 16 : 7, 24, 1, 8, '#c9a24c'); r(back ? 15 : 6, 23, 3, 1, gold); }
    if (it === 'bag') { r(side ? 7 : 15, 23, 5, 5, '#a8793f'); r(side ? 7 : 15, 23, 5, 1, '#6d4a2b'); }
    if (it === 'brush' && !back) { r(19, 22, 1, 5, '#c9a24c'); r(19, 20, 1, 2, '#f0ead8'); }
    if (it === 'dombra' && !back) { r(20, 10, 1, 13, '#6d4a2b'); r(19, 9, 3, 2, '#4b2e1e'); r(18, 22, 5, 4, '#b07a3f'); r(19, 26, 3, 2, '#b07a3f'); r(20, 23, 1, 1, '#3a2215'); }
    if (it === 'shield' && !back) { const x0 = side ? 13 : 1; r(x0 + 1, 19, 6, 9, '#8a6238'); r(x0, 21, 8, 5, '#8a6238'); r(x0 + 3, 22, 2, 3, gold); }
    return c;
  }
  /* лист: 5 строк (ракурсы) × кадры */
  function charSheet(L, runs) {
    const n = runs ? RUN0 + STRIDE : RUN0, c = mk(FW * n, FH * 5), g = c.getContext('2d');
    DIRS.forEach((d, j) => {
      const put = (f, i) => g.drawImage(f, i * FW, j * FH), stand = charFrame(L, d);
      put(stand, 0); put(charFrame(L, d, { blink: true }), 1);
      g.drawImage(stand, 0, 24, FW, 12, 2 * FW, j * FH + 24, FW, 12); g.drawImage(stand, 0, 0, FW, 24, 2 * FW, j * FH + 1, FW, 24);
      for (let f = 0; f < STRIDE; f++) { const th = (f + .5) / STRIDE * Math.PI * 2; put(charFrame(L, d, { th }), WALK0 + f); if (runs) put(charFrame(L, d, { th, run: true }), RUN0 + f); }
    });
    return c;
  }
  const HERO = { skin: '#e8b88e', hair: '#3b2416', top: '#2f6f78', trim: '#f0b94a', under: '#efe3c8', pants: '#39424f', boots: '#232a33', gadget: true, pack: true };

  /* ---------------- тени ----------------
     Силуэт ложится на землю в сторону от солнца; соседние тени сливаются и не темнеют дважды. */
  const FOOT = 34;
  const pixels = c => c.getContext('2d').getImageData(0, 0, c.width, c.height);
  function shadowMask(w, h) {
    const m = new Uint8Array(w * h), put = (x, y, v) => { if (x >= 0 && y >= 0 && x < w && y < h) { const i = y * w + x, k = Math.min(255, v * 255); if (k > m[i]) m[i] = k; } };
    return {
      cast(im, sx, sy, sw, rows, x, foot, flip, sun) {
        for (let j = 0, len = Math.floor(rows * sun.dy); j <= len; j++) {
          const high = j / sun.dy, row = rows - 1 - Math.floor(high), last = Math.max(0, row - Math.floor(1 / sun.dy)); if (row < 0) break;
          const shift = Math.floor(high * sun.dx), v = 1 - .5 * high / rows;
          for (let i = 0; i < sw; i++) for (let r = row; r >= last; r--) if (im.data[((sy + r) * im.width + sx + (flip ? sw - 1 - i : i)) * 4 + 3] > 60) { put(x + i + shift, foot + j, v); break; }
        }
      },
      contact(cx, cy, rx, ry, k) { for (let y = -Math.floor(ry); y <= ry; y++) for (let x = -Math.floor(rx); x <= rx; x++) { const d = (x / rx) ** 2 + (y / ry) ** 2; if (d < 1) put(Math.round(cx + x), Math.round(cy + y), k * (1 - d * .45)); } },
      bake(strength) {
        const c = mk(w, h), g = c.getContext('2d'), im = g.createImageData(w, h), d = im.data, at = (x, y) => x < 0 || y < 0 || x >= w || y >= h ? 0 : m[y * w + x];
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
          const s = at(x, y) * 4 + (at(x - 1, y) + at(x + 1, y) + at(x, y - 1) + at(x, y + 1)) * 2 + at(x - 1, y - 1) + at(x + 1, y - 1) + at(x - 1, y + 1) + at(x + 1, y + 1);
          if (s) { const i = (y * w + x) * 4; d[i] = 14; d[i + 1] = 16; d[i + 2] = 40; d[i + 3] = s / 16 * strength; }
        }
        g.putImageData(im, 0, 0); return c;
      }
    };
  }
  /* тень одного рисунка; место картинки: левый край − 3, линия опоры − 4 */
  function shadowOf(c, foot, flip, sun) {
    const m = shadowMask(c.width + Math.ceil(foot * sun.dx) + 6, Math.ceil(foot * sun.dy) + 9);
    m.cast(pixels(c), 0, 0, c.width, foot, 3, 4, flip, sun); m.contact(3 + c.width / 2, 4, 17, 3, 1); return m.bake(sun.k);
  }
  /* тени всех кадров персонажа: строки 0–4 — вправо, 5–9 — влево */
  function shadowSheet(sheet, sun) {
    const n = sheet.width / FW, w = FW + Math.ceil(FOOT * sun.dx) + 6, h = Math.ceil(FOOT * sun.dy) + 9, im = pixels(sheet), m = shadowMask(w * n, h * 10);
    for (let j = 0; j < 10; j++) for (let f = 0; f < n; f++) { m.cast(im, f * FW, (j % 5) * FH, FW, FOOT, f * w + 3, j * h + 4, j > 4, sun); m.contact(f * w + 15, j * h + 4, 8, 3, 1); }
    return { canvas: m.bake(sun.k), w, h, n };
  }

  /* ---------------- простое окружение ---------------- */
  const O = {};
  O.shadow = () => plot(20, 8, (x, y) => ((x - 9.5) / 9.5) ** 2 + ((y - 3.5) / 3.5) ** 2 < 1 ? 'rgba(20,12,8,.32)' : null);
  O.yurt = () => {
    const felt = ['#8f7d5e', '#b9a67f', '#d9c9a2', '#efe3c8'];
    const c = plot(84, 64, (x, y) => {
      const u = (x - 42) / 39;
      if (Math.abs(u) > 1) return null;
      const top = 32 - 26 * Math.sqrt(Math.max(0, 1 - u * u * .98));
      if (y < top || y > 60 - 4 * u * u * -1 * -1 * .0 - (u * u) * 4) return null;
      if (y > 33 && y < 38) return (Math.floor(x / 3) + y) % 2 ? '#8f3327' : '#d9a441';
      return ramp(felt, .78 - u * .42 - (y > 38 ? .1 : 0), x, y);
    });
    const g = c.getContext('2d'); R(g, 34, 38, 16, 22, '#5a2a1e'); R(g, 36, 40, 12, 20, '#8f3327'); for (let y = 42; y < 58; y += 4) R(g, 38, y, 8, 1, '#d9a441'); R(g, 36, 4, 12, 3, '#4b2e1e');
    return outline(c);
  };
  O.wagon = () => { const c = plot(68, 44, (x, y) => { const u = (x - 34) / 30; return Math.abs(u) < 1 && y > 24 - 20 * Math.sqrt(1 - u * u) && y < 28 ? ramp(['#9c8a68', '#c9b891', '#e6d8b6'], .8 - u * .4, x, y) : null; }); const g = c.getContext('2d'); B(g, 3, 28, 62, 5, '#6d4a2b'); [14, 54].forEach(w => { for (let y = -8; y <= 8; y++) for (let x = -8; x <= 8; x++) { const d = Math.hypot(x, y); if (d < 8.5 && (d > 6 || Math.abs(x) < 1 || Math.abs(y) < 1)) R(g, w + x, 33 + y, 1, 1, '#4b2e1e'); } }); return outline(c); };
  O.fire = () => [0, 1, 2, 3].map(f => { const c = mk(30, 34), g = c.getContext('2d'); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28; B(g, Math.round(13 + Math.cos(a) * 11), Math.round(26 + Math.sin(a) * 5), 4, 3, i % 2 ? '#8b8378' : '#a39a8c'); } R(g, 8, 25, 14, 3, '#4b2e1e'); const h = [16, 19, 15, 18][f]; for (let y = 0; y < h; y++) { const w = Math.round((1 - y / h) * 6 + Math.sin(y * .8 + f * 1.7) * 1.4); if (w > 0) { R(g, 15 - w, 26 - y, w * 2, 1, '#d9542b'); if (w > 2) R(g, 15 - w + 2, 26 - y, w * 2 - 4, 1, y < h * .5 ? '#ffe08a' : '#f59a35'); } } return c; });
  O.forge = () => [0, 1].map(f => { const c = mk(46, 46), g = c.getContext('2d'); B(g, 6, 14, 34, 30, '#7d7267'); for (let y = 16; y < 42; y += 5) for (let x = 8 + (y % 2) * 3; x < 36; x += 8) R(g, x, y, 5, 1, '#5f564d'); B(g, 16, 2, 14, 13, '#6a6057'); R(g, 14, 26, 18, 16, '#2a1712'); R(g, 16, 30, 14, 12, f ? '#f59a35' : '#e2702d'); R(g, 19, 34, 8, 8, '#ffe08a'); return outline(c); });
  O.anvil = () => { const c = mk(22, 18), g = c.getContext('2d'); B(g, 7, 8, 8, 8, '#6d4a2b'); B(g, 2, 3, 18, 5, '#8b969c'); return outline(c); };
  O.stall = () => { const c = mk(70, 40), g = c.getContext('2d'); B(g, 2, 4, 66, 32, '#8f3327'); R(g, 5, 7, 60, 26, '#b5533c'); for (let x = 8; x < 62; x += 8) { R(g, x, 9, 4, 2, '#d9a441'); R(g, x, 29, 4, 2, '#d9a441'); } B(g, 12, 13, 9, 10, '#3c7f7a'); B(g, 25, 14, 8, 8, '#c9a24c'); B(g, 38, 12, 10, 11, '#8a6238'); B(g, 52, 14, 8, 8, '#e6d7b0'); return c; };
  O.rack = () => { const c = mk(40, 34), g = c.getContext('2d'); R(g, 3, 10, 34, 2, '#6d4a2b'); R(g, 5, 8, 2, 24, '#6d4a2b'); R(g, 33, 8, 2, 24, '#6d4a2b'); [11, 17, 23, 29].forEach((x, i) => { R(g, x, 2, 1, 28, '#8a6238'); R(g, x - 1, i % 2 ? 2 : 4, 3, 4, '#cfd6d9'); }); return outline(c); };
  O.target = () => { const c = plot(26, 34, (x, y) => { const d = Math.hypot(x - 13, y - 13); return d < 11 ? (d < 3 ? '#d9542b' : d < 7 ? '#efe3c8' : '#a8793f') : (y > 22 && (x === 7 || x === 8 || x === 18 || x === 19) ? '#6d4a2b' : null); }); return outline(c); };
  O.banner = () => [0, 1].map(f => { const c = mk(30, 60), g = c.getContext('2d'); R(g, 4, 2, 2, 56, '#6d4a2b'); for (let x = 0; x < 20; x++) { const o = Math.round(Math.sin(x * .45 + f * 2.2) * 1.5); R(g, 6 + x, 5 + o, 1, 16 - Math.floor(x / 4), x % 6 < 1 ? '#d9a441' : '#a63d2f'); } return outline(c); });
  /* конь под седлом: 4 кадра скачки */
  O.mount = () => [0, 1, 2, 3].map(f => {
    const k = '#8a5230', d = shade(k, .6), c = mk(50, 40), g = c.getContext('2d'), up = f % 2 ? -1 : 0;
    const legs = [[10, 14, 30, 34], [6, 16, 28, 38], [10, 14, 30, 34], [13, 9, 34, 27]][f];
    legs.forEach((x, i) => R(g, x, 25 + up, 3, f % 2 ? 10 : 12, i % 2 ? shade(k, .78) : k));
    B(g, 8, 15 + up, 29, 12, k); R(g, f % 2 ? 2 : 5, 15 + up, f % 2 ? 6 : 3, f % 2 ? 4 : 13, d);
    B(g, 33, 7 + up, 7, 13, k); B(g, 36, 5 + up, 10, 6, k); R(g, 32, 4 + up, 3, 13, d); R(g, 41, 6 + up, 1, 1, '#111'); R(g, 43, 9 + up, 3, 1, '#f0b94a');
    R(g, 15, 14 + up, 13, 5, '#a63d2f'); R(g, 15, 18 + up, 13, 1, '#f0b94a'); R(g, 34, 14 + up, 5, 1, '#f0b94a');
    return outline(c);
  });
  O.horse = (k = '#8a5230') => [0, 1].map(f => { const c = mk(46, 38), g = c.getContext('2d'), d = shade(k, .65); [10, 14, 28, 32].forEach((x, i) => R(g, x, 24, 3, 12, i % 2 ? shade(k, .8) : k)); B(g, 8, 13, 27, 12, k); R(g, 5, 14, 3, 14, d); if (f) { B(g, 32, 16, 6, 10, k); B(g, 34, 24, 9, 6, k); R(g, 31, 14, 3, 9, d); } else { B(g, 32, 6, 6, 12, k); B(g, 34, 4, 9, 6, k); R(g, 31, 4, 3, 11, d); R(g, 39, 5, 1, 1, '#111'); } return outline(c); });
  O.sheep = () => [0, 1].map(f => { const c = mk(24, 20), g = c.getContext('2d'); [6, 9, 14, 17].forEach(x => R(g, x, 12, 2, 6, '#3f332b')); B(g, 4, 5, 16, 9, '#e9e0cd'); for (let i = 0; i < 8; i++) R(g, 5 + i * 2, 5 + (i % 3) * 2, 1, 1, '#cbbfa6'); B(g, 18, f ? 10 : 4, 5, 5, '#4b3d33'); return outline(c); });
  O.fence = () => { const c = mk(36, 18), g = c.getContext('2d'); R(g, 0, 5, 36, 2, '#8a6238'); R(g, 0, 10, 36, 2, '#7a5430'); [2, 17, 32].forEach(x => B(g, x, 2, 3, 14, '#6d4a2b')); return c; };
  O.tree = () => { const c = plot(44, 52, (x, y) => { for (const [cx, cy, r] of [[22, 16, 14], [12, 24, 10], [32, 24, 10], [22, 27, 12]]) { if (Math.hypot(x - cx, y - cy) < r + ((x * 7 + y * 13) % 3) - 1) return ramp(['#33502b', '#48692f', '#658a3a', '#8aa84a'], .85 - (y / 40) * .7 - (x - 16) * .012, x, y); } return null; }); const g = c.getContext('2d'); B(g, 19, 36, 6, 14, '#6d4a2b'); return outline(c); };
  O.spruce = () => { const c = plot(34, 56, (x, y) => { if (y < 2 || y > 46) return null; const w = ((y % 12) + 4) * .55 + y * .16; return Math.abs(x - 17) < w ? ramp(['#1f3b2e', '#2c5340', '#437257'], .75 - (x - 10) * .03, x, y) : null; }); B(c.getContext('2d'), 15, 46, 4, 8, '#5a3a22'); return outline(c); };
  O.bush = () => outline(plot(24, 18, (x, y) => Math.hypot((x - 12) / 1.2, y - 10) < 7.4 + (x * 5 + y * 3) % 2 ? ramp(['#5d6b35', '#7c8a42', '#a3a957'], .9 - y / 18, x, y) : null));
  O.rock = () => outline(plot(26, 20, (x, y) => Math.hypot((x - 13) / 1.35, y - 12) < 7.5 ? ramp(['#6a635b', '#8b8378', '#aba294'], .95 - y / 20 - x * .01, x, y) : null));
  O.petro = () => { const c = plot(78, 56, (x, y) => y > 8 + Math.abs(x - 34) * .25 + (x % 9 < 2 ? 2 : 0) && x > 2 && x < 76 && y < 54 ? ramp(['#6a4a38', '#8a6247', '#a87c5a'], .85 - y / 80 - ((x * 3 + y) % 7 < 1 ? .2 : 0), x, y) : null); const g = c.getContext('2d'), p = '#ecd3ad'; const deer = (x, y) => { R(g, x, y, 11, 4, p); [0, 3, 7, 10].forEach(q => R(g, x + q, y + 4, 1, 4, p)); R(g, x + 11, y - 3, 1, 5, p); R(g, x + 12, y - 4, 3, 2, p); R(g, x + 5, y - 5, 7, 1, p); R(g, x + 6, y - 7, 1, 2, p); R(g, x + 9, y - 7, 1, 2, p); }; deer(14, 26); deer(40, 24); deer(26, 40); R(g, 58, 36, 2, 8, p); R(g, 55, 38, 8, 1, p); R(g, 57, 44, 1, 4, p); R(g, 60, 44, 1, 4, p); return outline(c); };
  O.kurgan = () => outline(plot(180, 84, (x, y) => { const u = (x - 90) / 86, t = 78 - 70 * Math.pow(Math.max(0, 1 - u * u), .75); return Math.abs(u) < 1 && y > t && y < 80 - u * u * 6 ? ramp(['#4e4a3c', '#6b6449', '#8f8458', '#b5a669'], .75 - u * .5 - (y - t) * .003 - ((x * 13 + y * 7) % 11 < 2 ? .18 : 0), x, y) : null; }));
  O.mound = () => outline(plot(104, 50, (x, y) => { const u = (x - 52) / 49, t = 46 - 38 * Math.pow(Math.max(0, 1 - u * u), .7); return Math.abs(u) < 1 && y > t && y < 47 ? ramp(['#5a5450', '#7d7670', '#a39c92', '#c8c2b6'], .75 - u * .45 - ((x * 5 + y * 11) % 7 < 2 ? .22 : 0), x, y) : null; }));
  O.menhir = () => outline(plot(16, 32, (x, y) => x > 3 + (y < 5 ? 2 : 0) && x < 12 - (y < 3 ? 2 : 0) && y > 2 && y < 30 ? ramp(['#57514b', '#7d7670', '#9d958a'], .9 - x * .05, x, y) : null));
  O.pit = () => { const c = mk(128, 84), g = c.getContext('2d'); B(g, 2, 2, 124, 80, '#a98a5c'); R(g, 8, 8, 112, 66, '#5e4430'); R(g, 8, 8, 112, 8, '#463122'); R(g, 14, 18, 100, 54, '#76573c'); for (let x = 14; x < 114; x += 25) R(g, x, 18, 1, 54, '#e6d7b0'); for (let y = 18; y < 72; y += 18) R(g, 14, y, 100, 1, '#e6d7b0'); const k = '#f0c05a', s = '#d19a35'; R(g, 34, 40, 10, 8, k); R(g, 22, 42, 12, 4, s); R(g, 16, 43, 6, 2, k); R(g, 45, 37, 24, 14, s); for (let x = 46; x < 68; x += 3) for (let y = 38; y < 50; y += 3) R(g, x, y, 1, 1, '#ffe9a8'); R(g, 69, 38, 24, 5, s); R(g, 69, 45, 24, 5, s); R(g, 50, 33, 18, 3, k); R(g, 50, 52, 18, 3, k); return c; };
  O.capsule = () => [0, 1].map(f => { const c = mk(18, 24), g = c.getContext('2d'); B(g, 3, 16, 12, 6, '#4a5a63'); R(g, 5, 4, 8, 12, f ? '#8ff5e4' : '#5cd6c4'); R(g, 7, 6, 4, 8, '#efe3c8'); R(g, 8, 8, 2, 1, '#8f3327'); R(g, 8, 10, 2, 1, '#8f3327'); B(g, 3, 2, 12, 3, '#4a5a63'); return outline(c, '#17343b'); });
  O.relic = () => [0, 1].map(f => { const c = mk(22, 24), g = c.getContext('2d'); B(g, 3, 14, 16, 8, '#8f3327'); R(g, 3, 14, 16, 2, '#b5533c'); R(g, 7, 7, 8, 7, '#e0a93f'); R(g, 9, 5, 4, 3, '#f0c05a'); R(g, f ? 8 : 12, f ? 6 : 8, 2, 2, '#fff6d6'); return outline(c); });
  O.portal = active => [0, 1, 2, 3].map(f => plot(92, 100, (x, y) => {
    const dx = (x - 46) / 38, dy = (y - 46) / 42, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
    if (y > 84 && x > 16 && x < 76 && y < 97) return y < 87 ? '#8b9aa0' : y > 94 ? '#26343b' : (x % 12 < 2 && active ? '#62e6d2' : '#4a5a63');
    if (d > .82 && d < 1.03) return (Math.round(a * 4 + f * .5) % 3 === 0) ? (active ? '#c8fff5' : '#d9a441') : ramp(['#33434b', '#5c6d75', '#93a3a9'], .8 - dy * .5 - dx * .3, x, y);
    if (d <= .82) { if (!active) return d > .78 ? '#17343b' : null; return ramp(['#0d3b45', '#1c7c80', '#3fb8a9', '#8ff5e4', '#f2fffb'], .45 + .4 * Math.sin(a * 3 + d * 11 - f * 1.57) + (.35 - d * .5), x, y); }
    return null;
  }));
  O.desk = () => [0, 1].map(f => { const c = mk(56, 42), g = c.getContext('2d'); B(g, 2, 22, 52, 6, '#b9c4c7'); R(g, 4, 28, 48, 11, '#6f8087'); [6, 30].forEach((x, i) => { B(g, x, 4, 20, 14, '#26343b'); R(g, x + 2, 6, 16, 10, '#123f47'); for (let k = 0; k < 4; k++) R(g, x + 3, 7 + k * 2, 4 + (k * 5 + f * 3 + i * 4) % 10, 1, k % 2 ? '#f0b94a' : '#62e6d2'); R(g, x + 8, 18, 4, 4, '#4a5a63'); }); return outline(c, '#17262c'); });
  O.server = () => [0, 1].map(f => { const c = mk(30, 52), g = c.getContext('2d'); B(g, 2, 2, 26, 48, '#33434b'); for (let y = 6; y < 46; y += 6) { R(g, 5, y, 20, 4, '#1b2a30'); R(g, 7 + (y * 3 + f * 7) % 14, y + 1, 2, 2, '#62e6d2'); R(g, 22, y + 1, 1, 2, f ? '#f0b94a' : '#a63d2f'); } return outline(c, '#17262c'); });
  O.shelf = () => { const c = mk(54, 50), g = c.getContext('2d'); B(g, 2, 2, 50, 46, '#6d4a2b'); [5, 19, 33].forEach((y, r) => { R(g, 5, y, 44, 12, '#3a2618'); for (let x = 6; x < 46; x += 4) { const h = 7 + (x * 7 + r * 5) % 4; R(g, x, y + 12 - h, 3, h, ['#a63d2f', '#3c7f7a', '#d9a441', '#efe3c8', '#5b4a6a'][(x + r * 3) % 5]); } }); return outline(c); };
  O.wallmap = () => plot(108, 40, (x, y) => { if (x < 2 || y < 2 || x > 105 || y > 37) return '#8b9aa0'; const l = Math.sin(x * .09) * 5 + Math.sin(x * .23) * 3; if (y > 12 + l && y < 30 + l * .5 && x > 10 && x < 98) return (x === 30 && y === 22) || (x > 70 && x < 73 && y > 22 && y < 25) ? '#f0b94a' : ramp(['#2d8f8a', '#62c9b8'], .6 - y / 60, x, y); return x % 12 === 0 || y % 10 === 0 ? '#1d4a53' : '#123840'; });
  O.plant = () => { const c = mk(22, 34), g = c.getContext('2d'); B(g, 6, 22, 10, 10, '#b5533c'); [[10, 4, 3, 18], [5, 9, 3, 12], [15, 8, 3, 13], [2, 14, 4, 4], [17, 13, 4, 4]].forEach(q => B(g, ...q, '#4c7f4a')); return outline(c); };
  O.caseg = () => { const c = mk(30, 42), g = c.getContext('2d'); B(g, 3, 24, 24, 16, '#4a5a63'); R(g, 5, 4, 20, 20, 'rgba(160,235,225,.35)'); R(g, 11, 11, 8, 9, '#e0a93f'); R(g, 13, 8, 4, 4, '#f0c05a'); R(g, 7, 5, 1, 17, '#e8fffb'); B(g, 3, 2, 24, 3, '#8b9aa0'); return outline(c, '#17262c'); };
  O.door = open => { const c = mk(40, 46), g = c.getContext('2d'); B(g, 0, 0, 40, 46, '#8b9aa0'); R(g, 4, 4, 32, 42, open ? '#0f2e35' : '#4a5a63'); if (open) { R(g, 6, 6, 28, 40, '#1c7c80'); R(g, 10, 12, 20, 34, '#3fb8a9'); } else { R(g, 19, 4, 2, 42, '#26343b'); R(g, 9, 20, 6, 3, '#a63d2f'); } return c; };
  O.holo = () => [0, 1, 2].map(f => { const c = mk(72, 64), g = c.getContext('2d'); for (let y = 0; y < 44; y++) { const w = 12 + y * .35; for (let x = Math.round(36 - w); x < 36 + w; x++) if ((x + y + f) % 3 === 0) R(g, x, y, 1, 1, 'rgba(98,230,210,.5)'); } R(g, 32, 6, 8, 9, '#f0c05a'); R(g, 34, 0, 4, 7, '#f0c05a'); R(g, 28, 16, 16, 15, '#e0a93f'); R(g, 30, 31, 5, 8, '#e0a93f'); R(g, 37, 31, 5, 8, '#e0a93f'); B(g, 8, 44, 56, 8, '#8b9aa0'); B(g, 14, 52, 44, 10, '#4a5a63'); for (let x = 12; x < 60; x += 6) R(g, x, 46, 3, 2, (x / 6 + f) % 3 < 1 ? '#f0b94a' : '#62e6d2'); return outline(c, '#17262c'); });
  O.mark = () => { const c = mk(10, 14), g = c.getContext('2d'); R(g, 3, 1, 4, 7, '#f0b94a'); R(g, 3, 10, 4, 3, '#f0b94a'); return outline(c); };
  O.spark = () => { const c = mk(5, 5), g = c.getContext('2d'); R(g, 2, 0, 1, 5, '#fff'); R(g, 0, 2, 5, 1, '#fff'); return c; };

  /* ---------------- земля ---------------- */
  const hash = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), s = v => v * v * (3 - 2 * v), u = s(x - i), v = s(y - j); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };
  const rgb = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const pal = a => a.map(rgb);
  const segDist = (px, py, l) => { let m = 1e9; for (let i = 0; i + 1 < l.length; i++) { const [ax, ay] = l[i], [bx, by] = l[i + 1], dx = bx - ax, dy = by - ay; const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy))); m = Math.min(m, Math.hypot(px - ax - t * dx, py - ay - t * dy)); } return m; };
  function paint(w, h, fn) { const c = mk(w, h), g = c.getContext('2d'), im = g.createImageData(w, h), d = im.data; let i = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const k = fn(x, y); d[i++] = k[0]; d[i++] = k[1]; d[i++] = k[2]; d[i++] = 255; } g.putImageData(im, 0, 0); return c; }

  function steppe(M) {
    const grass = pal(M.dry ? ['#a38d55', '#b9a262', '#cbb371', '#dac384'] : ['#8c8446', '#a39a52', '#b8ab5c', '#cbbb6c']), green = pal(['#6d8040', '#84954a', '#9aa855']), dirt = pal(['#a98353', '#c09a66', '#d2ae79']), sand = pal(['#cdb47c', '#dfc992']), water = pal(['#2c6c80', '#3b8496', '#57a3ad']), far = pal(['#5c6f80', '#778a98', '#93a4ac']), near = pal(['#4d5348', '#6b6d58', '#8c8a6c']), snow = pal(['#c4d2da', '#eef4f5']), sky = pal(['#9cc3cf', '#e4dcc0']);
    const r1 = x => 70 + noise(x * .011, 3) * -58 + noise(x * .05, 9) * 22, r2 = x => 128 - noise(x * .014, 21) * 52 + noise(x * .07, 5) * 14;
    const bridge = M.bridge;
    return paint(M.w, M.h, (x, y) => {
      const n = noise(x * .02, y * .02) * .6 + noise(x * .09, y * .09) * .4;
      if (y < 190) {
        const b = r2(x), a = r1(x);
        if (y < Math.min(a, b)) return ramp(sky, y / 90, x, y);
        if (y < b) { const sl = r1(x + 5 + y * .35) > r1(x + y * .35) ? .75 : .25; return y < a + 16 + n * 14 ? ramp(snow, sl, x, y) : ramp(far, sl * .8 + n * .3 - (y - a) * .002, x, y); }
        const sl = r2(x + 5 + y * .4) > r2(x + y * .4) ? .7 : .3; if (y < 176 + n * 14) return ramp(near, sl * .7 + n * .4, x, y);
      }
      const rd = segDist(x, y, M.river) + n * 10 - 5;
      if (Math.abs(x - bridge.x) < 44 && Math.abs(y - bridge.y) < 15) return (x % 7 === 0) ? [84, 56, 34] : Math.abs(y - bridge.y) > 12 ? [96, 64, 38] : ramp(pal(['#8a6238', '#a8793f']), .5 + n * .4, x, y);
      if (rd < 24) return ramp(water, .3 + n * .5 + (rd > 19 ? .3 : 0), x, y);
      if (rd < 32) return ramp(sand, n, x, y);
      let pd = 1e9; for (const p of M.paths) pd = Math.min(pd, segDist(x, y, p)); pd += n * 9;
      if (pd < 15) return ramp(dirt, .25 + n * .7, x, y);
      /* мощённая жжёным кирпичом площадь у городских ворот */
      for (const [x0, y0, x1, y1] of M.plazas || []) if (x > x0 && x < x1 && y > y0 && y < y1) { const row = Math.floor((y - y0) / 6), sx = (x + (row % 2) * 6) % 12; return sx === 0 || (y - y0) % 6 === 0 ? [140, 96, 64] : ramp(pal(['#b98a5e', '#c99a6c', '#d6aa7c']), .3 + n * .6, x, y); }
      for (const [cx, cy, r] of M.yards) if (Math.hypot(x - cx, (y - cy) * 1.4) + n * 26 < r) return ramp(dirt, .35 + n * .6, x, y);
      const s = hash(x, y); if (s > .994) return [226, 214, 150]; if (s < .004) return [196, 96, 72];
      return rd < 90 ? ramp(green, n * 1.1 + (90 - rd) * -.002, x, y) : ramp(grass, n * 1.15 - .05, x, y);
    });
  }
  function room(M) {
    const fl = M.hall ? pal(['#163840', '#1b434b']) : pal(['#b4c0c0', '#c3cdcb']), ln = M.hall ? rgb('#102c33') : rgb('#98a7a8'), wall = M.hall ? pal(['#0f2b32', '#17414a']) : pal(['#41606a', '#547782']);
    return paint(M.w, M.h, (x, y) => {
      if (x < 12 || x >= M.w - 12 || y >= M.h - 12) return rgb('#1a2b32');
      if (y < 62) return y > 56 ? rgb('#1a2b32') : y > 50 ? rgb('#d9a441') : x % 64 < 2 ? rgb('#2c4650') : ramp(wall, y / 60, x, y);
      const d = Math.hypot(x - M.ring[0], (y - M.ring[1]) * 1.25);
      for (const r of M.hall ? [150, 112, 74] : [84]) if (Math.abs(d - r) < 2) return M.hall ? rgb('#3fb8a9') : rgb('#d9a441');
      if (!M.hall && Math.abs(x - M.ring[0]) < 22 && y > M.ring[1]) return ramp(pal(['#a63d2f', '#b5533c']), .4, x, y);
      if (x % 32 === 0 || (y - 62) % 32 === 0) return ln;
      return ramp(fl, .3 + noise(x * .03, y * .03) * .5, x, y);
    });
  }

  window.ART = { FW, FH, FOOT, DIRS, STRIDE, WALK0, RUN0, ROW, mk, O, HERO, charSheet, charFrame, shadowMask, shadowSheet, shadowOf, pixels, steppe, room, segDist, hash, R, B, plot, outline, ramp, shade, EXTRA: [] };
})();
