// Прогресс игрока: что узнал, что нашёл, какая сейчас задача. Хранится в tarikh-save.txt рядом с игрой.
#pragma once
#include <optional>
#include <set>
#include <string>
#include <vector>
#include "data.hpp"
#include "maps.hpp"

namespace game {
enum Stage { Lab, Era, Back, Exam, Done };
constexpr int PASS = 60;

struct Result { int pct, right, half, wrong, grade, studied; std::vector<int> bad; };
struct Save {
  Stage stage = Lab;
  std::string loc = "lab";
  std::optional<Pt> pos;
  std::set<std::string> seen, met, finds;  // темы «персонаж.тема», знакомые, находки
  std::optional<Result> result;
};
struct Quest { std::wstring text, count; bool done; };
struct Count { int have, total; bool full() const { return have == total; } };
struct TopicRef { const Npc* npc; const Topic* topic; };

extern int lang;       // 0 — русский, 1 — қазақша
extern bool sound;
extern std::optional<Save> s;

void init(const std::wstring& folder);  // читает сохранение
void start();
void wipe();
void save();

const wchar_t* T(const Str& p);
const wchar_t* U(const std::string& id);
const std::vector<std::pair<std::string, TopicRef>>& topics();

bool after(Stage st);
void reach(Stage st);
bool knows(const std::string& id);
int cluesKnown();
Count count(const std::string& what);  // keys, clues, art, doc, place, all
bool expeditionDone();
// узнал тему или нашёл предмет; false — уже знал. clue — открытая улика или nullptr
bool learn(const std::string& id, const Clue*& clue);
std::set<std::string> chronology();
std::vector<Quest> quests();
std::vector<Quest> current();
}  // namespace game
