/* Проверка знаний. Вопросы присылает сервер, он же проверяет ответы и начисляет очки.
   При ошибке показываем картинки и собеседников, которых игрок уже видел, и даём вторую попытку. */
(function () {
  const D = window.DATA, G = window.G, { T, U } = G, { h, btn, pic, bust } = window.UI;
  const NET = window.NET;
  let i = 0, log = [], run = '', total = 0, streak = 0;

  const memory = list => h('div', { class: 'memory' }, list.map(m => m.npc
    ? h('figure', { class: 'pic who' }, bust(m.npc), h('figcaption', {}, h('b', {}, T(D.NPCS[m.npc].name) + ', ' + T(D.NPCS[m.npc].where)), T(m.t)))
    : pic(m.photo, T(m.t))));

  /* Каждый тип вопроса возвращает:
     node - что показать, ready() - готов ли ответ, value() - ответ строкой для сервера,
     miss() - после ошибки, end(answer) - показать верный ответ. */
  const KIND = {
    choice(q, upd) {
      const sel = new Set(), many = q.need > 1;
      const show = () => bs.forEach((b, n) => b.setAttribute('aria-pressed', String(sel.has(n))));
      const bs = q.o.map((t, n) => h('button', { type: 'button', class: 'opt', 'data-num': true, 'aria-pressed': 'false', onclick: () => {
        if (!many) { sel.clear(); sel.add(n); } else if (sel.has(n)) sel.delete(n); else if (sel.size < q.need) sel.add(n);
        show(); window.SND.click(); upd();
      } }, T(t)));
      return {
        node: h('div', { class: 'opts' }, bs), ready: () => sel.size === q.need, value: () => [...sel].sort((x, y) => x - y).join(','),
        miss() { if (!many) sel.forEach(n => { bs[n].disabled = true; bs[n].classList.add('bad'); }); sel.clear(); show(); },
        end(answer) { const ok = answer.split(','); bs.forEach((b, n) => { b.disabled = true; if (ok.includes(String(n))) b.classList.add('good'); }); }
      };
    },
    multi: (q, upd) => Object.assign(KIND.choice(q, upd), { hint: 'multihint' }),
    text(q, upd) {
      const inp = h('input', { type: 'text', autocomplete: 'off', inputmode: q.num ? 'numeric' : null, placeholder: U('write'), 'aria-label': U('write'), maxlength: 40 });
      inp.addEventListener('input', upd);
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); const b = document.querySelector('.exam .go'); if (b && !b.disabled) b.click(); } });
      return { node: inp, ready: () => !!inp.value.trim(), value: () => inp.value.trim(), miss() { inp.value = ''; inp.focus(); }, end() { inp.disabled = true; } };
    },
    order(q) {
      let a = q.o.map((_, n) => n), off = false; const ol = h('ol', { class: 'order' });
      const sw = (k, d, up) => { [a[k], a[k + d]] = [a[k + d], a[k]]; window.SND.click(); draw(); const b = ol.children[k + d].querySelectorAll('button')[up ? 0 : 1]; (b.disabled ? ol.children[k + d].querySelector('button:enabled') : b).focus(); };
      const draw = () => ol.replaceChildren(...a.map((n, k) => h('li', { class: off ? 'good' : '' }, h('span', {}, T(q.o[n])), off ? null : [h('button', { type: 'button', 'aria-label': U('up'), disabled: k === 0, onclick: () => sw(k, -1, true) }, '↑'), h('button', { type: 'button', 'aria-label': U('down'), disabled: k === a.length - 1, onclick: () => sw(k, 1) }, '↓')])));
      draw(); return { node: ol, hint: 'ordhint', ready: () => true, value: () => a.join(','), miss() {}, end(answer) { a = answer.split(',').map(Number); off = true; draw(); } };
    },
    match(q, upd) {
      /* got[левая карточка] = правая карточка */
      const N = q.left.length, got = {}, box = h('div', { class: 'match' }); let cur = null, off = false;
      const free = () => { const k = q.left.findIndex((_, n) => !(n in got)); return k < 0 ? null : k; };
      const draw = () => {
        const L = q.left.map((l, n) => h('button', { type: 'button', class: 'mcard' + (cur === n ? ' cur' : '') + (n in got ? ' set c' + n : ''), disabled: off, onclick: () => { cur = n; window.SND.click(); draw(); } }, l.photo ? h('img', { src: D.PHOTOS[l.photo].file, alt: '' }) : null, h('span', {}, T(l.t))));
        const R = q.o.map((t, n) => {
          const who = Object.keys(got).find(k => got[k] === n);
          return h('button', { type: 'button', class: 'mcard' + (who != null ? ' set c' + who : ''), disabled: off, onclick: () => { if (cur == null) cur = free(); if (cur == null) return; if (who != null) delete got[who]; got[cur] = n; cur = free(); window.SND.click(); draw(); upd(); } }, h('span', {}, T(t)));
        });
        box.replaceChildren(h('div', {}, L), h('div', {}, R));
      };
      draw(); return { node: box, hint: 'matchhint', ready: () => Object.keys(got).length === N, value: () => q.left.map((_, k) => got[k]).join(','), miss() { for (const k of Object.keys(got)) delete got[k]; cur = null; draw(); }, end(answer) { answer.split(',').forEach((n, k) => { got[k] = +n; }); cur = null; off = true; draw(); } };
    }
  };
  const answerText = (q, r) => T(r.show) || (q.type === 'choice' || q.type === 'multi' ? r.answer.split(',').map(n => T(q.o[n])).join('; ') : '');

  const frame = kids => window.UI.open(h('section', { class: 'exam', role: 'dialog', 'aria-label': U('hall') }, h('div', { class: 'ebar' }, h('i', { style: `width:${i / D.QUIZ.length * 100}%` })), window.DUO.line(), kids), window.UI.close);

  function ask() {
    if (i >= D.QUIZ.length) return finish();
    const q = D.QUIZ[i]; let tries = 0, over = false; const note = h('div', { class: 'note', 'aria-live': 'polite' }), mem = h('div', {});
    const upd = () => { if (!over) go.disabled = !k.ready(); }, k = KIND[q.type](q, upd);
    const say = (cls, ...text) => { note.className = 'note ' + cls; note.replaceChildren(...text); };
    const go = btn(U('answer'), async () => {
      if (over) { i++; return ask(); }
      go.disabled = true; let r;
      try { r = await NET.post('quiz/answer', { question: q.id, answer: k.value(), run, room: NET.room }); } catch (e) { say('no', U('offline')); go.disabled = false; return; }
      if (!note.isConnected) return; // окно успели закрыть
      total = r.total; window.DUO.poll();
      if (!r.over) { // первая ошибка: вспоминаем и пробуем ещё раз
        window.SND.bad(); tries = 1; streak = 0; mem.replaceChildren(memory(r.mem)); say('hint', h('b', {}, U('wrong'))); k.miss(); go.textContent = U('retry'); upd(); note.scrollIntoView({ block: 'start', behavior: 'smooth' }); return;
      }
      over = true; log.push({ q, pts: r.correct ? (tries ? .5 : 1) : 0, mem: r.mem, ex: r.ex });
      streak = r.correct && !tries ? streak + 1 : 0;
      if (r.correct) { if (streak > 1) window.SND.combo(streak); else window.SND.good(); say('ok', h('b', {}, U(tries ? 'right2' : 'right')), ' ', T(r.ex), h('p', { class: 'pts' }, r.points ? '+' + r.points + ' ' + U('points') + '. ' : U('already') + ' ', U('total') + ': ' + r.total), streak > 1 ? h('p', { class: 'combo' }, U('combo') + ' ×' + streak) : ''); }
      else { window.SND.bad(); const a = answerText(q, r); say('no', h('b', {}, U('wrong2')), ' ', a ? a + '. ' : '', T(r.ex)); }
      k.end(r.answer); go.disabled = false; go.textContent = U('next'); go.focus({ preventScroll: true });
    }, 'main go');
    frame([h('p', { class: 'qn' }, `${U('qn')} ${i + 1} / ${D.QUIZ.length}`), h('h2', {}, T(q.q)), k.hint ? h('p', { class: 'qh' }, U(k.hint)) : null, note, mem, k.node, h('footer', {}, go)]); upd();
    const inp = document.querySelector('.exam input'); if (inp && matchMedia('(hover:hover)').matches) inp.focus();
  }

  function finish() {
    const n = D.QUIZ.length, pts = log.reduce((a, x) => a + x.pts, 0), pct = Math.round(pts / n * 100), all = G.count('all');
    const r = { pct, right: log.filter(x => x.pts).length, half: log.filter(x => x.pts === .5).length, wrong: log.filter(x => !x.pts).length, grade: pct >= 85 ? 5 : pct >= 70 ? 4 : pct >= G.PASS ? 3 : 2, studied: Math.round(all[0] / all[1] * 100), bad: log.filter(x => x.pts < 1).map(x => ({ q: x.q.q, mem: x.mem, ex: x.ex })), total };
    if (pct >= G.PASS) G.stage('done'); G.s.result = r; G.save(); (pct >= G.PASS ? window.SND.find : window.SND.bad)(); result();
  }
  function result() {
    if (!G.s || !G.s.result) return window.UI.close(); // игру успели начать заново
    const r = G.s.result, ok = r.pct >= G.PASS, q = G.quests(), row = (k, v, s) => h('div', {}, h('dt', {}, U(k)), h('dd', {}, v, s ? h('small', {}, s) : null)); i = D.QUIZ.length;
    frame([h('div', { class: 'res ' + (ok ? 'ok' : 'no') }, h('div', { class: 'mark' }, h('b', {}, String(r.grade)), h('span', {}, U('grade'))), h('div', {}, h('h2', {}, U('result')), h('p', {}, U(!ok ? 'fail' : D.CH.id === 'saka' && r.pct < D.NEED ? 'pass60' : 'pass')))),
      h('dl', { class: 'stats' }, row('correct', `${r.right} / ${D.QUIZ.length}`, r.half ? `${r.half} ${U('helped')}` : ''), row('incorrect', String(r.wrong)), row('rank', U('ranks').split('|')[r.pct >= 85 ? 3 : r.pct >= 70 ? 2 : ok ? 1 : 0]), row('total', r.total + ' ' + U('points')), row('placein', place()), row('studied', r.studied + '%'), row('tasks', q.filter(x => x.done).length + ' / ' + q.length)),
      r.bad.length ? [h('h3', {}, U('mistakes')), h('div', { class: 'memory small' }, r.bad.map(z => { const m = z.mem.find(x => x.photo); return h('div', { class: 'rep' }, m ? pic(m.photo, false) : bust(z.mem[0].npc), h('div', {}, h('b', {}, T(z.q)), h('p', {}, T(z.ex)))); }))] : null,
      h('footer', {}, btn(U('review'), () => window.UI.archiveThen('npcs', result), ok ? '' : 'main'), btn(U('again'), begin, D.CH.id === 'saka' && ok && r.pct < D.NEED ? 'main' : ''),
        D.CH.id === 'saka' && r.pct >= D.NEED ? btn('⏳ ' + U('tonext'), () => D.switchChapter('khanate'), 'main next') : btn(U('close'), window.UI.close, ok && !(D.CH.id === 'saka' && r.pct < D.NEED) ? 'main' : ''))]);
  }
  /* место среди всех игроков: таблица лидеров лежит в базе */
  function place() {
    const e = h('span', {}, '…');
    NET.get('leaderboard').then(l => { const n = l.findIndex(p => p.name === NET.name); e.textContent = n < 0 ? '20+' : n + 1 + ' / ' + l.length; }, () => { e.textContent = '–'; });
    return e;
  }
  function begin() { streak = 0; i = 0; log = []; run = Date.now().toString(36) + Math.random().toString(36).slice(2, 8); ask(); }
  window.QUIZ = {
    async open() {
      if (!D.QUIZ) { try { D.QUIZ = await NET.get('quiz/questions?epoch=' + NET.EPOCH); } catch (e) { return window.UI.toast(D.UI.offline); } }
      if (G.s.result) return result(); i = 0; frame([h('h2', {}, U('intro')), h('p', {}, U('introt')), h('footer', {}, btn(U('close'), window.UI.close, 'ghost'), btn(U('start'), begin, 'main', { autofocus: true }))]);
    }
  };
})();
