// Окно Windows и главный цикл.
#include <windows.h>
#include <dwmapi.h>
#include <algorithm>
#include <stdexcept>
#include <string>
#include "gfx.hpp"
#include "sound.hpp"
#include "state.hpp"
#include "ui.hpp"
#include "world.hpp"

static uint32_t* pixels = nullptr;
static HBITMAP bitmap = nullptr;
static HDC memory = nullptr;
static int width = 0, height = 0;
static bool quit = false;

static void resize(HWND w) {
  RECT r; GetClientRect(w, &r);
  if (r.right < 1 || r.bottom < 1 || (r.right == width && r.bottom == height)) return;
  width = r.right; height = r.bottom;
  BITMAPINFO i{}; i.bmiHeader = {sizeof(BITMAPINFOHEADER), width, -height, 1, 32, BI_RGB, 0, 0, 0, 0, 0};
  HBITMAP b = CreateDIBSection(nullptr, &i, DIB_RGB_COLORS, reinterpret_cast<void**>(&pixels), nullptr, 0);
  if (!b) throw std::runtime_error("out of memory");
  if (!memory) memory = CreateCompatibleDC(nullptr);
  SelectObject(memory, b);
  if (bitmap) DeleteObject(bitmap);
  bitmap = b; gfx::dirty = true;
}
// Масштаб берётся у экрана, но в маленьком окне уменьшается, чтобы экраны помещались целиком
static double scale(HWND w) { return std::clamp(std::min(width / 900., height / 560.), .6, std::max(.6, GetDpiForWindow(w) / 96.)); }
static void paint(HWND w) {
  if (!pixels) return;
  ui::draw(pixels, width, height, scale(w));
  GdiFlush();
  HDC dc = GetDC(w); BitBlt(dc, 0, 0, width, height, memory, 0, 0, SRCCOPY); ReleaseDC(w, dc);
}
static void fullscreen(HWND w) {
  static WINDOWPLACEMENT was{sizeof was, 0, 0, {}, {}, {}};
  const LONG_PTR st = GetWindowLongPtrW(w, GWL_STYLE);
  if (st & WS_OVERLAPPEDWINDOW) {
    MONITORINFO m{}; m.cbSize = sizeof m;
    GetWindowPlacement(w, &was); GetMonitorInfoW(MonitorFromWindow(w, MONITOR_DEFAULTTONEAREST), &m);
    SetWindowLongPtrW(w, GWL_STYLE, st & ~LONG_PTR(WS_OVERLAPPEDWINDOW));
    SetWindowPos(w, HWND_TOP, m.rcMonitor.left, m.rcMonitor.top, m.rcMonitor.right - m.rcMonitor.left, m.rcMonitor.bottom - m.rcMonitor.top, SWP_FRAMECHANGED);
  } else {
    SetWindowLongPtrW(w, GWL_STYLE, st | WS_OVERLAPPEDWINDOW); SetWindowPlacement(w, &was);
    SetWindowPos(w, nullptr, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOZORDER | SWP_FRAMECHANGED);
  }
}
static void walk(WPARAM vk, bool on) {
  auto& i = world::input;
  if (on && world::locked()) return;
  switch (vk) {
    case 'W': case VK_UP: i.up = on; break;
    case 'S': case VK_DOWN: i.down = on; break;
    case 'A': case VK_LEFT: i.left = on; break;
    case 'D': case VK_RIGHT: i.right = on; break;
    case VK_SHIFT: i.run = on; break;
  }
}
static LRESULT CALLBACK proc(HWND w, UINT m, WPARAM a, LPARAM l) {
  switch (m) {
    case WM_SIZE: if (a != SIZE_MINIMIZED) resize(w); return 0;
    case WM_PAINT: { PAINTSTRUCT p; BeginPaint(w, &p); if (pixels) BitBlt(p.hdc, 0, 0, width, height, memory, 0, 0, SRCCOPY); EndPaint(w, &p); return 0; }
    case WM_ERASEBKGND: return 1;
    case WM_GETMINMAXINFO: reinterpret_cast<MINMAXINFO*>(l)->ptMinTrackSize = {640, 440}; return 0;
    case WM_DPICHANGED: { const RECT* r = reinterpret_cast<RECT*>(l); SetWindowPos(w, nullptr, r->left, r->top, r->right - r->left, r->bottom - r->top, SWP_NOZORDER | SWP_NOACTIVATE); return 0; }
    case WM_KEYDOWN: {
      const bool repeat = l & (1 << 30);
      if (a == VK_F11) { if (!repeat) fullscreen(w); return 0; }
      walk(a, true); ui::key(int(a), GetKeyState(VK_SHIFT) < 0, repeat); return 0;
    }
    case WM_KEYUP: walk(a, false); return 0;
    case WM_CHAR: ui::letter(wchar_t(a)); return 0;
    case WM_KILLFOCUS: world::input = {}; gfx::mouseUp(); return 0;
    case WM_MOUSEMOVE: gfx::mouseMove(short(LOWORD(l)), short(HIWORD(l))); return 0;
    case WM_LBUTTONDOWN: SetCapture(w); gfx::mouseMove(short(LOWORD(l)), short(HIWORD(l))); gfx::mouseDown(); return 0;
    case WM_LBUTTONUP: gfx::mouseUp(); ReleaseCapture(); return 0;
    case WM_MOUSEWHEEL: gfx::wheel(GET_WHEEL_DELTA_WPARAM(a) / double(WHEEL_DELTA)); return 0;
    case WM_SETCURSOR: if (LOWORD(l) == HTCLIENT) { SetCursor(LoadCursor(nullptr, gfx::pointing() ? IDC_HAND : IDC_ARROW)); return TRUE; } break;
    case WM_CLOSE: world::remember(); DestroyWindow(w); return 0;
    case WM_DESTROY: quit = true; return 0;
  }
  return DefWindowProcW(w, m, a, l);
}

