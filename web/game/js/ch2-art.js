/* Глава 2 «Казахское ханство»: постройки и вещи XV–XVIII веков, рисунки для архива и старинная карта.
   Как и в art.js, всё рисуется кодом: никаких скачанных картинок. */
(function () {
  const A = window.ART, { mk, O, R, B, plot, outline, ramp, shade } = A;
  const BRICK = ['#9c7350', '#b48a62', '#c9a27a', '#dbb88f'], TILE = ['#1d6f80', '#2b9fb0', '#5cc6c9', '#a7e3dc'];

  /* мавзолей Ходжи Ахмеда Яссауи: огромный портал-пештак с торчащими балками, бирюзовые купола */
  O.mausoleum = () => {
    const c = mk(208, 176), g = c.getContext('2d');
    const dome = (cx, cy, rx, ry) => { const d = plot(rx * 2 + 2, ry + 2, (x, y) => { const u = (x - rx) / rx, v = (ry - y) / ry; return u * u + v * v < 1 ? ((x + 1) % 6 < 1 ? '#17586a' : ramp(TILE, .85 - u * .45 - (1 - v) * .2, x, y)) : null; }); g.drawImage(d, cx - rx, cy - ry); };
    dome(148, 62, 36, 34); B(g, 110, 60, 76, 16, '#2b9fb0'); for (let x = 112; x < 184; x += 6) R(g, x, 63, 3, 10, '#e9d9a8');
    dome(56, 84, 20, 18); B(g, 34, 82, 44, 10, '#2b9fb0');
    B(g, 12, 88, 184, 86, '#b48a62'); for (let y = 92; y < 172; y += 6) for (let x = 14 + (y % 12 ? 0 : 6); x < 194; x += 12) R(g, x, y, 1, 5, '#9c7350');
    B(g, 64, 24, 80, 150, '#c9a27a'); for (let y = 30; y < 172; y += 6) R(g, 66, y, 76, 1, '#b48a62');
    B(g, 54, 18, 14, 156, '#bf9670'); B(g, 140, 18, 14, 156, '#bf9670');
    for (const x of [54, 140]) for (let y = 30; y < 170; y += 22) R(g, x + 1, y, 12, 4, '#2b9fb0');
    R(g, 64, 24, 80, 7, '#1d6f80'); for (let x = 66; x < 142; x += 5) R(g, x, 26, 2, 3, '#a7e3dc');
    const arch = plot(48, 120, (x, y) => { const w = y < 30 ? Math.sqrt(Math.max(0, 900 - (30 - y) ** 2)) * .8 : 24; return Math.abs(x - 24) < w ? (y > 84 && Math.abs(x - 24) < 10 ? '#5a3a22' : ramp(['#3a2a22', '#4a352a', '#5c4434'], .3 + y / 300, x, y)) : null; });
    g.drawImage(arch, 80, 52); R(g, 98, 140, 12, 2, '#d9a441');
    for (const [x, y] of [[66, 40], [138, 40], [66, 62], [138, 62], [66, 84], [138, 84], [90, 34], [118, 34]]) R(g, x - 4, y, 6, 2, '#6d4a2b'); /* балки строительных лесов: их так и не убрали */
    return outline(c);
  };
  /* ақ орда: большая белая юрта хана с узором и шаңыраком */
  O.orda = () => {
    const felt = ['#c9bfa6', '#e2dac6', '#f3eee1', '#ffffff'];
    const c = plot(124, 88, (x, y) => { const u = (x - 62) / 58; if (Math.abs(u) > 1) return null; const top = 44 - 36 * Math.sqrt(Math.max(0, 1 - u * u * .98)); if (y < top || y > 84 - u * u * 4) return null; if (y > 45 && y < 52) return (Math.floor(x / 4) + Math.floor(y / 2)) % 3 ? '#8c1c24' : '#d4a24a'; if (y > 74 && y < 78) return x % 8 < 4 ? '#8c1c24' : '#d4a24a'; return ramp(felt, .82 - u * .4 - (y > 52 ? .08 : 0), x, y); });
    const g = c.getContext('2d'); B(g, 50, 54, 24, 30, '#5a2a1e'); R(g, 52, 56, 20, 28, '#8c1c24'); for (let y = 58; y < 82; y += 5) { R(g, 55, y, 14, 1, '#d4a24a'); R(g, 61, y - 2, 2, 4, '#d4a24a'); } R(g, 52, 6, 20, 4, '#6d4a2b'); R(g, 56, 4, 12, 2, '#8a6238');
    return outline(c);
  };
  /* туг: древко с конским хвостом, знак рода и войска */
  O.tug = () => [0, 1].map(f => { const c = mk(26, 74), g = c.getContext('2d'); R(g, 12, 8, 2, 64, '#6d4a2b'); R(g, 10, 2, 6, 6, '#d4a24a'); R(g, 12, 0, 2, 2, '#f0d27f'); for (let i = 0; i < 9; i++) { const o = Math.round(Math.sin(i * .5 + f * 2) * 2); R(g, 9 + o + (i % 3), 8 + i * 2, 8 - (i >> 1), 2, i % 2 ? '#2a1712' : '#4b2e1e'); } R(g, 8, 9, 10, 2, '#8c1c24'); return outline(c); });
  O.camel = () => [0, 1].map(f => { const c = mk(52, 46), g = c.getContext('2d'), k = '#b8895a', d = shade(k, .75); [12, 16, 32, 36].forEach((x, i) => R(g, x, 28, 3, 15, i % 2 ? d : k)); B(g, 9, 18, 32, 12, k); B(g, 13, 11, 9, 8, k); B(g, 27, 11, 9, 8, k); R(g, 14, 12, 7, 3, '#8c1c24'); R(g, 28, 12, 7, 3, '#d4a24a'); if (f) { B(g, 38, 16, 5, 10, k); B(g, 40, 24, 9, 5, k); } else { B(g, 38, 6, 5, 14, k); B(g, 40, 4, 9, 5, k); R(g, 46, 5, 1, 1, '#111'); } R(g, 6, 18, 3, 8, d); return outline(c); });
  /* городская стена из сырцового кирпича с зубцами */
  O.wall = () => { const c = mk(112, 50), g = c.getContext('2d'); B(g, 0, 12, 112, 38, '#b48a62'); for (let x = 0; x < 112; x += 14) B(g, x + 2, 2, 9, 11, '#c9a27a'); for (let y = 16; y < 48; y += 6) for (let x = (y % 12 ? 0 : 7); x < 112; x += 14) R(g, x, y, 1, 5, '#9c7350'); R(g, 0, 12, 112, 2, '#dbb88f'); return outline(c); };
  /* памятный камень на месте битвы */
  O.stela = () => { const c = plot(44, 66, (x, y) => (y > 6 + Math.abs(x - 22) * .35 && x > 6 && x < 38 && y < 58) || (y >= 58 && y < 64 && x > 2 && x < 42) ? ramp(['#57514b', '#7d7670', '#9d958a', '#b7ae9f'], .9 - x * .02 - (y >= 58 ? .3 : 0), x, y) : null); const g = c.getContext('2d'), k = '#e6dcc4'; for (let i = 0; i < 2; i++) { const y = 20 + i * 18; R(g, 14, y, 16, 1, k); R(g, 14, y, 1, 5, k); R(g, 29, y, 1, 5, k); R(g, 18, y + 3, 8, 1, k); R(g, 21, y + 4, 2, 4, k); } return outline(c); };
  /* холм Козы-Басы: каменная оба и белые лоскуты на древке */
  O.hill = () => { const c = plot(160, 76, (x, y) => { const u = (x - 80) / 76, t = 70 - 56 * Math.pow(Math.max(0, 1 - u * u), .8); return Math.abs(u) < 1 && y > t && y < 72 ? ramp(['#7a7a48', '#959257', '#b0aa66', '#c9bf7a'], .8 - u * .45 - ((x * 7 + y * 5) % 9 < 2 ? .15 : 0), x, y) : null; }); const g = c.getContext('2d'); for (const [x, y, w] of [[70, 12, 20], [74, 8, 12], [77, 5, 6]]) B(g, x, y, w, 5, '#8b8378'); R(g, 86, 0, 1, 14, '#6d4a2b'); R(g, 87, 1, 7, 2, '#f4efe2'); R(g, 87, 4, 5, 2, '#f4efe2'); return outline(c); };
  /* котёл на треноге */
  O.kazan = () => [0, 1].map(f => { const c = mk(34, 38), g = c.getContext('2d'); R(g, 4, 4, 2, 32, '#4b2e1e'); R(g, 28, 4, 2, 32, '#4b2e1e'); R(g, 4, 4, 26, 2, '#4b2e1e'); R(g, 16, 6, 2, 6, '#2a1712'); B(g, 8, 12, 18, 12, '#3a3632'); R(g, 7, 12, 20, 2, '#57514b'); R(g, 11, f ? 9 : 10, 2, 3, 'rgba(240,240,240,.6)'); R(g, 20, f ? 8 : 10, 2, 3, 'rgba(240,240,240,.5)'); for (let x = 9; x < 26; x += 3) R(g, x, 26 + (x + f) % 3, 2, 6 - (x + f) % 3, x % 2 ? '#f59a35' : '#d9542b'); return outline(c); });
  /* текемет: войлочный ковёр с узором «қошқар мүйіз» */
  O.tekemet = () => { const c = mk(76, 44), g = c.getContext('2d'); B(g, 2, 4, 72, 36, '#8c1c24'); R(g, 5, 7, 66, 30, '#b23a3a'); R(g, 5, 7, 66, 2, '#d4a24a'); R(g, 5, 35, 66, 2, '#d4a24a'); for (let x = 12; x < 66; x += 18) { const k = '#f3e7cc'; R(g, x, 16, 2, 12, k); R(g, x - 4, 14, 4, 2, k); R(g, x + 2, 14, 4, 2, k); R(g, x - 5, 16, 2, 3, k); R(g, x + 5, 16, 2, 3, k); R(g, x - 3, 19, 2, 1, k); R(g, x + 3, 19, 2, 1, k); } return c; };
  A.EXTRA.push('mausoleum', 'orda', 'tug', 'camel', 'wall', 'stela', 'hill', 'kazan', 'tekemet');

  /* ---------------- рисунки для архива: в духе среднеазиатской миниатюры ---------------- */
  const T = p => window.G.T(p);
  /* узор «қошқар мүйіз» (рога барана): основа казахского орнамента */
  const horn = (x, y, s, col) => `<path transform="translate(${x} ${y}) scale(${s})" fill="none" stroke="${col}" stroke-width="3.2" stroke-linecap="round" d="M0 14V2M0 2C0-8-14-10-17-2c-2 6 4 9 7 5M0 2C0-8 14-10 17-2c2 6-4 9-7 5M0 14c-6 0-9 4-6 8M0 14c6 0 9 4 6 8"/>`;
  const band = (y, w) => { let s = `<rect x="0" y="${y}" width="${w}" height="34" fill="#8c1c24"/>`; for (let x = 26; x < w; x += 52) s += horn(x, y + 8, .8, '#d4a24a'); return s; };
  const frame = (w, h, body, label) => `<svg class="mapsvg old" viewBox="0 0 ${w} ${h}" role="img" aria-label="${label}"><defs><radialGradient id="pg" cx=".5" cy=".45" r=".7"><stop offset="0" stop-color="#f3e4bf"/><stop offset=".8" stop-color="#e2c993"/><stop offset="1" stop-color="#c9a76a"/></radialGradient></defs><rect width="${w}" height="${h}" fill="url(#pg)"/>${body}${band(0, w)}${band(h - 34, w)}<rect x="4" y="4" width="${w - 8}" height="${h - 8}" fill="none" stroke="#5a2a1e" stroke-width="3"/></svg>`;
  const rider = (x, y, col, flip) => `<g transform="translate(${x} ${y}) scale(${flip ? -1 : 1} 1)"><path d="M-26 0c4-14 16-18 34-16 8 1 12-6 18-10l4 4c-4 4-5 10-10 14l2 20h-5l-3-14-20 0-4 14h-5l2-14c-8 0-12 2-13-2z" fill="#6b3f26"/><rect x="-6" y="-40" width="12" height="22" rx="3" fill="${col}"/><circle cx="0" cy="-46" r="6" fill="#d9a27a"/><path d="M-7-48l7-14 7 14z" fill="#8b969c"/><line x1="8" y1="-60" x2="8" y2="4" stroke="#5a3a22" stroke-width="2"/><path d="M8-60l14 5-14 5z" fill="${col}"/></g>`;

  A.svg = {
    yasawi: () => frame(900, 520, `<rect x="0" y="380" width="900" height="140" fill="#cfa96f"/><circle cx="740" cy="120" r="46" fill="#f6d684"/>
<ellipse cx="560" cy="220" rx="140" ry="150" fill="#2b9fb0"/><path d="M420 220h280" stroke="#1d6f80" stroke-width="6"/>${[470, 515, 560, 605, 650].map(x => `<path d="M${x} ${80 + Math.abs(x - 560) * .55}q${(x - 560) * .25} 70 ${(x - 560) * .15} 140" stroke="#1d6f80" stroke-width="4" fill="none"/>`).join('')}<path d="M560 70v-20" stroke="#d4a24a" stroke-width="4"/><circle cx="560" cy="46" r="6" fill="#d4a24a"/>
<rect x="420" y="210" width="280" height="40" fill="#2b9fb0"/><ellipse cx="260" cy="250" rx="62" ry="56" fill="#2b9fb0"/><rect x="190" y="250" width="140" height="24" fill="#2b9fb0"/>
<rect x="120" y="270" width="660" height="150" fill="#c9a27a"/><rect x="300" y="100" width="300" height="320" fill="#d8b48a"/><rect x="280" y="90" width="44" height="330" fill="#c9a27a"/><rect x="576" y="90" width="44" height="330" fill="#c9a27a"/>
${[130, 190, 250, 310, 370].map(y => `<rect x="280" y="${y}" width="44" height="12" fill="#2b9fb0"/><rect x="576" y="${y}" width="44" height="12" fill="#2b9fb0"/>`).join('')}
<rect x="300" y="100" width="300" height="22" fill="#1d6f80"/><path d="M370 420V230q80-110 160 0v190z" fill="#3a2a22"/><rect x="420" y="330" width="60" height="90" fill="#6d4a2b"/>
${[[316, 150], [584, 150], [316, 220], [584, 220], [316, 290], [584, 290]].map(([x, y]) => `<rect x="${x - 26}" y="${y}" width="22" height="8" fill="#6d4a2b"/>`).join('')}
${horn(450, 150, 1.6, '#a7e3dc')}<path d="M140 420h620" stroke="#9c7350" stroke-width="6"/><text x="450" y="470" text-anchor="middle" class="b">${T(['Туркестан. Мавзолей Ходжи Ахмеда Яссауи', 'Түркістан. Қожа Ахмет Ясауи кесенесі'])}</text>`, T(['Мавзолей Яссауи', 'Ясауи кесенесі'])),

    akkiiz: () => frame(900, 520, `<rect x="0" y="360" width="900" height="160" fill="#b9a262"/><path d="M0 360q200-90 420-30t480-20v50H0z" fill="#8f9a5a"/>
<ellipse cx="450" cy="300" rx="190" ry="34" fill="#fbf7ec" stroke="#c9bfa6" stroke-width="4"/>${horn(450, 296, .9, '#c9bfa6')}
<rect x="430" y="210" width="40" height="66" rx="8" fill="#8c1c24"/><path d="M430 240h40" stroke="#d4a24a" stroke-width="4"/><circle cx="450" cy="196" r="15" fill="#d9a27a"/><path d="M434 190h32l-4-20h-24z" fill="#5a2a1e"/><path d="M462 170l8-16" stroke="#f4efe2" stroke-width="4"/>
${[[270, '#3b4a7a'], [330, '#7a2f3a'], [570, '#2f6f5a'], [630, '#5a3a22']].map(([x, col], i) => `<g><rect x="${x - 16}" y="${300 + (i % 2) * 8}" width="32" height="64" rx="6" fill="${col}"/><circle cx="${x}" cy="${290 + (i % 2) * 8}" r="13" fill="#d9a27a"/><path d="M${x - 14} ${286 + (i % 2) * 8}h28l-4-16h-20z" fill="#6b4a30"/><path d="M${x + (x < 450 ? 14 : -14)} ${318 + (i % 2) * 8}L${x < 450 ? 290 + i * 40 : 610 - (i - 2) * 40} 306" stroke="${col}" stroke-width="9" stroke-linecap="round"/></g>`).join('')}
<text x="450" y="460" text-anchor="middle" class="b">${T(['Хана поднимают на белой кошме — ақ киіз', 'Ханды ақ киізге көтеру'])}</text>`, T(['Ақ киізге көтеру', 'Ақ киізге көтеру'])),

    battle: () => frame(900, 520, `<rect x="0" y="0" width="900" height="520" fill="#e7cf98"/><path d="M0 250q150-70 300-30t300-10 300 20v290H0z" fill="#c4a65e"/><path d="M0 300q220-40 450 0t450 0v220H0z" fill="#b19254"/>
<path d="M560 210l60-70 60 70z" fill="#9b8a6c"/><path d="M620 140l20 24-20-6z" fill="#efe6d0"/>
${[[200, 330, '#8c1c24'], [280, 360, '#3b4a7a'], [150, 390, '#7a2f3a'], [240, 410, '#8c1c24']].map(([x, y, c]) => rider(x, y, c)).join('')}
${[[650, 340, '#4b5a3a'], [720, 380, '#5a4a3a'], [700, 300, '#4b5a3a']].map(([x, y, c]) => rider(x, y, c, true)).join('')}
<text x="450" y="470" text-anchor="middle" class="b">${T(['Аныракай, 1729 год: войско трёх жузов против джунгар', 'Аңырақай, 1729 жыл: үш жүздің әскері жоңғарларға қарсы'])}</text>`, T(['Аныракайская битва', 'Аңырақай шайқасы'])),

    kurultai: () => frame(900, 520, `<rect x="0" y="330" width="900" height="190" fill="#b9a262"/><path d="M0 330q260-150 450-150t450 150z" fill="#9aa060"/>
${[[330, '#8c1c24', ['Ұлы жүз', 'Ұлы жүз']], [450, '#d4a24a', ['Орта жүз', 'Орта жүз']], [570, '#3b4a7a', ['Кіші жүз', 'Кіші жүз']]].map(([x, c, t]) => `<line x1="${x}" y1="140" x2="${x}" y2="330" stroke="#5a3a22" stroke-width="6"/><circle cx="${x}" cy="136" r="9" fill="#d4a24a"/><path d="M${x - 12} 150q12 60 0 90q-12-30 0-90" fill="#2a1712"/><path d="M${x} 160h70l-14 22 14 22h-70z" fill="${c}"/><text x="${x}" y="370" text-anchor="middle" class="b">${T(t)}</text>`).join('')}
<text x="450" y="460" text-anchor="middle" class="b">${T(['Ордабасы, 1726 год: курултай трёх жузов', 'Ордабасы, 1726 жыл: үш жүздің құрылтайы'])}</text>`, T(['Курултай у Ордабасы', 'Ордабасы құрылтайы'])),

    ornament: () => frame(900, 520, `<rect x="60" y="70" width="780" height="380" fill="#8c1c24"/><rect x="76" y="86" width="748" height="348" fill="none" stroke="#d4a24a" stroke-width="6"/>
${[0, 1, 2].map(r => [0, 1, 2, 3, 4].map(c => horn(170 + c * 140, 128 + r * 110, 2.4, r === 1 ? '#f3e7cc' : '#d4a24a')).join('')).join('')}`, T(['Узор «қошқар мүйіз»', '«Қошқар мүйіз» өрнегі'])),

    /* старинная карта Казахского ханства */
    kmap: () => {
      const X = l => (l - 45) * 20, Y = l => (55.5 - l) * 32, P = a => a.map(([x, y]) => X(x) + ',' + Y(y)).join(' ');
      const tx = (l, b, t, c, an) => `<text x="${X(l)}" y="${Y(b)}" class="${c || ''}" text-anchor="${an || 'middle'}">${T(t)}</text>`;
      const city = (l, b, t, an, dy) => `<rect x="${X(l) - 5}" y="${Y(b) - 5}" width="10" height="10" transform="rotate(45 ${X(l)} ${Y(b)})" fill="#8c1c24"/>` + `<text x="${X(l) + (an === 'end' ? -12 : 12)}" y="${Y(b) + (dy || 5)}" class="s" text-anchor="${an || 'start'}">${T(t)}</text>`;
      const star = (l, b, t, an, dy) => `<path d="M${X(l)} ${Y(b) - 9}l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z" fill="#d4a24a" stroke="#5a2a1e"/>` + `<text x="${X(l) + (an === 'end' ? -14 : 14)}" y="${Y(b) + (dy || 5)}" class="q" text-anchor="${an || 'start'}">${T(t)}</text>`;
      const rose = `<g transform="translate(820 110)"><circle r="34" fill="none" stroke="#5a2a1e" stroke-width="2"/><path d="M0-44L7 0 0 44-7 0z" fill="#8c1c24"/><path d="M-44 0L0 7 44 0 0-7z" fill="#5a2a1e"/><text y="-50" text-anchor="middle" class="n">${T(['С', 'С'])}</text></g>`;
      const body = `<ellipse cx="${X(56)}" cy="${Y(48)}" rx="150" ry="95" fill="#3b4a7a" opacity=".16"/><ellipse cx="${X(71)}" cy="${Y(48.8)}" rx="200" ry="90" fill="#d4a24a" opacity=".22"/><ellipse cx="${X(75.5)}" cy="${Y(44)}" rx="120" ry="60" fill="#8c1c24" opacity=".16"/>
<polygon points="${P([[47, 45], [50, 46.8], [53, 46.6], [53, 45], [50.5, 44.5], [52, 42.5], [54, 41.5], [53.5, 39], [54, 37], [51, 36.7], [49, 38], [49.5, 40.5], [47.6, 43]])}" class="w"/><polygon points="${P([[58.3, 44], [58.6, 46], [60.5, 46.7], [61.7, 46], [60.6, 44.2]])}" class="w"/><polygon points="${P([[73.6, 45.2], [74.5, 46.6], [77, 46.9], [79.2, 46.6], [77, 46.2], [75, 45.9], [74.2, 44.9]])}" class="w"/>
<polyline points="${P([[71, 41.2], [69.5, 41.6], [68.3, 43.3], [67, 44.4], [65.5, 44.8], [61.6, 46]])}" class="r"/><polyline points="${P([[81, 43.8], [78, 43.9], [75.4, 45]])}" class="r"/><polyline points="${P([[75.5, 42.6], [73.5, 43.4], [71.5, 44.6], [69.5, 45]])}" class="r"/>
${tx(50.4, 43.6, ['Каспий', 'Каспий'], 'wt')}${tx(59.7, 47.3, ['Арал', 'Арал'], 'wt')}${tx(76.6, 47.6, ['Балхаш', 'Балқаш'], 'wt')}${tx(65.3, 45.6, ['Сырдарья', 'Сырдария'], 'wt', 'start')}${tx(72.6, 45.4, ['Шу', 'Шу'], 'wt')}
${tx(56, 49.6, ['Кіші жүз', 'Кіші жүз'], 'b')}${tx(71, 50.4, ['Орта жүз', 'Орта жүз'], 'b')}${tx(81, 44.2, ['Ұлы жүз', 'Ұлы жүз'], 'b')}
${city(68.27, 43.3, ['Туркестан', 'Түркістан'], 'end', 16)}${city(67.0, 44.2, ['Сыгнак', 'Сығанақ'], 'end', -4)}${city(68.45, 44.15, ['Созак', 'Созақ'])}${city(71.37, 42.9, ['Тараз', 'Тараз'], 'start', 18)}${city(67.0, 48.65, ['Улытау', 'Ұлытау'])}
${star(73.9, 43.4, ['Козы-Басы, 1465', 'Қозыбасы, 1465'], 'start', 20)}${star(69.5, 42.4, ['Ордабасы, 1726', 'Ордабасы, 1726'], 'end', 20)}${star(75.4, 44.4, ['Аныракай, 1729', 'Аңырақай, 1729'], 'end', -8)}
${rose}<g transform="translate(30 50)"><rect width="440" height="48" fill="#f3e4bf" stroke="#5a2a1e" stroke-width="2"/>${horn(22, 14, .7, '#8c1c24')}${horn(418, 14, .7, '#8c1c24')}<text x="220" y="31" text-anchor="middle" class="b">${T(['Казахское ханство, XV–XVIII века', 'Қазақ хандығы, XV–XVIII ғасырлар'])}</text></g><text x="880" y="474" class="n" text-anchor="end">${T(['Границы жузов условны, место Козы-Басы спорно', 'Жүздердің шекаралары шартты, Қозыбасының орны даулы'])}</text>`;
      return frame(900, 520, body, T(['Карта Казахского ханства', 'Қазақ хандығының картасы']));
    }
  };
})();
