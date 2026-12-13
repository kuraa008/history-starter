/* Прогресс игрока: что узнал, что нашёл, какая сейчас задача. Хранится в localStorage. */
(function () {
  const D = window.DATA, KEY = 'tarikh-save-1', PREF = 'tarikh-pref-1';
  const load = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* приватный режим: играем без сохранения */ } };

  const fresh = () => ({ stage: 'lab', loc: 'lab', pos: null, seen: {}, met: {}, finds: {}, result: null });
  const pref = Object.assign({ lang: 0, sound: true }, load(PREF));
  let s = load(KEY);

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
    start() { s = fresh(); G.save(); },
    wipe() { s = null; try { localStorage.removeItem(KEY); } catch (e) { /* нет доступа */ } },
    save() { if (s) store(KEY, s); },
    savePref() { store(PREF, pref); },
    T: p => Array.isArray(p) ? p[pref.lang] : p,
    U: k => D.UI[k][pref.lang],
    after: st => ORDER.indexOf(s.stage) >= ORDER.indexOf(st),
    stage(st) { if (!G.after(st)) { s.stage = st; G.save(); } },
    knows: id => !!(s.seen[id] || s.finds[id]),
    clues: () => D.CLUES.filter(c => G.knows(c.by)),
    /* [найдено, всего] */
    count(k) {
      const list = k === 'keys' ? era.filter(x => TOPICS[x].key) : k === 'clues' ? D.CLUES.map(c => c.by) : k === 'all' ? era.concat(Object.keys(D.FINDS)) : kind(k);
      return [list.filter(G.knows).length, list.length];
    },
    expeditionDone: () => ['keys', 'clues', 'art', 'doc', 'place'].every(k => { const [a, b] = G.count(k); return a === b; }),
    /* узнал тему или нашёл предмет: null — уже знал, иначе { clue } */
    learn(id) {
      if (G.knows(id)) return null;
      (D.FINDS[id] ? s.finds : s.seen)[id] = 1;
      G.save();
      return { clue: D.CLUES.find(c => c.by === id) };
    },
    chrono() {
      const on = new Set();
      Object.keys(s.seen).forEach(k => ((TOPICS[k] || {}).chron || []).forEach(c => on.add(c)));
      Object.keys(s.finds).forEach(k => (D.FINDS[k].chron || []).forEach(c => on.add(c)));
      return D.CHRONO.map(c => Object.assign({ on: on.has(c.id) }, c));
    },
    quests() {
      const q = (k, cnt) => { const [a, b] = G.count(cnt); return { t: G.U(k), n: a + '/' + b, done: a === b }; };
      return [
        { t: G.U('q1'), done: !!s.seen['professor.mission'] }, { t: G.U('q2'), done: G.after('era') },
        q('q3', 'keys'), q('q4', 'clues'), q('q5', 'art'), q('q6', 'doc'), q('q7', 'place'),
        { t: G.U('q8'), done: G.after('back') }, { t: G.U('q9'), done: G.after('exam') }, { t: G.U('q10'), done: G.after('done') }
      ];
    },
    /* текущие цели для экрана */
    current() {
      if (s.stage === 'done') return [{ t: G.U('q11'), done: true }];
      const q = G.quests();
      if (s.stage === 'era') { const open = q.slice(2, 7).filter(x => !x.done); return open.length ? open : [q[7]]; }
      return [q.find(x => !x.done)];
    }
  };
  window.G = G;
})();
