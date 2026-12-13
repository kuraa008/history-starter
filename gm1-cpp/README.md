# TARIKH: TIME TRAVEL (C++)

2D RPG о сакском периоде для Windows. Запусти `tarikh.exe`. Папка `assets` должна лежать рядом с ним.

Прогресс хранится в `tarikh-save.txt` рядом с игрой.

## Управление

| Клавиша | Действие |
| --- | --- |
| WASD или стрелки | ходить |
| Shift | бежать |
| E | говорить, осматривать |
| J | архив |
| 1–9 | выбрать вопрос или ответ |
| Esc | закрыть окно, настройки |
| F11 | полный экран |

## Сборка

Нужен только g++ (MSYS2, ucrt64). Запусти `build.bat`.

## Файлы

| Файл в `src` | Что внутри |
| --- | --- |
| `data.cpp` | Тексты: персонажи, находки, источники, вопросы, интерфейс (RU и KZ) |
| `maps.cpp` | Карты: предметы, жители, маршруты |
| `people.cpp`, `props.cpp`, `ground.cpp` | 2D-графика: персонажи, окружение, земля |
| `light.cpp` | Тени и свет |
| `world.cpp` | Движение, столкновения, камера, частицы, портал |
| `state.cpp` | Прогресс, задания, сохранение |
| `gfx.cpp` | Текст, кнопки, прокрутка, снимки |
| `ui.cpp` | Меню, диалоги, архив, переход во времени |
| `quiz.cpp` | Проверка знаний и оценка |
| `sound.cpp` | Звуки |
| `main.cpp` | Окно Windows |

Что проще всего подстроить:

- скорость ходьбы и бега: `WALK_SPEED` и `RUN_SPEED` в `world.cpp`;
- направление, длина и сила тени: `light::Sun` в функции `compose` в `world.cpp`.

## Как подключить 3D-персонажей

В диалоге вместо 2D-портрета можно показать 3D. Напиши функцию, которая рисует кадр в память, и укажи её до `ui::init()` в `main.cpp`:

```cpp
// argb: w × h пикселей 0xAARRGGBB, прозрачные места показывают фон
bool portrait(const char* npc, int w, int h, uint32_t* argb, double time, bool talking) {
  // return false;  // для этого персонажа модели нет, показать 2D
  return true;
}

ui::portrait3d = portrait;
```

`npc`: `professor`, `engineer`, `archivist`, `warrior`, `commander`, `elder`, `craftsman`, `archaeologist`, `trader`, `shepherd`, `keeper`.

## Фотографии

Снимки взяты с Wikimedia Commons. Авторы и лицензии указаны в игре: Архив → Источники.
