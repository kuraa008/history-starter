/* Имя игрока и игра вдвоём: комната по коду, общий счёт обновляется сам. */
(function () {
  const G = window.G, NET = window.NET, { U, T } = G, { h, btn, sheet, $ } = window.UI;
  let room = null; // последнее, что ответил сервер о комнате
  let rev = 0;     // номер последнего изменения в комнате

  /* спросить имя, загрузить прогресс с сервера и продолжить */
  function askName(after) {
    const inp = h('input', { type: 'text', maxlength: 24, value: NET.name, autocomplete: 'nickname', 'aria-label': U('name'), autofocus: true });
    const go = async () => {
      if (!inp.value.trim()) return inp.focus();
      if (inp.value.trim() !== NET.name) { NET.name = inp.value; NET.room = ''; room = null; draw(); }
      await G.login(); window.UI.close(); after();
    };
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
    sheet(U('name'), [h('p', {}, U('namet')), h('div', { class: 'row field' }, inp, btn(U('ok'), go, 'main'))]);
  }

  /* вошли в комнату или вышли: у комнаты свой ход игры, поэтому загружаем его */
  async function enterRoom(code) {
    NET.room = code; room = null; rev = 0; window.W.stop(); await G.login(); await poll(); draw(); window.UI.menu();
  }

  function open() {
    if (!NET.name) return askName(open);
    const err = h('p', { class: 'err', role: 'alert' });
    const enter = async (url, body) => {
      err.textContent = '';
      try { await enterRoom((await NET.post(url, body)).code); open(); } catch (e) { err.textContent = U(e.status === 404 ? 'noroom' : 'offline'); }
    };
    if (NET.room) {
      const start = btn(U('play'), () => { window.UI.close(); window.UI.play(!G.s && !NET.room); }, 'main');
      return sheet(U('duo'), [h('p', {}, U('code')), h('p', { class: 'code' }, NET.room), line(), h('p', {}, U('together')), h('div', { class: 'acts' }, start, btn(U('leave'), async () => { await enterRoom(''); open(); }, 'ghost'))]);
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
      ...(room ? room.players : []).map(p => h('span', { class: p.name === NET.name ? 'me' : '' }, h('i', {}, p.name), ' ' + p.points, h('small', {}, ', ' + p.findings + ' ' + U('found')))),
      room && room.players.length < 2 ? h('span', {}, U('waiting')) : '');
  }
  function line() { const box = h('div', { class: 'roomline' }); fill(box); return box; }
  function draw() { document.querySelectorAll('.roomline').forEach(fill); }

  /* напарник что-то узнал, открыл портал или начал заново: у нас происходит то же самое */
  function apply(r) {
    const D = window.DATA, out = G.fromRoom(r), playing = $('#menu').hidden, others = r.players.filter(p => p.name !== NET.name), mate = others.length === 1 ? others[0].name : U('mate');
    if (!playing) { if (out.moved || out.again) window.W.place(); return; }
    /* решаем по состоянию, а не только по событию: в лаборатории и в степи все должны быть вместе */
    const map = window.W.scene && window.W.scene.mapId, st = G.s.stage;
    if (st === 'lab' && map !== 'lab' || out.again) { window.W.travel(U('mateagain')); return; }
    const apart = st === 'era' && map !== 'steppe' || out.moved && st !== 'era' && map === 'steppe';
    if (!out.fresh.length && !out.moved && !apart) return;
    window.W.refresh(); window.UI.hud();
    if (apart) { window.W.travel(h('span', {}, h('b', {}, mate + ': '), U('mateportal'))); return; }
    if (out.fresh.length) {
      const last = out.fresh[out.fresh.length - 1], title = T((D.FINDS[last.item] || {}).title || G.TOPICS[last.item].q);
      window.UI.toast(h('span', {}, h('b', {}, last.player + ': '), title), 3200);
      if (G.s.stage === 'era' && G.expeditionDone()) setTimeout(() => window.UI.toast(D.UI.ready, 6500), 3300);
    }
  }

  async function poll() {
    if (!NET.room) return;
    const code = NET.room;
    try { const r = await NET.get('rooms?code=' + code); if (NET.room === code && (!room || r.round >= room.round)) { room = r; apply(r); } } catch (e) { if (e.status === 404 && NET.room === code) enterRoom(''); else if (!e.status && !/Timeout|Abort|fetch/.test(e.name + e.message)) console.error(e); }
    draw();
  }
  setInterval(() => { if (!document.hidden) poll(); }, 1500);

  /* несколько раз в секунду говорим, где стоим, и узнаём, где напарник и жители */
  async function here() {
    const me = window.W.where(), code = NET.room;
    if (code && me && !document.hidden) {
      try { const r = await NET.post('rooms/here', Object.assign({ room: code }, me)); if (NET.room === code) { window.W.live(r, me.map); if (r.rev !== rev) { rev = r.rev; poll(); } } } catch (e) { /* нет связи: попробуем ещё раз */ }
    } else window.W.live({ mates: [], lead: true }, '');
    setTimeout(here, NET.room ? 200 : 1000);
  }
  window.addEventListener('load', here);

  window.DUO = { askName, open, line, poll };
})();
