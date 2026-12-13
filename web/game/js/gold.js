/* Золотой доспех: за каждое из десяти заданий герой получает 400 золотых пластин.
   Всего 4000, примерно столько было на одежде «Золотого человека» из кургана Иссык.
   Число считается из заданий, поэтому в комнате доспех у игроков одинаковый. */
(function () {
  const G = window.G, A = window.ART, { U } = G, { h, btn } = window.UI;
  const ALL = 10, PART = 400;
  const n = () => G.s ? G.count('keys')[0] + G.count('place')[0] : 0;

  /* как выглядит герой, когда выполнено k заданий */
  function look(base, k) {
    const L = Object.assign({}, base);
    if (k >= 1) L.trim = '#ffd75e';
    if (k >= 2) L.boots = '#8a5a16';
    if (k >= 3) L.plates = true;
    if (k >= 4) L.pants = '#b07a1e';
    if (k >= 6) { L.top = '#d9a02c'; L.trim = '#fff0a8'; L.coat = true; L.pack = false; }
    if (k >= 8) L.cape = '#a63d2f';
    if (k >= ALL) { L.hat = 'pointedGold'; L.hatc = '#a63d2f'; }
    return L;
  }

  const bar = () => h('li', { class: 'gold' }, h('span', {}, U('armor')), h('b', {}, n() * PART + ' / ' + ALL * PART), h('i', { style: 'width:' + n() / ALL * 100 + '%' }));

  /* собран целиком: показываем один раз за игру */
  function full() {
    const c = A.mk(24, 36), g = c.getContext('2d'), L = look(A.HERO, ALL); c.className = 'goldhero';
    let i = 0; const turn = () => { g.clearRect(0, 0, 24, 36); g.drawImage(A.charFrame(L, ['down', 'side', 'up', 'side'][i++ % 4], 0), 0, 0); };
    turn(); const iv = setInterval(() => { if (c.isConnected) turn(); else clearInterval(iv); }, 420);
    window.SND.full(); document.querySelector('#toast').hidden = true;
    window.UI.open(h('section', { class: 'card goldcard', role: 'dialog', 'aria-label': U('armorfull') }, h('div', { class: 'goldbox' }, c), h('div', {}, h('h2', {}, U('armorfull')), h('p', {}, U('armortext')), btn(U('armorgo'), window.UI.close, 'main', { autofocus: true }))));
  }
  /* вызывается, когда окно закрыто и доспех мог вырасти */
  function check() {
    if (n() === ALL && G.s.stage === 'era' && !G.s.full && document.querySelector('#modal').hidden && document.querySelector('#menu').hidden) { G.s.full = 1; G.save(); setTimeout(full, 900); }
  }
  window.GOLD = { n, look, bar, check, PART };
})();
