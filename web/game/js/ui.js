/* Интерфейс: меню, диалоги, находки, архив, подсказки, переход во времени. */
(function () {
  const D = window.DATA, A = window.ART, G = window.G, { T, U } = G;
  const $ = s => document.querySelector(s);
  const h = (tag, a, ...kids) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(a || {})) { if (v == null || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'html') e.innerHTML = v; else e.setAttribute(k, v === true ? '' : v); }
    kids.flat(9).forEach(c => { if (c != null && c !== false) e.append(c); });
    return e;
  };
  const btn = (txt, fn, cls, a) => h('button', Object.assign({ type: 'button', class: 'btn ' + (cls || ''), onclick: () => { SND.click(); fn(); } }, a), txt);

  /* ---------- звук ---------- */
  let ac = null;
  const tone = (f, d, type, v, to, at) => {
    if (!G.pref.sound) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume();
      const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + (at || 0);
      o.type = type || 'triangle'; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d);
      g.gain.setValueAtTime(v || .06, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d);
    } catch (e) { /* без звука */ }
  };
  const SND = window.SND = {
    click: () => tone(420, .06, 'square', .02), talk: () => tone(200 + Math.random() * 60, .04, 'triangle', .03),
    find: () => [523, 659, 784].forEach((f, i) => tone(f, .25, 'triangle', .06, 0, i * .09)), good: () => [587, 880].forEach((f, i) => tone(f, .25, 'triangle', .07, 0, i * .1)),
    bad: () => tone(220, .35, 'sawtooth', .035, 130), gold: () => [784, 988, 1175, 1568].forEach((f, i) => tone(f, .3, 'triangle', .05, 0, i * .07)), full: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, .45, 'triangle', .07, 0, i * .14)),
    horse: () => [140, 110, 140, 110].forEach((f, i) => tone(f, .07, 'square', .04, 0, i * .09)), combo: k => [0, 1, 2].forEach(i => tone(520 * Math.pow(1.122, Math.min(k, 10)) * [1, 1.26, 1.5][i], .22, 'triangle', .06, 0, i * .07)), portal: () => { tone(90, 2.2, 'sawtooth', .04, 900); tone(180, 2.2, 'sine', .07, 1400); }
  };

  /* ---------- картинки ---------- */
  function mapSVG() {
    const X = l => (l - 45) * 20, Y = l => (52 - l) * 32, P = a => a.map(([x, y]) => X(x) + ',' + Y(y)).join(' ');
    const tx = (l, b, k, c, an) => `<text x="${X(l)}" y="${Y(b)}" class="${c || ''}" text-anchor="${an || 'middle'}">${U(k)}</text>`;
    const dot = (l, b, k, an, dy) => `<circle cx="${X(l)}" cy="${Y(b)}" r="5"/>` + `<text x="${X(l) + (an === 'end' ? -10 : 10)}" y="${Y(b) + (dy || 5)}" class="s" text-anchor="${an || 'start'}">${U(k)}</text>`;
    return `<svg class="mapsvg" viewBox="0 0 900 520" role="img" aria-label="${T(D.PHOTOS.map.title)}"><rect width="900" height="520" fill="#e2cf9f"/>
<ellipse cx="${X(62)}" cy="${Y(43.4)}" rx="112" ry="66" fill="#a63d2f" opacity=".24"/><ellipse cx="${X(73.5)}" cy="${Y(43)}" rx="135" ry="62" fill="#c98a1e" opacity=".32"/>
<polygon points="${P([[47, 45], [50, 46.8], [53, 46.6], [53, 45], [50.5, 44.5], [52, 42.5], [54, 41.5], [53.5, 39], [54, 37], [51, 36.7], [49, 38], [49.5, 40.5], [47.6, 43]])}" class="w"/><polygon points="${P([[58.3, 44], [58.6, 46], [60.5, 46.7], [61.7, 46], [60.6, 44.2]])}" class="w"/><polygon points="${P([[73.6, 45.2], [74.5, 46.6], [77, 46.9], [79.2, 46.6], [77, 46.2], [75, 45.9], [74.2, 44.9]])}" class="w"/>
<polyline points="${P([[77, 41.4], [72, 40.9], [69, 40.6], [67.6, 43], [65.5, 44.8], [61.6, 46]])}" class="r"/><polyline points="${P([[71, 37], [66.5, 37.4], [62.8, 39.6], [60, 42], [59.2, 44]])}" class="r"/><polyline points="${P([[81, 43.8], [78, 43.9], [75.4, 45]])}" class="r"/>
${tx(50.6, 43.4, 'm_casp', 'wt')}${tx(59.7, 47.2, 'm_aral', 'wt')}${tx(76.5, 47.5, 'm_balk', 'wt')}${tx(64, 46, 'm_syr', 'wt', 'start')}${tx(61.3, 39.1, 'm_amu', 'wt', 'end')}
${tx(62.2, 43.4, 'm_mass', 'b')}${tx(72.2, 42.2, 'm_tig', 'b')}
${dot(77.45, 43.35, 'm_iss', 'start', 16)}${dot(78.3, 44, 'm_bes', 'start', -4)}${dot(75.5, 43.8, 'm_tam', 'end', -4)}${dot(84.3, 47.2, 'm_shi', 'end')}${dot(86.4, 49.4, 'm_ber', 'end')}
<text x="880" y="504" class="n" text-anchor="end">${U('m_note')}</text></svg>`;
  }
  /* картинка с подписью; по нажатию открывается крупно */
  function pic(id, cap, mini) {
    const p = D.PHOTOS[id], body = p.map ? h('div', { class: 'mapwrap', html: mapSVG() }) : h('img', { src: p.file, alt: T(p.title), loading: 'lazy' });
    return h('figure', { class: 'pic' + (mini ? ' mini' : '') }, h('button', { type: 'button', class: 'picb', 'aria-label': T(p.title), onclick: () => zoom(id) }, body), cap === false ? null : h('figcaption', {}, cap || T(p.title), mini ? null : h('small', {}, p.artist + ', ' + p.lic)));
  }
  function zoom(id) {
    const p = D.PHOTOS[id], box = h('div', { class: 'zoom', role: 'dialog', 'aria-label': T(p.title), onclick: () => box.remove() }, p.map ? h('div', { class: 'mapwrap', html: mapSVG() }) : h('img', { src: p.file, alt: '' }), h('p', {}, T(p.title), h('small', {}, p.artist + ', ' + p.lic)));
    $('#ui').append(box);
  }
  /* 2D-портрет: тот же персонаж, крупно */
  function bust(id) {
    const c = A.mk(24, 27), g = c.getContext('2d'), L = id === 'hero' ? window.GOLD.look(A.HERO, 10) : D.NPCS[id].look; c.className = 'bust'; c.setAttribute('role', 'img'); c.setAttribute('aria-label', id === 'hero' ? 'TARIKH' : T(D.NPCS[id].name));
    g.drawImage(A.charFrame(Object.assign({}, L, { item: null }), 'down', 0), 0, 0); return c;
  }
  const srcLine = list => list && list.length ? h('p', { class: 'src' }, U('src') + ': ', list.map((k, i) => { const s = D.SOURCES[k]; return [i ? '; ' : '', s.u ? h('a', { href: s.u, target: '_blank', rel: 'noopener' }, T(s.t)) : T(s.t)]; })) : null;

  /* ---------- окна ---------- */
  let closer = null;
  function open(node, onclose) {
    $('#modal').replaceChildren(node); $('#modal').hidden = false; document.body.classList.add('busy'); window.W.lock(true);
    closer = onclose || close; const f = node.querySelector('[autofocus],button'); if (f) f.focus({ preventScroll: true });
  }
  function close() { $('#modal').replaceChildren(); $('#modal').hidden = true; document.body.classList.remove('busy'); closer = null; if ($('#menu').hidden) { window.W.lock(false); window.W.refresh(); hud(); } }
  window.addEventListener('keydown', e => {
    const z = $('.zoom');
    if (e.key === 'Escape') { if (z) z.remove(); else if (closer) closer(); else if ($('#menu').hidden && !window.W.input.locked) settings(); return; }
    if (e.target.closest && e.target.closest('input')) return;
    if (/^Digit[1-9]$/.test(e.code) && !$('#modal').hidden) { const b = $('#modal').querySelectorAll('[data-num]')[+e.code.slice(5) - 1]; if (b) b.click(); }
  });

  /* ---------- уведомления ---------- */
  let toastT = 0;
  function toast(p, ms) { const t = $('#toast'); t.replaceChildren(Array.isArray(p) && typeof p[0] === 'string' ? T(p) : p); t.hidden = false; t.classList.remove('in'); void t.offsetWidth; t.classList.add('in'); clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, ms || 4200); }
  function learned(res, title) {
    if (!res) return;
    SND.find(); toast(h('span', {}, h('b', {}, U('added') + ': '), title), 2600);
    if (G.s.stage === 'era' && G.expeditionDone()) setTimeout(() => toast(D.UI.ready, 6500), 2800);
  }

  /* ---------- диалог ---------- */
  /* Точка подключения 3D: если задан window.TARIKH3D.mount(box, npcId), он рисует в box и может вернуть { talk(bool), destroy() }. */
  function portrait(box, id) {
    const ext = window.TARIKH3D;
    if (ext && ext.mount) { try { const r = ext.mount(box, id); if (r !== false) return Object.assign({ talk() {}, destroy() {} }, r); } catch (e) { console.warn('TARIKH3D', e); box.replaceChildren(); } }
    const b = bust(id); box.append(b); return { talk: v => b.classList.toggle('talk', v), destroy() {} };
  }
  function dialog(id) {
    const n = D.NPCS[id], s = G.s; s.met[id] = 1; G.save();
    let list = n.topics.slice(); if (n.debrief && G.after('back')) list = [n.debrief].concat(list);
    const stage = h('div', { class: 'stage ' + (n.lab ? 'st-lab' : 'st-era') }), text = h('p', { class: 'say', 'aria-live': 'polite' }), extra = h('div', { class: 'extra' }), qs = h('div', { class: 'topics' });
    const face = portrait(stage, id); let timer = 0;
    const finish = () => { clearInterval(timer); face.talk(false); text.textContent = text.dataset.full; };
    const speak = str => { clearInterval(timer); text.dataset.full = str; text.textContent = ''; let i = 0; face.talk(true); timer = setInterval(() => { i += 2; text.textContent = str.slice(0, i); if (i % 8 === 0) SND.talk(); if (i >= str.length) finish(); }, 22); };
    const leave = () => { clearInterval(timer); face.destroy(); close(); };
    const draw = () => qs.replaceChildren(...list.map((t, i) => h('button', { type: 'button', class: 'topic' + (s.seen[id + '.' + t.id] ? ' seen' : '') + (t.key ? ' key' : ''), 'data-num': true, onclick: () => ask(t) }, h('i', {}, t.key ? '★' : String(i + 1)), T(t.q))), btn(U('bye'), leave, 'ghost'));
    const ask = t => {
      SND.click(); speak(T(t.a)); extra.replaceChildren(...[t.photo ? pic(t.photo) : null, srcLine(t.src)].filter(Boolean)); right.scrollTop = 0;
      const res = G.learn(id + '.' + t.id); if (id === 'professor' && t.id === 'debrief') G.stage('exam');
      learned(res, T(t.q)); draw(); hud();
    };
    const right = h('div', { class: 'talkbox' }, h('header', {}, h('h2', {}, T(n.name)), h('p', {}, T(n.role)), n.lab ? null : h('small', {}, U('composite'))), text, extra, qs);
    text.addEventListener('click', finish);
    open(h('section', { class: 'dialog', role: 'dialog', 'aria-label': T(n.name) }, stage, right), leave); draw();
    speak(T(id === 'professor' ? (s.stage === 'done' ? n.greet3 : G.after('back') ? n.greet2 : n.greet) : n.greet));
  }

  /* ---------- находка ---------- */
  function find(id) {
    const f = D.FINDS[id], res = G.learn(id); if (res) SND.find();
    open(h('section', { class: 'card', role: 'dialog', 'aria-label': T(f.title) }, pic(f.photo), h('div', {}, h('h2', {}, T(f.title)), h('p', {}, T(f.text)), srcLine(f.src), btn(U('close'), close, 'main', { autofocus: true }))));
    learned(res, T(f.title));
  }

  /* ---------- архив ---------- */
  let tab = 'quests';
  function archive(to) {
    if (typeof to === 'string') tab = to; const s = G.s, body = h('div', { class: 'abody' });
    const item = (on, id, f) => h('article', { class: 'item' + (on ? '' : ' off') }, on ? pic(f.photo, false) : h('div', { class: 'q' }, '?'), h('div', {}, h('h3', {}, on ? T(f.title) : U('unk')), on ? h('p', {}, T(f.text)) : null, on ? srcLine(f.src) : null));
    const V = {
      quests: () => h('ul', { class: 'quests' }, G.quests().map(q => h('li', { class: q.done ? 'ok' : '' }, h('span', {}, q.t), q.n ? h('b', {}, q.n) : null))),
      npcs: () => Object.entries(D.NPCS).map(([id, n]) => { const on = s.met[id], known = n.topics.concat(n.debrief || []).filter(t => s.seen[id + '.' + t.id]); return h('article', { class: 'item' + (on ? '' : ' off') }, on ? bust(id) : h('div', { class: 'q' }, '?'), h('div', {}, h('h3', {}, on ? T(n.name) : U('unknpc')), on ? h('p', { class: 'src' }, T(n.role)) : null, known.map(t => h('details', {}, h('summary', {}, T(t.q)), h('p', {}, T(t.a)), t.photo ? pic(t.photo, null, true) : null, srcLine(t.src))))); }),
      chrono: () => h('ol', { class: 'chrono' }, G.chrono().map(c => h('li', { class: c.on ? '' : 'off' }, h('b', {}, T(c.d)), h('span', {}, c.on ? T(c.t) : U('notyet'))))),
      src: () => sourcesView()
    };
    for (const k of ['place']) V[k] = () => Object.entries(D.FINDS).filter(([, f]) => f.kind === k).map(([id, f]) => item(s.finds[id], id, f));
    const tabs = h('nav', { class: 'tabs', role: 'tablist' });
    const draw = () => { tabs.replaceChildren(...Object.entries(D.UI.tabs).map(([k, v]) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(k === tab), onclick: () => { tab = k; SND.click(); draw(); } }, T(v)))); body.replaceChildren(...[V[tab]()].flat(9).filter(Boolean)); body.scrollTop = 0; };
    const after = archiveBack || close; archiveBack = null;
    open(h('section', { class: 'archive', role: 'dialog', 'aria-label': U('archive') }, h('header', {}, h('h2', {}, U('archive')), btn(U('close'), () => after(), 'ghost')), tabs, body), after); draw();
  }
  let archiveBack = null;
  function sourcesView() {
    return [h('ul', { class: 'srcs' }, Object.values(D.SOURCES).map(s => h('li', {}, s.u ? h('a', { href: s.u, target: '_blank', rel: 'noopener' }, T(s.t)) : T(s.t)))), h('h3', {}, U('photocred')),
      h('ul', { class: 'srcs' }, Object.values(D.PHOTOS).filter(p => p.page).map(p => h('li', {}, h('a', { href: p.page, target: '_blank', rel: 'noopener' }, T(p.title)), ' — ' + p.artist + ', ' + p.lic + ', Wikimedia Commons')))];
  }

  /* ---------- настройки, главы, источники ---------- */
  function sheet(title, kids, after) { const done = after || close; open(h('section', { class: 'sheet', role: 'dialog', 'aria-label': title }, h('header', {}, h('h2', {}, title), btn(U('close'), done, 'ghost')), h('div', { class: 'abody' }, kids)), done); }
  function settings() {
    const inMenu = !$('#menu').hidden, p = G.pref, re = () => { G.savePref(); document.documentElement.lang = ['ru', 'kk'][p.lang]; if (inMenu) menu(); hud(); settings(); };
    const seg = (cur, opts, set) => h('div', { class: 'seg' }, opts.map(([v, l]) => h('button', { type: 'button', 'aria-pressed': String(cur === v), onclick: () => { set(v); re(); } }, l)));
    const rb = btn(U('reset'), () => { if (!rb.dataset.sure) { rb.dataset.sure = 1; rb.textContent = U(window.NET.room ? 'againq' : 'resetq'); return; } window.W.stop(); (window.NET.room ? G.start() : Promise.resolve(G.wipe())).then(() => { close(); menu(); }); }, 'danger');
    sheet(U('settings'), [
      h('div', { class: 'row' }, h('span', {}, U('lang')), seg(p.lang, [[0, 'Русский'], [1, 'Қазақша']], v => { p.lang = v; })),
      h('div', { class: 'row' }, h('span', {}, U('sound')), seg(p.sound, [[true, U('on')], [false, U('off')]], v => { p.sound = v; })),
      h('h3', {}, U('controls')), h('p', {}, U('ctext')),
      h('div', { class: 'acts' }, inMenu ? null : btn(U('tomenu'), () => { G.save(); close(); menu(); }), G.s ? rb : null)
    ]);
  }
  function chapters() {
    const passed = G.s && G.s.stage === 'done';
    sheet(U('chapters'), h('ol', { class: 'chapters' }, D.CHAPTERS.map(([t, d], i) => h('li', { class: i === 0 || (i === 1 && passed) ? 'on' : '' }, h('b', {}, String(i + 1)), h('div', {}, h('h3', {}, T(t)), h('small', {}, T(d))), i === 0 ? btn(passed ? U('done') : U('play'), () => { close(); named(() => play(!G.s)); }, 'main') : h('em', {}, i === 1 && passed ? U('soon') : U('locked'))))));
  }
  async function play(fresh) {
    /* в комнате чужую игру без подтверждения не стираем: если ход игры не загрузился, загружаем */
    if (!fresh && !G.s) await G.login();
    if (fresh ? !(await G.start()) : !G.s) return toast(D.UI.offline);
    const s = G.s; $('#menu').hidden = true; document.body.classList.remove('inmenu');
    window.W.go(s.loc, s.pos, () => { window.W.lock(false); hud(); });
  }
  /* играть можно только под именем; если у имени уже есть прогресс, вернёмся в меню с кнопкой «Продолжить» */
  const named = fn => window.NET.name ? fn() : window.DUO.askName(() => { menu(); if (!G.s) fn(); });
  function menu() {
    window.W.stop(); window.W.lock(true); const m = $('#menu'), room = window.NET.room; m.hidden = false; document.body.classList.add('inmenu');
    const ng = btn(U('newgame'), () => { if ((G.s || room) && !ng.dataset.sure) { ng.dataset.sure = 1; ng.textContent = U(window.NET.room ? 'againq' : 'overwrite'); return; } named(() => play(true)); }, G.s ? '' : 'main');
    m.replaceChildren(h('div', { class: 'title' }, h('h1', {}, 'TARIKH', h('span', {}, 'TIME TRAVEL')), h('p', {}, U('tagline')),
      h('nav', {}, G.s || room ? btn(U('cont') + (window.NET.room ? ' (' + U('room') + ' ' + window.NET.room + ')' : ''), () => play(false), 'main') : null, ng, btn(U('duo'), () => named(window.DUO.open)), btn(U('chapters'), chapters), btn(U('settings'), settings), btn(U('sources'), () => sheet(U('sources'), sourcesView()))),
      window.NET.name ? btn(U('player') + ': ' + window.NET.name, () => window.DUO.askName(menu), 'who') : null,
      h('div', { class: 'seg lang' }, ['Русский', 'Қазақша'].map((l, i) => h('button', { type: 'button', 'aria-pressed': String(G.pref.lang === i), onclick: () => { G.pref.lang = i; G.savePref(); document.documentElement.lang = ['ru', 'kk'][i]; menu(); } }, l)))),
      h('div', { class: 'cast', 'aria-hidden': 'true' }, ['elder', 'commander', 'hero', 'keeper', 'warrior'].map(bust)));
  }

  /* ---------- экран игры ---------- */
  function hud() {
    if (!G.s) return;
    $('#quest').replaceChildren(...G.current().map(q => h('li', { class: q.done ? 'ok' : '' }, h('span', {}, q.t), q.n ? h('b', {}, q.n) : null)), G.s.stage === 'era' ? window.GOLD.bar() : '');
    $('#b-arch').textContent = U('archive'); window.DUO.poll(); $('#b-set').textContent = U('settings');
  }
  const VERB = { npc: 'talk', bark: 'talk', portal: 'enter', pult: 'pult', door: 'door', place: 'look' };
  let last = null;
  function prompt(p, x, y) {
    const e = $('#prompt'); $('#act').classList.toggle('on', !!p);
    if (!p) { if (last) { e.hidden = true; last = null; } return; }
    if (last !== p) { last = p; e.hidden = false; e.replaceChildren(h('b', {}, 'E'), h('span', {}, U(VERB[p.act === 'find' ? D.FINDS[p.find].kind : p.act]), p.id ? h('small', {}, T(D.NPCS[p.id].name)) : null)); }
    const w = e.offsetWidth / 2 + 6; e.style.transform = `translate(${Math.round(Math.max(w, Math.min(innerWidth - w, x)))}px,${Math.round(Math.max(60, y))}px) translate(-50%,-100%)`;
  }
  let mm = null, mmMap = '';
  function minimap(sc) {
    const c = $('#mini'), M = sc.M; if (!M.river) { c.hidden = true; return; } c.hidden = false;
    const k = 160 / M.w, g = c.getContext('2d'); if (mmMap !== sc.mapId) { mm = A.mk(160, Math.round(M.h * k)); mm.getContext('2d').drawImage(M.ground, 0, 0, mm.width, mm.height); mmMap = sc.mapId; c.width = mm.width; c.height = mm.height; }
    g.drawImage(mm, 0, 0); const dot = (x, y, col, r) => { g.fillStyle = '#1d1410'; g.fillRect(x * k - r - 1, y * k - r - 1, r * 2 + 2, r * 2 + 2); g.fillStyle = col; g.fillRect(x * k - r, y * k - r, r * 2, r * 2); };
    for (const p of sc.spots) { if (p.act === 'portal') dot(p.x, p.y, sc.portalOn() ? '#62e6d2' : '#8b9aa0', 2); else if (p.find && !G.s.finds[p.find]) dot(p.x, p.y, '#f0b94a', 1); else if (p.id) dot(p.x, p.y, p.npc.mark.visible ? '#e2543f' : '#efe3c8', 1.5); }
    for (const a of Object.values(sc.mates)) dot(a.sp.x, a.sp.y, '#8ff0e0', 2);
    dot(sc.hero.sp.x, sc.hero.sp.y, '#ffffff', 2);
  }
  function entered(map) {
    const r = $('#ride'); r.hidden = map !== 'steppe'; r.classList.remove('on'); r.textContent = U('horse');
    if (map === 'steppe' && !G.pref.rode) setTimeout(() => { if ($('#modal').hidden) toast(D.UI.horsehint, 6000); }, 4500);
    hud(); const e = $('#place'); e.textContent = T(D.UI[map]); e.classList.remove('in'); void e.offsetWidth; e.classList.add('in'); }

  /* ---------- переход во времени ---------- */
  function tunnel(past, done) {
    const box = $('#tunnel'), c = box.querySelector('canvas'), g = c.getContext('2d'), yr = box.querySelector('b'); box.hidden = false; box.querySelector('p').textContent = U(past ? 'tunnel1' : 'tunnel2');
    c.width = 240; c.height = Math.max(120, Math.round(240 * innerHeight / innerWidth)); if (c.height > 480) c.height = 480;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, epoch = T(D.CHAPTERS[0][1]), A0 = past ? 2126 : -300, A1 = past ? -800 : 2126, dur = calm ? 1200 : 3000, t0 = performance.now(), cols = ['#0d3b45', '#1c7c80', '#3fb8a9', '#8ff5e4', '#f0b94a', '#a63d2f'];
    const iv = setInterval(() => {
      const t = Math.min(1, (performance.now() - t0) / dur), e = t * t * (3 - 2 * t), y = Math.round(A0 + (A1 - A0) * e);
      /* в конце пути вместо одного года показываем века всей главы */
      yr.textContent = t >= (past ? .85 : 2) || (!past && t < .15) ? epoch : y < 0 ? (G.pref.lang ? U('bc') + ' ' + -y : -y + ' ' + U('bc')) : y + ' ' + U('ce');
      if (!calm || t < .05) { g.fillStyle = '#0a1c22'; g.fillRect(0, 0, c.width, c.height); for (let i = 22; i >= 0; i--) { const z = ((i / 22 + (past ? -1 : 1) * (1 - t) * 3 + 9) % 1), r = Math.pow(z, 2.2) * c.width * .85; g.strokeStyle = cols[i % cols.length]; g.globalAlpha = .25 + z * .75; g.lineWidth = 1 + z * 7; g.setLineDash([8 + z * 30, 4 + z * 12]); g.lineDashOffset = t * 260 * (i % 2 ? 1 : -1); g.beginPath(); g.arc(c.width / 2, c.height / 2, r, 0, 7); g.stroke(); } g.globalAlpha = 1; }
      if (t >= 1) { clearInterval(iv); done(); setTimeout(() => { box.classList.add('out'); setTimeout(() => { box.hidden = true; box.classList.remove('out'); }, 500); }, 350); }
    }, 33);
  }

  /* закрыть всё, что открыто поверх игры */
  function clear() { const z = $('.zoom'); if (z) z.remove(); archiveBack = null; if (!$('#modal').hidden) close(); }

  window.UI = { clear, h, btn, pic, bust, open, close, toast, dialog, find, archive: to => { archive(to); }, archiveThen(to, back) { archiveBack = back; archive(to); }, settings, menu, prompt, minimap, entered, hud, tunnel, $, srcLine, sheet, play };

  /* ---------- запуск ---------- */
  function joystick() {
    const touch = () => document.body.classList.add('touch');
    if (matchMedia('(pointer:coarse)').matches) touch(); window.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') touch(); });
    const j = $('#joy'), k = j.firstElementChild; let id = null;
    const mv = e => { const r = j.getBoundingClientRect(), R = r.width / 2; let x = (e.clientX - r.left - R) / R, y = (e.clientY - r.top - R) / R; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } window.W.input.jx = l < .18 ? 0 : x; window.W.input.jy = l < .18 ? 0 : y; k.style.transform = `translate(${x * R * .6}px,${y * R * .6}px)`; };
    const end = e => { if (e.pointerId !== id) return; id = null; window.W.input.jx = window.W.input.jy = 0; k.style.transform = ''; };
    j.addEventListener('pointerdown', e => { id = e.pointerId; j.setPointerCapture(id); mv(e); e.preventDefault(); }); j.addEventListener('pointermove', e => { if (e.pointerId === id) mv(e); }); j.addEventListener('pointerup', end); j.addEventListener('pointercancel', end);
    $('#ride').addEventListener('click', () => { window.W.ride(); $('#ride').blur(); });
    $('#act').addEventListener('pointerdown', e => { e.preventDefault(); window.W.interact(); });
  }
  window.addEventListener('load', () => {
    /* браузер достал из кеша старую страницу без новых частей: обновляем её один раз */
    if (!window.GOLD || !$('#ride')) { try { if (sessionStorage.getItem('fresh')) return; sessionStorage.setItem('fresh', '1'); } catch (e) { return; } location.reload(); return; }
    try { sessionStorage.removeItem('fresh'); } catch (e) { /* нет доступа */ }
    document.documentElement.lang = ['ru', 'kk'][G.pref.lang];
    window.W.boot(); joystick(); $('#b-arch').onclick = () => { if (!window.W.input.locked) archive(); }; $('#b-set').onclick = () => { if (!window.W.input.locked) settings(); };
    $('#quest').onclick = () => { if (!window.W.input.locked) archive('quests'); }; menu();
    if (window.NET.name) G.login().then(() => { if (!$('#menu').hidden && $('#modal').hidden) menu(); });
  });
})();
