// Инструменты интерфейса поверх GDI+: текст с переносами, кнопки, прокрутка, снимки.
// Экран каждый раз рисуется заново, а нажатия ищутся среди зон, отмеченных при последнем рисовании.
// Все размеры — в логических пикселях, масштаб экрана учитывается сам.
#pragma once
#include <functional>
#include <string>
#include <vector>
#include "canvas.hpp"

namespace gfx {
constexpr Col NIGHT = "#16272e"_c, STEEL = "#24404a"_c, FELT = "#f1e6cc"_c, FELT2 = "#e3d2ab"_c, INK = "#2c1a13"_c, INK2 = "#6a4e3c"_c, MADDER = "#9c3527"_c, GOLD = "#e0a93f"_c, PORTAL = "#3fb8a9"_c, CREAM = "#fff6e2"_c, SAND = "#f3ead4"_c;
constexpr Col alpha(Col c, double a) { return (Col(a * 255 + .5) << 24) | (c & 0xFFFFFF); }

using Fn = std::function<void()>;
using Block = std::function<float(float x, float y, float w)>;  // рисует себя и возвращает высоту

struct Style { float size = 16; Col color = INK; bool bold = false, head = false, strike = false; float lh = 1.45f; };
struct Run { std::wstring text; Style st; std::wstring url; };
enum Align { Left, Center, Right };

extern float W, H;      // размер окна
extern bool dirty;      // нужно перерисовать
extern double now;      // время, мс

void init(const std::wstring& folder);
void shutdown();
void begin(uint32_t* px, int w, int h, double scale);
void end();
void update(double ms);

float text(const std::vector<Run>& runs, float x, float y, float w, Align al = Left, int limit = -1);
float text(const std::wstring& s, const Style& st, float x, float y, float w, Align al = Left);
float width(const std::wstring& s, const Style& st);
void fill(float x, float y, float w, float h, Col c);
void border(float x, float y, float w, float h, float t, Col c);
void disc(float cx, float cy, float r, Col c);
void gradient(float x, float y, float w, float h, const std::vector<std::pair<float, Col>>& stops);  // сверху вниз
void pixels(const Canvas& c, float x, float y, float w, float h);                                      // без сглаживания
enum Fit { Contain, Cover };
float aspect(const std::string& photo);  // высота / ширина
void photo(const std::string& id, float x, float y, float w, float h, Fit fit = Contain);
void map(float x, float y, float w);     // схема мира саков, высота w × 520 / 900

float measure(const std::function<float()>& f);  // высота без рисования
bool measuring();

struct Zone { float x, y, w, h; Fn fn; bool num = false, primary = false, tab = true; };
void zone(Zone z);
bool hovered(float x, float y, float w, float h);
void dropZones();  // всё нарисованное раньше больше не нажимается

enum Tone { Plain, Main, Ghost, Danger };
struct Btn { Tone look = Plain; bool off = false, primary = false; float w = 0; };
float buttonW(const std::wstring& label);
float button(const std::wstring& label, float x, float y, const Fn& fn, const Btn& b = {});  // возвращает ширину
struct Item { std::wstring label; Fn fn; Btn b; };
float buttons(const std::vector<Item>& v, float x, float y, float w, Align al = Left);  // ряд с переносом
float segment(const std::vector<std::pair<std::wstring, bool>>& v, const std::function<void(int)>& pick, float x, float y, Col back);

void scroll(const std::string& key, float x, float y, float w, float h, const Block& body, float padX = 0, float padY = 0);
void scrollTo(const std::string& key, float y);

/* события; возвращают true, если обработаны */
void mouseMove(double x, double y);
bool mouseDown();
void mouseUp();
void wheel(double ticks);
bool tab(bool back);
bool activate();              // Enter или пробел
bool number(int n);           // клавиши 1–9
bool page(double part);       // PageUp и PageDown
void resetFocus();
bool pointing();              // курсор над кнопкой
}  // namespace gfx
