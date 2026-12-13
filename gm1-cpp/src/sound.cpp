#include "sound.hpp"
#include <windows.h>
#include <mmsystem.h>
#include <atomic>
#include <cmath>
#include <cstdlib>
#include <mutex>
#include <thread>
#include <vector>
#include "state.hpp"

namespace snd {
enum Wave { Sine, Triangle, Square, Saw, Noise };
struct Voice { double f0, f1, dur, vol; Wave wave; double t, phase; };  // t < 0 — ещё не начался

constexpr int RATE = 44100, BLOCK = 882, BLOCKS = 4;
static std::mutex lock;
static std::vector<Voice> voices;
static std::thread worker;
static std::atomic<bool> running{false};

static void tone(double f, double dur, Wave w, double vol, double to = 0, double delay = 0) {
  if (!game::sound || !running) return;
  std::lock_guard g(lock);
  if (voices.size() < 32) voices.push_back({f, to ? to : f, dur, vol, w, -delay, 0});
}
static double wave(Wave w, double p) {
  switch (w) {
    case Sine: return std::sin(p * 6.283185307);
    case Triangle: return 4 * std::abs(p - .5) - 1;
    case Square: return p < .5 ? 1 : -1;
    case Saw: return 2 * p - 1;
    default: return rand() / double(RAND_MAX) * 2 - 1;
  }
}
static void mix(short* out) {
  std::lock_guard g(lock);
  for (int i = 0; i < BLOCK; i++) {
    double v = 0;
    for (auto& x : voices) {
      if (x.t >= 0 && x.t < x.dur) {
        const double k = x.t / x.dur;
        x.phase += x.f0 * std::pow(x.f1 / x.f0, k) / RATE; x.phase -= std::floor(x.phase);
        v += wave(x.wave, x.phase) * x.vol * std::pow(.0001 / x.vol, k) * std::min(1., x.t * 400);
      }
      x.t += 1. / RATE;
    }
    out[i] = short(std::clamp(v, -1., 1.) * 32000);
  }
  std::erase_if(voices, [](const Voice& x) { return x.t >= x.dur; });
}
static void run() {
  WAVEFORMATEX f{WAVE_FORMAT_PCM, 1, RATE, RATE * 2, 2, 16, 0};
  HANDLE ev = CreateEventW(nullptr, FALSE, FALSE, nullptr);
  HWAVEOUT dev;
  if (waveOutOpen(&dev, WAVE_MAPPER, &f, DWORD_PTR(ev), 0, CALLBACK_EVENT) != MMSYSERR_NOERROR) { running = false; CloseHandle(ev); return; }  // нет устройства: играем без звука
  static short data[BLOCKS][BLOCK];
  WAVEHDR h[BLOCKS] = {};
  for (int i = 0; i < BLOCKS; i++) {
    h[i].lpData = LPSTR(data[i]); h[i].dwBufferLength = sizeof data[i];
    waveOutPrepareHeader(dev, &h[i], sizeof h[i]); waveOutWrite(dev, &h[i], sizeof h[i]);
  }
  while (running) {
    WaitForSingleObject(ev, 100);
    for (int i = 0; i < BLOCKS; i++) if (h[i].dwFlags & WHDR_DONE) { mix(data[i]); waveOutWrite(dev, &h[i], sizeof h[i]); }
  }
  waveOutReset(dev);
  for (auto& x : h) waveOutUnprepareHeader(dev, &x, sizeof x);
  waveOutClose(dev); CloseHandle(ev);
}
void init() { running = true; worker = std::thread(run); }
void stop() { running = false; if (worker.joinable()) worker.join(); }

void click() { tone(420, .06, Square, .02); }
void talk() { tone(200 + rand() % 60, .04, Triangle, .03); }
void find() { tone(523, .25, Triangle, .06); tone(659, .25, Triangle, .06, 0, .09); tone(784, .25, Triangle, .06, 0, .18); }
void good() { tone(587, .25, Triangle, .07); tone(880, .25, Triangle, .07, 0, .1); }
void bad() { tone(220, .35, Saw, .035, 130); }
void portal() { tone(90, 2.2, Saw, .04, 900); tone(180, 2.2, Sine, .07, 1400); }
void step(bool hard) { if (hard) tone(150, .05, Triangle, .02, 70); else tone(1, .05, Noise, .008); }
}  // namespace snd