static void run(HINSTANCE inst) {
  SetProcessDpiAwarenessContext(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2);
  wchar_t path[MAX_PATH]; GetModuleFileNameW(nullptr, path, MAX_PATH);
  std::wstring folder = path; folder.resize(folder.find_last_of(L'\\'));
  game::init(folder); gfx::init(folder); snd::init(); ui::init();

  WNDCLASSEXW c{}; c.cbSize = sizeof c; c.lpfnWndProc = proc; c.hInstance = inst; c.lpszClassName = L"TarikhWindow"; c.hIcon = LoadIconW(inst, MAKEINTRESOURCEW(1));
  RegisterClassExW(&c);
  RECT area; SystemParametersInfoW(SPI_GETWORKAREA, 0, &area, 0);
  const double k = GetDpiForSystem() / 96.; const int aw = area.right - area.left, ah = area.bottom - area.top;
  const int ww = std::min(int(1280 * k), aw * 94 / 100), wh = std::min(int(800 * k), ah * 94 / 100);
  HWND w = CreateWindowExW(0, c.lpszClassName, L"TARIKH: TIME TRAVEL", WS_OVERLAPPEDWINDOW, area.left + (aw - ww) / 2, area.top + (ah - wh) / 2, ww, wh, nullptr, nullptr, inst, nullptr);
  if (!w) throw std::runtime_error("cannot create window");
  const BOOL dark = TRUE; DwmSetWindowAttribute(w, 20, &dark, sizeof dark);
  resize(w); ui::update(1); paint(w); ShowWindow(w, SW_SHOW);

  LARGE_INTEGER f, last, t; QueryPerformanceFrequency(&f); QueryPerformanceCounter(&last);
  while (!quit) {
    for (MSG m; PeekMessageW(&m, nullptr, 0, 0, PM_REMOVE);) { TranslateMessage(&m); DispatchMessageW(&m); }
    if (quit) break;
    QueryPerformanceCounter(&t); const double ms = double(t.QuadPart - last.QuadPart) * 1000 / f.QuadPart; last = t;
    ui::update(std::min(ms, 100.));
    if (IsIconic(w)) { Sleep(50); continue; }
    if (ui::idle()) MsgWaitForMultipleObjects(0, nullptr, FALSE, 10, QS_ALLINPUT);
    else { paint(w); if (FAILED(DwmFlush())) Sleep(8); }
  }
  snd::stop(); gfx::shutdown();
}
int WINAPI wWinMain(HINSTANCE inst, HINSTANCE, PWSTR, int) {
  try { run(inst); return 0; }
  catch (const std::exception& e) { snd::stop(); MessageBoxA(nullptr, e.what(), "TARIKH", MB_ICONERROR); return 1; }
}
