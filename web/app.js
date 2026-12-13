// Общие функции для всех страниц.

// Имя игрока хранится в браузере. Пароля нет: это стартер, а не готовый вход.
function playerName() {
  return localStorage.getItem('player.name') || '';
}

// Если имени нет, отправляем на главную, где его спрашивают.
function requireName() {
  if (!playerName()) location.href = '/';
  const tag = document.getElementById('who');
  if (tag) tag.textContent = playerName();
}

// GET-запрос к серверу, ответ в JSON.
async function getJSON(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

// POST-запрос с JSON в теле.
async function postJSON(url, body) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

// ---------- азарт: жизни, серия, таймер, карточка-факт ----------

const GAME_NAMES = { order: 'Что было раньше?', map: 'Угадай где', timeline: 'Лента времени' };

// Адрес вопроса с именем игрока: сервер по нему ведёт забег и засекает время.
function questionURL(game) {
  return '/api/' + game + '/question?player=' + encodeURIComponent(playerName());
}

// Множитель серии, как на сервере: 3 подряд — ×2, 5 подряд — ×3.
function multiplier(streak) {
  return streak >= 5 ? 3 : streak >= 3 ? 2 : 1;
}

// Панель над вопросом: жизни, серия, множитель, очки забега и рекорд.
function renderHud(state, best) {
  const hud = document.getElementById('hud');
  hud.textContent = '';
  const item = (label, value, cls) => {
    const span = document.createElement('span');
    span.className = 'hud-item ' + (cls || '');
    const small = document.createElement('small');
    small.textContent = label;
    span.append(small, value);
    hud.append(span);
  };
  item('Жизни', '❤️'.repeat(Math.max(state.lives, 0)) + '🤍'.repeat(Math.max(3 - state.lives, 0)));
  const mult = multiplier(state.streak);
  item('Серия', '🔥 ' + state.streak + (mult > 1 ? ' · ×' + mult : ''), mult > 1 ? 'hot' : '');
  item('Забег', String(state.score));
  item('Рекорд', String(best || 0));
}

// Таймер: полоска убывает, по истечении вызывается onTimeout.
let timerId = null;
function startTimer(seconds, onTimeout) {
  stopTimer();
  const bar = document.querySelector('#timer i');
  const label = document.getElementById('timer-left');
  const started = performance.now();
  const tick = () => {
    const left = Math.max(0, seconds - (performance.now() - started) / 1000);
    bar.style.width = (left / seconds) * 100 + '%';
    bar.classList.toggle('low', left < seconds * 0.3);
    label.textContent = Math.ceil(left) + ' с';
    if (left <= 0) { stopTimer(); onTimeout(); }
  };
  tick();
  timerId = setInterval(tick, 100);
}
function stopTimer() {
  clearInterval(timerId);
  timerId = null;
}

// Строка «откуда очки»: база + скорость, множитель, потеря жизни.
function pointsLine(run) {
  const p = document.createElement('p');
  const mark = document.createElement('b');
  mark.className = run.hit ? 'ok' : 'bad';
  if (run.timeout) mark.textContent = '⏰ Время вышло · −1 жизнь';
  else if (run.hit) {
    let text = '+' + run.points;
    const parts = [run.base + ' за ответ'];
    if (run.bonus > 0) parts.push(run.bonus + ' за скорость');
    text += ' (' + parts.join(' + ') + (run.mult > 1 ? ', ×' + run.mult + ' за серию' : '') + ')';
    mark.textContent = text;
  } else mark.textContent = (run.points > 0 ? '+' + run.points + ' · ' : '') + 'Мимо · −1 жизнь';
  p.append(mark, ' · ответ за ' + run.seconds + ' с');
  if (run.repeat) p.append(' · этот вопрос уже был, очки за него не начисляются');
  if (run.hit && (run.streak === 3 || run.streak === 5)) {
    const boost = document.createElement('span');
    boost.className = 'boost';
    boost.textContent = '🔥 Серия ' + run.streak + '! Теперь ×' + multiplier(run.streak);
    p.append(boost);
  }
  return p;
}

// Конец забега: итог и рекорд.
function gameOverBox(run) {
  const box = document.createElement('div');
  box.className = 'over';
  const title = document.createElement('h2');
  title.textContent = 'Забег окончен';
  const score = document.createElement('p');
  score.textContent = 'Очки забега: ' + run.score + ' · рекорд: ' + run.best;
  box.append(title, score);
  if (run.score > 0 && run.score >= run.best) {
    const record = document.createElement('p');
    record.className = 'boost';
    record.textContent = '🏆 Новый рекорд!';
    box.append(record);
  }
  return box;
}

// Карточка «Знаешь ли ты?» с картинкой и ссылкой на статью.
function factCard(fact) {
  const card = document.createElement('div');
  card.className = 'fact';
  if (/^https?:\/\//.test(fact.image)) {
    const img = document.createElement('img');
    img.src = fact.image;
    img.alt = '';
    img.loading = 'lazy';
    img.onerror = () => img.remove(); // нет картинки — нет и пустой рамки
    card.append(img);
  }
  const body = document.createElement('div');
  const label = document.createElement('small');
  label.textContent = 'Знаешь ли ты?';
  const title = document.createElement('b');
  title.textContent = fact.title + (fact.date ? ' · ' + fact.date : '');
  const text = document.createElement('p');
  text.textContent = fact.text;
  body.append(label, title, text);
  if (/^https?:\/\//.test(fact.wiki)) {
    const link = document.createElement('a');
    link.href = fact.wiki;
    link.target = '_blank';
    link.rel = 'noopener';
    link.textContent = 'Читать подробнее →';
    body.append(link);
  }
  card.append(body);
  return card;
}

// Кнопка «Дальше» после ответа: если забег окончен, она начинает новый.
function showNext(next, run) {
  next.textContent = run.over ? 'Новый забег' : 'Дальше';
  next.hidden = false;
  next.focus();
}
