// Короткие звуки, синтезируются на ходу.
#pragma once

namespace snd {
void init();
void stop();
void click();
void talk();
void find();
void good();
void bad();
void portal();
void step(bool hard);  // шаг: по камню и дереву или по траве
}  // namespace snd
