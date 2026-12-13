/* Проверка знаний. При ошибке показываем картинки и собеседников, которых игрок уже видел, и даём вторую попытку. */
(function () {
  const D = window.DATA, G = window.G, { T, U } = G, { h, btn, pic, bust } = window.UI;
  const mix = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const norm = s => s.toLowerCase().replace(/ё/g, 'е').replace(/[^a-zа-яәғқңөұүһі0-9]/g, '');
  let i = 0, log = [];

  const memory = q => h('div', { class: 'memory' }, q.mem.map(m => m.npc
    ? h('figure', { class: 'pic who' }, bust(m.npc), h('figcaption', {}, h('b', {}, T(D.NPCS[m.npc].name) + ', ' + T(D.NPCS[m.npc].where)), T(m.t)))
    : pic(m.photo, T(m.t))));

  /* каждый тип вопроса возвращает { node, ready(), right(), miss() } */
  const KIND = {
    choice(q, upd, many) {
      const sel = new Set(), A = [].concat(q.a), bs = mix(q.o.map((_, n) => n)).map(n => {
        const b = h('button', { type: 'button', class: 'opt', 'data-num': true, 'aria-pressed': 'false', onclick: () => {
          if (many) { if (sel.has(n)) sel.delete(n); else if (sel.size < A.length) sel.add(n); } else { sel.clear(); sel.add(n); }
          bs.forEach(x => x.setAttribute('aria-pressed', String(sel.has(x.n)))); window.SND.click(); upd();
        } }, T(q.o[n])); b.n = n; return b;
      });
      return {
        node: h('div', { class: 'opts' }, bs), ready: () => sel.size === A.length, right: () => A.every(x => sel.has(x)),
        miss() { bs.forEach(b => { if (sel.has(b.n) && !A.includes(b.n)) { b.disabled = true; b.classList.add('bad'); } if (!many || !A.includes(b.n)) { sel.delete(b.n); b.setAttribute('aria-pressed', 'false'); } }); },
        end() { bs.forEach(b => { b.disabled = true; if (A.includes(b.n)) b.classList.add('good'); }); }
      };
    },
    multi: (q, upd) => { const k = KIND.choice(q, upd, true); k.hint = 'multihint'; return k; },
    text(q, upd) {
      const inp = h('input', { type: 'text', autocomplete: 'off', inputmode: q.num ? 'numeric' : null, placeholder: U('write'), 'aria-label': U('write'), maxlength: 40 });
      inp.addEventListener('input', upd); inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); const b = document.querySelector('.exam .go'); if (b && !b.disabled) b.click(); } });
      return { node: inp, ready: () => !!norm(inp.value), right: () => q.ok.includes(norm(inp.value)), miss() { inp.value = ''; inp.focus(); }, end() { inp.disabled = true; } };
    },
    order(q) {
      let a; do { a = mix(q.items.map((_, n) => n)); } while (a.every((v, k) => v === k));
      const ol = h('ol', { class: 'order' }); let off = false;
      const sw = (k, d, up) => { [a[k], a[k + d]] = [a[k + d], a[k]]; window.SND.click(); draw(); const b = ol.children[k + d].querySelectorAll('button')[up ? 0 : 1]; (b.disabled ? ol.children[k + d].querySelector('button:enabled') : b).focus(); };
      const draw = () => ol.replaceChildren(...a.map((n, k) => h('li', { class: off ? 'good' : '' }, h('span', {}, T(q.items[n])), off ? null : [h('button', { type: 'button', 'aria-label': U('up'), disabled: k === 0, onclick: () => sw(k, -1, true) }, '↑'), h('button', { type: 'button', 'aria-label': U('down'), disabled: k === a.length - 1, onclick: () => sw(k, 1) }, '↓')])));
      draw(); return { node: ol, hint: 'ordhint', ready: () => true, right: () => a.every((v, k) => v === k), miss() {}, end() { a.sort((x, y) => x - y); off = true; draw(); } };
    },
    match(q, upd) {
      const N = q.pairs.length, got = {}; let cur = null, off = false; const order = mix(q.pairs.map((_, n) => n)), box = h('div', { class: 'match' });
      const draw = () => {
        const L = q.pairs.map(([l], n) => h('button', { type: 'button', class: 'mcard' + (cur === n ? ' cur' : '') + (n in got ? ' set c' + n : ''), disabled: off, onclick: () => { cur = n; window.SND.click(); draw(); } }, l.photo ? h('img', { src: D.PHOTOS[l.photo].file, alt: '' }) : null, h('span', {}, T(l.t))));
        const R = order.map(n => { const who = Object.keys(got).find(k => got[k] === n); return h('button', { type: 'button', class: 'mcard' + (who != null ? ' set c' + who : ''), disabled: off, onclick: () => { if (cur == null) { cur = [...Array(N).keys()].find(k => !(k in got)); if (cur == null) return; } Object.keys(got).forEach(k => { if (got[k] === n) delete got[k]; }); got[cur] = n; const nx = [...Array(N).keys()].find(k => !(k in got)); cur = nx == null ? null : nx; window.SND.click(); draw(); upd(); } }, h('span', {}, T(q.pairs[n][1]))); });
        box.replaceChildren(h('div', {}, L), h('div', {}, R));
      };
      draw(); return { node: box, hint: 'matchhint', ready: () => Object.keys(got).length === N, right: () => q.pairs.every((_, n) => got[n] === n), miss() { for (const k of Object.keys(got)) if (got[k] !== +k) delete got[k]; cur = null; draw(); }, end() { q.pairs.forEach((_, n) => { got[n] = n; }); off = true; draw(); } };
    }
  };
  const answerText = q => q.show ? T(q.show) : q.a != null ? [].concat(q.a).map(n => T(q.o[n])).join('; ') : '';

  const frame = kids => window.UI.open(h('section', { class: 'exam', role: 'dialog', 'aria-label': U('hall') }, h('div', { class: 'ebar' }, h('i', { style: `width:${i / D.QUIZ.length * 100}%` })), kids), window.UI.close);

  function ask() {
    if (i >= D.QUIZ.length) return finish();
    const q = D.QUIZ[i]; let tries = 0, over = false; const note = h('div', { class: 'note', 'aria-live': 'polite' }), mem = h('div', {});
    const upd = () => { if (!over) go.disabled = !k.ready(); }, k = KIND[q.type](q, upd);
    const go = btn(U('answer'), () => {
      if (over) { i++; return ask(); }
      if (k.right()) { over = true; log.push({ q, pts: tries ? .5 : 1 }); window.SND.good(); note.className = 'note ok'; note.replaceChildren(h('b', {}, U(tries ? 'right2' : 'right')), ' ', T(q.ex)); }
      else {
        window.SND.bad();
        if (!tries) { tries = 1; mem.replaceChildren(memory(q)); note.className = 'note hint'; note.replaceChildren(h('b', {}, U('wrong'))); k.miss(); go.textContent = U('retry'); upd(); note.scrollIntoView({ block: 'start', behavior: 'smooth' }); return; }
        over = true; log.push({ q, pts: 0 }); note.className = 'note no'; const a = answerText(q); note.replaceChildren(h('b', {}, U('wrong2')), ' ', a ? a + '. ' : '', T(q.ex));
      }
      k.end(); go.disabled = false; go.textContent = U('next'); go.focus({ preventScroll: true });
    }, 'main go');
    frame([h('p', { class: 'qn' }, `${U('qn')} ${i + 1} / ${D.QUIZ.length}`), h('h2', {}, T(q.q)), k.hint ? h('p', { class: 'qh' }, U(k.hint)) : null, note, mem, k.node, h('footer', {}, go)]); upd();
    const inp = document.querySelector('.exam input'); if (inp && matchMedia('(hover:hover)').matches) inp.focus();
  }

  function finish() {
    const n = D.QUIZ.length, pts = log.reduce((a, x) => a + x.pts, 0), pct = Math.round(pts / n * 100), all = G.count('all');
    const r = { pct, right: log.filter(x => x.pts).length, half: log.filter(x => x.pts === .5).length, wrong: log.filter(x => !x.pts).length, grade: pct >= 85 ? 5 : pct >= 70 ? 4 : pct >= G.PASS ? 3 : 2, studied: Math.round(all[0] / all[1] * 100), bad: log.filter(x => x.pts < 1).map(x => D.QUIZ.indexOf(x.q)) };
    if (pct >= G.PASS) G.stage('done'); G.s.result = r; G.save(); (pct >= G.PASS ? window.SND.find : window.SND.bad)(); result();
  }
  function result() {
    const r = G.s.result, ok = r.pct >= G.PASS, q = G.quests(), row = (k, v, s) => h('div', {}, h('dt', {}, U(k)), h('dd', {}, v, s ? h('small', {}, s) : null)); i = D.QUIZ.length;
    const art = G.count('art');
    frame([h('div', { class: 'res ' + (ok ? 'ok' : 'no') }, h('div', { class: 'mark' }, h('b', {}, String(r.grade)), h('span', {}, U('grade'))), h('div', {}, h('h2', {}, U('result')), h('p', {}, U(ok ? 'pass' : 'fail')))),
      h('dl', { class: 'stats' }, row('correct', `${r.right} / ${D.QUIZ.length}`, r.half ? `${r.half} ${U('helped')}` : ''), row('incorrect', String(r.wrong)), row('studied', r.studied + '%'), row('arts', art.join(' / ')), row('tasks', q.filter(x => x.done).length + ' / ' + q.length)),
      r.bad.length ? [h('h3', {}, U('mistakes')), h('div', { class: 'memory small' }, r.bad.map(n => { const z = D.QUIZ[n], m = z.mem.find(x => x.photo); return h('div', { class: 'rep' }, m ? pic(m.photo, false) : bust(z.mem[0].npc), h('div', {}, h('b', {}, T(z.q)), h('p', {}, T(z.ex)))); }))] : null,
      h('footer', {}, btn(U('review'), () => window.UI.archiveThen('npcs', result), ok ? '' : 'main'), btn(U('again'), begin), btn(U('close'), window.UI.close, ok ? 'main' : ''))]);
  }
  function begin() { i = 0; log = []; ask(); }
  window.QUIZ = {
    open() { if (G.s.result) return result(); i = 0; frame([h('h2', {}, U('intro')), h('p', {}, U('introt')), h('footer', {}, btn(U('close'), window.UI.close, 'ghost'), btn(U('start'), begin, 'main', { autofocus: true }))]); }
  };
})();
