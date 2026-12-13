/* Связь с сервером: запросы, имя игрока и код комнаты. */
(function () {
  const NAME = 'player.name', ROOM = 'tarikh-room', EPOCH = window.DATA.CH.epoch; // эпоха текущей главы, см. ch2.js
  const read = k => { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } };
  const write = (k, v) => { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch (e) { /* приватный режим */ } };
  let name = read(NAME), room = read(ROOM);

  /* ждём ответ не дольше нескольких секунд: зависший запрос не должен останавливать игру */
  async function send(method, url, body) {
    const res = await fetch('/api/' + url, { method, headers: { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body), signal: AbortSignal.timeout ? AbortSignal.timeout(url === 'rooms/here' ? 3000 : 8000) : undefined });
    if (!res.ok) { const e = new Error(await res.text()); e.status = res.status; throw e; }
    return res.json();
  }

  window.NET = {
    EPOCH,
    get name() { return name; },
    set name(v) { name = v.trim().slice(0, 24); write(NAME, name); },
    get room() { return room; },
    set room(v) { room = v; write(ROOM, v); },
    get: url => send('GET', url),
    /* к каждому запросу добавляем, кто играет и в какую эпоху */
    post: (url, body) => send('POST', url, Object.assign({ player: name, epoch: EPOCH }, body))
  };
})();
