// Исторический материал игры. Любая строка — пара { русский, қазақша }.
#pragma once
#include <string>
#include <utility>
#include <vector>
#include "canvas.hpp"

struct Str {
  const wchar_t* s[2] = {nullptr, nullptr};
  explicit operator bool() const { return s[0] != nullptr; }
};
using Ids = std::vector<std::string>;

// Внешность персонажа; hat, beard, hairstyle, item — пустая строка, если нет
struct Look {
  Col skin = 0, hair = 0, top = 0, trim = 0, under = 0, pants = 0, boots = 0, hatc = 0, cape = 0, apron = 0;
  std::string hat, beard, hairstyle, item;
  bool coat = false, glasses = false, fem = false, gadget = false, pack = false;
};
struct Photo { std::string id; const wchar_t* file; Str title; const wchar_t *artist, *lic, *page; };  // file == nullptr — карта, рисуется кодом
struct Source { std::string id; Str t; const wchar_t* url; };
struct Topic { std::string id; bool key = false; Str q, a; std::string photo; Ids src, chron; };
struct Npc { std::string id; bool lab; Str name, role, where; Look look; Str greet, greet2, greet3; std::vector<Topic> topics; Topic debrief; };  // debrief.id пуст — доклада нет
struct Find { std::string id, kind, photo; Str title, text; Ids src, chron; };
struct Chrono { std::string id; Str d, t; };
struct Clue { std::string id, by; Str q, a; };
struct Chapter { Str title, years; };
struct Memory { std::string photo, npc; Str t; };  // что показать при ошибке: снимок или собеседник
struct Pair { std::string photo; Str left, right; };
enum class Kind { Choice, Multi, Text, Order, Match };
struct Question {
  Kind kind; Str q;
  std::vector<Str> options; std::vector<int> answers;         // Choice, Multi
  std::vector<std::wstring> ok; Str show; bool num = false;   // Text
  std::vector<Str> items;                                     // Order
  std::vector<Pair> pairs;                                    // Match
  std::vector<Memory> mem; Str ex;
};

namespace D {
extern const std::vector<Photo> PHOTOS;
extern const std::vector<Source> SOURCES;
extern const std::vector<Npc> NPCS;
extern const std::vector<Find> FINDS;
extern const std::vector<Chrono> CHRONO;
extern const std::vector<Clue> CLUES;
extern const Str VERDICT;
extern const std::vector<Chapter> CHAPTERS;
extern const std::vector<Question> QUIZ;
extern const std::vector<std::pair<std::string, Str>> UI, TABS;

const Photo& photo(const std::string& id);
const Source& source(const std::string& id);
const Npc& npc(const std::string& id);
const Find& find(const std::string& id);
bool isFind(const std::string& id);
const Str& ui(const std::string& id);
}  // namespace D
