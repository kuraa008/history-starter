// Вся 2D-графика рисуется кодом: персонажи, окружение, земля.
#pragma once
#include <string>
#include <vector>
#include "canvas.hpp"
#include "data.hpp"
#include "maps.hpp"

namespace art {
constexpr int FW = 24, FH = 36;
constexpr int WALK = 8, BLINK = 8, COLS = 9;  // 8 фаз шага и кадр с закрытыми глазами
enum Dir { Down, Up, Side };
extern const Look HERO;

// swing — размах шага: −1 … 1, половинные значения дают промежуточные фазы
Canvas charFrame(const Look& L, Dir dir, double swing = 0, bool blink = false);
Canvas charSheet(const Look& L);                            // 3 строки × COLS кадров
const std::vector<Canvas>& sprite(const std::string& key);  // кадры предмета
Canvas steppe(const MapDef& m);
Canvas room(const MapDef& m);
double hash(double x, double y);
double noise(double x, double y);
double segDist(double px, double py, const Line& l);
}  // namespace art
