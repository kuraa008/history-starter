// Игровой мир: движение, столкновения, маршруты жителей, тени, свет, частицы.
#pragma once
#include <optional>
#include <string>
#include "canvas.hpp"
#include "maps.hpp"

namespace world {
struct Input { bool up = false, down = false, left = false, right = false, run = false; };
struct Hint { std::string act, npc, find; double x, y; };  // подсказка «E», координаты в пикселях окна

extern Input input;

void go(const std::string& map, std::optional<Pt> at = {});
bool active();                   // карта загружена
void lock(bool on);              // управление недоступно: открыто окно или идёт переход
bool locked();
void refresh();                  // обновить значки «!» и двери после смены прогресса
void update(double ms);
void render(uint32_t* dst, int w, int h, double scale);  // scale — масштаб интерфейса (DPI)
void backdrop(uint32_t* dst, int w, int h, double ms);  // степь за главным меню; dst == nullptr — только подготовить
std::optional<Hint> hint();
void interact();
void remember();                 // записать место героя в сохранение
const Canvas* minimap();         // nullptr — на этой карте её нет
}  // namespace world
