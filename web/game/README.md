# TARIKH: TIME TRAVEL

Браузерная 2D RPG о сакском периоде. Открой `index.html` двойным щелчком.

Чтобы играть с телефона в той же сети Wi-Fi, запусти в папке игры `python -m http.server 8123` и открой на телефоне `http://IP-компьютера:8123`.

## Файлы

| Файл | Что внутри |
| --- | --- |
| `js/data.js` | Персонажи, реплики, находки, источники, улики, хронология (RU и KZ) |
| `js/text.js` | Вопросы, картинки-подсказки, строки интерфейса |
| `js/art.js` | 2D-персонажи и окружение, рисуются кодом |
| `js/state.js` | Прогресс, задания, сохранение |
| `js/world.js` | Карты, движение, маршруты NPC, портал (Phaser 3) |
| `js/ui.js` | Меню, диалоги, архив, управление на телефоне |
| `js/quiz.js` | Проверка знаний и оценка |

## Как подключить 3D-персонажей

Диалог сам вызовет `window.TARIKH3D.mount`, если он есть. Если его нет, показывается крупный 2D-герой.

```html
<!-- в index.html, перед js/ui.js -->
<script src="js/models3d.js"></script>
```

```js
window.TARIKH3D = {
  mount(box, npcId) {          // box — пустой блок слева в диалоге
    // if (!models[npcId]) return false;   // вернуть false = показать 2D
    // создать canvas, добавить в box, запустить рендер
    return {
      talk(on) {},             // true, пока печатается реплика
      destroy() {}             // диалог закрыт: остановить рендер
    };
  }
};
```

`npcId`: `professor`, `engineer`, `archivist`, `warrior`, `commander`, `elder`, `craftsman`, `archaeologist`, `trader`, `shepherd`, `keeper`.

## Фотографии

Снимки взяты с Wikimedia Commons. Авторы и лицензии указаны в игре: Архив → Источники.
