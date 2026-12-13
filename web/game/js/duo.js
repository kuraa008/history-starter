/* Имя игрока и игра вдвоём: комната по коду, общий счёт обновляется сам. */
(function () {
  const G = window.G, NET = window.NET, { U, T } = G, { h, btn, sheet, $ } = window.UI;
  let room = null; // последнее, что ответил сервер о комнате

  /* спросить имя, загрузить прогресс с сервера и продолжить */
  function askName(after) {
    const inp = h('input', { type: 'text', maxlength: 24, value: NET.name, autocomplete: 'nickname', 'aria-label': U('name'), autofocus: true });
    const go = async () => {
      if (!inp.value.trim()) return inp.focus();
      if (inp.value.trim() !== NET.name) { NET.name = inp.value; leave(); }
      await G.login(); window.UI.close(); after();
    };
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
    sheet(U('name'), [h('p', {}, U('namet')), h('div', { class: 'row field' }, inp, btn(U('ok'), go, 'main'))]);
  }

  function leave() { NET.room = ''; room = null; draw(); }

  function open() {
    if (!NET.name) return askName(open);
    const err = h('p', { class: 'err', role: 'alert' });
    const enter = async (url, body) => {
      err.textContent = '';
      try { NET.room = (await NET.post(url, body)).code; await poll(); open(); } catch (e) { err.textContent = U(e.status === 404 ? 'noroom' : 'offline'); }
    };
    if (NET.room) {
      const start = btn(U('play'), () => { window.UI.close(); window.UI.play(!G.s); }, 'main');
      const again = G.s ? btn(U('newgame'), () => { window.UI.close(); window.UI.play(true); }) : null;
      return sheet(U('duo'), [h('p', {}, U('code')), h('p', { class: 'code' }, NET.room), line(), h('p', {}, U('together')), h('div', { class: 'acts' }, start, again, btn(U('leave'), () => { leave(); open(); }, 'ghost'))]);
    }
    const inp = h('input', { type: 'text', inputmode: 'numeric', maxlength: 4, placeholder: '0000', 'aria-label': U('code') });
    const join = () => inp.value.trim() ? enter('rooms/join', { room: inp.value.trim() }) : inp.focus();
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') join(); });
    sheet(U('duo'), [h('p', {}, U('duot')), btn(U('create'), () => enter('rooms'), 'main'), h('div', { class: 'row field' }, inp, btn(U('join'), join)), err]);
  }

  /* табло комнаты: одно на экране игры, второе в проверке знаний */
  function fill(box) {
    box.hidden = !NET.room; if (!NET.room) return;
    box.replaceChildren(h('b', {}, U('room') + ' ' + NET.room + (room ? ': ' + room.total + ' ' + U('points') : '')),
      ...(room ? room.players : []).map(p => h('span', { class: p.name === NET.name ? 'me' : '' }, h('i', {}, p.name), ' ' + p.points, h('small', {}, ', ' + T(window.DATA.UI.stages[p.stage]) + ', ' + p.findings + ' ' + U('found')))),
      room && room.players.length < 2 ? h('span', {}, U('waiting')) : '');
  }
  function line() { const box = h('div', { class: 'roomline' }); fill(box); return box; }
  function draw() { document.querySelectorAll('.roomline').forEach(fill); }

  /* напарник что-то узнал: это засчитано и нам */
  function share(list) {
    const fresh = G.share(list); if (!fresh.length) return;
    const D = window.DATA, title = id => T((D.FINDS[id] || {}).title || G.TOPICS[id].q), last = fresh[fresh.length - 1];
    if (!$('#menu').hidden) return;
    window.W.refresh(); window.UI.hud(); window.UI.toast(h('span', {}, h('b', {}, last.player + ': '), title(last.item)), 3200);
    if (G.s.stage === 'era' && G.expeditionDone()) setTimeout(() => window.UI.toast(D.UI.ready, 6500), 3300);
  }

  async function poll() {
    if (!NET.room) return;
    const code = NET.room;
    try { const r = await NET.get('rooms?code=' + code); if (NET.room === code) { room = r; share(r.shared); } } catch (e) { if (e.status === 404 && NET.room === code) leave(); }
    draw();
  }
  setInterval(() => { if (!document.hidden) poll(); }, 1500);

  /* несколько раз в секунду говорим, где стоим, и узнаём, где напарник */
  async function here() {
    const me = window.W.where();
    if (NET.room && me && !document.hidden) { try { window.W.mates(await NET.post('rooms/here', Object.assign({ room: NET.room }, me))); } catch (e) { /* нет связи: попробуем ещё раз */ } }
    else window.W.mates([]);
    setTimeout(here, NET.room ? 250 : 1000);
  }
  window.addEventListener('load', here);

  window.DUO = { askName, open, line, poll };
})();
