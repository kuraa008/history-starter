// Экраны: меню, диалоги, находки, архив, подсказки, переход во времени.
#pragma once
#include <functional>
#include <string>
#include <vector>
#include "gfx.hpp"

namespace ui {
using gfx::Block; using gfx::Fn; using gfx::Run; using gfx::Style;

/* Точка подключения 3D-портретов. Функция заполняет argb (w × h) и возвращает true.
   false или nullptr — показывается 2D-портрет. time — мс, talking — печатается ли реплика. */
using Portrait3D = bool (*)(const char* npc, int w, int h, uint32_t* argb, double time, bool talking);
extern Portrait3D portrait3d;

void init();
void update(double ms);
void draw(uint32_t* px, int w, int h, double scale);
bool idle();                                // кадр не изменился, можно не рисовать
void key(int vk, bool shift, bool repeat);
void letter(wchar_t c);

void later(double ms, const Fn& fn);        // выполнить позже
void toast(const std::wstring& s, double ms = 4200);
void dialog(const std::string& npc);
void find(const std::string& id);
void archive(const std::string& tab = "", const Fn& back = {});
void tunnel(bool past, const Fn& done);
void entered(const std::string& map);

/* для других экранов */
void open(const Fn& draw, const Fn& onClose = {});
void close();
void section(float maxW, float fixedH, Col back, const Block& header, const Block& body, float padX, float padY);
float picture(const std::string& photo, const std::vector<Run>& caption, float x, float y, float w, float maxH);  // возвращает высоту
void bust(const std::string& npc, float x, float y, float w, float h, bool talking = false);
void typeInto(std::wstring* field, const Fn& onEnter);  // ввод с клавиатуры идёт в field
const Style& h2(); const Style& h3();
}  // namespace ui
