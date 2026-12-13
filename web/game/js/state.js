/* Прогресс игрока: что узнал, что нашёл, какая сейчас задача. Хранится на сервере, копия лежит в браузере. */
(function () {
  const D = window.DATA, NET = window.NET, PREF = 'tarikh-pref-1';
  const load = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* приватный режим: играем без сохранения */ } };

  /* у каждого имени своё сохранение, у каждой главы и комнаты тоже; глава 1 хранится под прежним ключом */
  const key = () => 'tarikh-save-2:' + (NET.EPOCH === 'saka' ? '' : NET.EPOCH + ':') + NET.name + (NET.room ? ':' + NET.room : '');

  const fresh = () => ({ stage: 'lab', loc: 'lab', pos: null, seen: {}, met: {}, finds: {}, result: null });
  const pref = Object.assign({ lang: 0, sound: true }, load(PREF));
  let s = load(key());

  /* ---------- сервер ---------- */
  let queue = Promise.resolve(), sent = '', turn = 0;
  const later = f => { queue = queue.then(f, f); return queue; }; // запросы идут строго по очереди
  const items = () => [['seen', s.seen], ['met', s.met], ['find', s.finds]].flatMap(([kind, o]) => Object.keys(o).map(item => ({ kind, item })));
  /* отправляем, только если появилось новое; при обрыве связи повторим при следующем сохранении */
  function sync() {
    if (!NET.name || !s) return;
    /* в комнате проверку знаний каждый сдаёт сам, поэтому «закончил» в общий ход не пишем */
    const body = { player: NET.name, room: NET.room, round: s.round, stage: NET.room && s.stage === 'done' ? 'exam' : s.stage, findings: items() }, mark = key() + '/' + s.round + body.stage + body.findings.length;
    if (mark === sent) return;
    sent = mark; later(() => NET.post('progress', body).catch(() => { if (sent === mark) sent = ''; }));
  }
  /* добавляем к местному сохранению то, что знает сервер */
  async function login() {
    s = load(key()); sent = ''; const my = ++turn;
    if (NET.room) {
      let r; try { r = await NET.get('rooms?code=' + NET.room); } catch (e) { if (my === turn && e.status === 404) { NET.room = ''; return login(); } return; }
      if (my !== turn) return;
      const out = G.fromRoom(r); if (out.moved || !s.pos) { s.loc = s.stage === 'era' ? 'steppe' : 'lab'; s.pos = null; }
      return;
    }
    let r; try { r = await NET.get('progress?epoch=' + NET.EPOCH + '&player=' + encodeURIComponent(NET.name)); } catch (e) { return; }
    if (my !== turn || (r.stage === 'lab' && !r.findings.length)) return;
    const local = !!s; s = s || fresh();
    for (const f of r.findings) s[{ seen: 'seen', met: 'met', find: 'finds' }[f.kind]][f.item] = 1;
    if (ORDER.indexOf(r.stage) > ORDER.indexOf(s.stage)) { s.stage = r.stage; s.pos = null; }
    if (!local || !s.pos) s.loc = s.stage === 'era' ? 'steppe' : 'lab';
    G.save();
  }

  const TOPICS = {};
  for (const [n, c] of Object.entries(D.NPCS)) {
    for (const t of c.topics) TOPICS[n + '.' + t.id] = Object.assign({ npc: n }, t);
    if (c.debrief) TOPICS[n + '.debrief'] = Object.assign({ npc: n }, c.debrief);
  }
  const era = Object.keys(TOPICS).filter(k => !D.NPCS[TOPICS[k].npc].lab);
  const kind = k => Object.keys(D.FINDS).filter(f => D.FINDS[f].kind === k);
  const ORDER = ['lab', 'era', 'back', 'exam', 'done'];

  const G = {
    TOPICS, pref, PASS: 60,
    get s() { return s; },
    login,
    /* новая игра; в комнате она начинается заново для всех. false, если нет связи */
    async start() {
      if (!NET.room) { G.wipe(); s = fresh(); G.save(); return true; }
      try { const r = await NET.post('progress/reset', { room: NET.room }); if (r.code === NET.room) { s = null; G.fromRoom(r); } return true; } catch (e) { return false; }
    },
    wipe() { s = null; sent = ''; turn++; try { localStorage.removeItem(key()); } catch (e) { /* нет доступа */ } const player = NET.name, room = NET.room; later(() => NET.post('progress/reset', { player, room }).catch(() => {})); },
    save() { if (s) { store(key(), s); sync(); } },
    savePref() { store(PREF, pref); },
    T: p => Array.isArray(p) ? p[pref.lang] : p,
    U: k => D.UI[k][pref.lang],
    after: st => ORDER.indexOf(s.stage) >= ORDER.indexOf(st),
    stage(st) { if (!G.after(st)) { s.stage = st; G.save(); } },
    knows: id => !!(s.seen[id] || s.finds[id]),
    /* [найдено, всего] */
    count(k) {
      const list = k === 'keys' ? era.filter(x => TOPICS[x].key) : k === 'all' ? era.concat(Object.keys(D.FINDS)) : kind(k);
      return [list.filter(G.knows).length, list.length];
    },
    expeditionDone: () => ['keys', 'place'].every(k => { const [a, b] = G.count(k); return a === b; }),
    /* узнал тему или нашёл предмет: true, если это новое */
    learn(id) {
      if (G.knows(id)) return false;
      (D.FINDS[id] ? s.finds : s.seen)[id] = 1;
      G.save();
      return true;
    },
    /* общий ход игры комнаты: забираем себе всё новое.
       Вернём, что нашёл напарник, перешли ли на новый этап и не начата ли игра заново */
    fromRoom(r) {
      if (s && r.round < s.round) return { again: false, fresh: [], moved: false }; // опоздавший ответ о прошлой игре
      const again = !!s && s.round !== r.round, out = { again, fresh: [], moved: false };
      if (!s || again) { s = fresh(); s.round = r.round; }
      for (const f of r.shared) {
        const box = s[{ seen: 'seen', met: 'met', find: 'finds' }[f.kind]]; if (box[f.item]) continue;
        box[f.item] = 1; if (f.kind !== 'met' && f.player !== NET.name && (D.FINDS[f.item] || TOPICS[f.item])) out.fresh.push(f);
      }
      if (ORDER.indexOf(r.stage) > ORDER.indexOf(s.stage)) { s.stage = r.stage; out.moved = true; }
      store(key(), s); return out;
    },
    chrono() {
      const on = new Set();
      Object.keys(s.seen).forEach(k => ((TOPICS[k] || {}).chron || []).forEach(c => on.add(c)));
      Object.keys(s.finds).forEach(k => ((D.FINDS[k] || {}).chron || []).forEach(c => on.add(c)));
      return D.CHRONO.map(c => Object.assign({ on: on.has(c.id) }, c));
    },
    quests() {
      const q = (k, cnt) => { const [a, b] = G.count(cnt); return { t: G.U(k), n: a + '/' + b, done: a === b }; };
      return [
        { t: G.U('q1'), done: !!s.seen['professor.mission'] }, { t: G.U('q2'), done: G.after('era') },
        q('q3', 'keys'), q('q7', 'place'),
        { t: G.U('q8'), done: G.after('back') }, { t: G.U('q9'), done: G.after('exam') }, { t: G.U('q10'), done: G.after('done') }
      ];
    },
    /* текущие цели для экрана */
    current() {
      if (s.stage === 'done') return [{ t: G.U('q11'), done: true }];
      const q = G.quests();
      if (s.stage === 'era') { const open = q.slice(2, 4).filter(x => !x.done); return open.length ? open : [q[4]]; }
      return [q.find(x => !x.done)];
    }
  };
  window.G = G;
})();
