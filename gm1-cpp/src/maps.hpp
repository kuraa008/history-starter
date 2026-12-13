// Описание карт: предметы, жители, маршруты.
#pragma once
#include <string>
#include <vector>
#include "data.hpp"

struct Pt { double x, y; };
using Line = std::vector<Pt>;

struct Obj {
  std::string tex; double x, y;        // y — нижний край
  double sw = 0, sh = 0;               // твёрдая часть: ширина и высота, 0 — проходимо
  int anim = 0;                        // мс на кадр
  bool flat = false, flip = false, swap = false;
  std::string act, to, find; double r = 0;
};
struct Person { std::string id; Line route; };
struct Walker { Look look; Line route; Str bark; };
struct Yard { double x, y, r; };

struct MapDef {
  std::string id; int w, h; Pt spawn;
  bool hall = false; Pt ring{};                       // помещения
  int top = 0; Line river; Pt bridge{};               // степь
  std::vector<Line> paths; std::vector<Yard> yards; int scatter = 0;
  std::vector<Obj> objects; std::vector<Person> npcs; std::vector<Walker> walkers;
};
const MapDef& mapDef(const std::string& id);
