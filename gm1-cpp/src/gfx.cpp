#include "gfx.hpp"
#include <windows.h>
#include <objidl.h>
#include <gdiplus.h>
#include <shellapi.h>
#include <map>
#include <memory>
#include <unordered_map>
#include "state.hpp"

namespace gfx {
using namespace Gdiplus;

float W = 1280, H = 720;
bool dirty = true;
double now = 0;

static ULONG_PTR token;
static std::wstring folder;
static std::unique_ptr<Bitmap> surface;
static std::unique_ptr<Graphics> g;
static double S = 1;
static int quiet = 0;                     // > 0 — только измеряем
static std::vector<Zone> zones;
static std::vector<RectF> clips;          // вложенные области прокрутки
static float mx = -1, my = -1;
static int focus = -1;
static std::wstring headFace = L"Segoe UI", textFace = L"Segoe UI";

struct Scroll { float y = 0, to = 0, max = 0, view = 0; RectF r; };
static std::map<std::string, Scroll> scrolls;
static std::vector<std::string> shown;    // области, нарисованные в этом кадре
static std::string current, dragging;
static float dragFrom = 0, dragY = 0;

void init(const std::wstring& f) {
  folder = f;
  GdiplusStartupInput in;
  GdiplusStartup(&token, &in, nullptr);
  if (FontFamily(L"Bahnschrift").IsAvailable()) headFace = L"Bahnschrift";
}
void update(double ms) {
  now += ms;
  for (auto& [k, s] : scrolls) if (std::abs(s.to - s.y) > .3f) {
    s.y += (s.to - s.y) * float(1 - std::exp(-ms / 55));
    if (std::abs(s.to - s.y) <= .3f) s.y = s.to;
    dirty = true;
  }
}

/* ---------- шрифты ---------- */
struct Face { std::unique_ptr<Font> font; float asc, desc; std::unordered_map<std::wstring, float> widths; };
static std::map<std::tuple<float, bool, bool, bool>, Face> faces;
static const StringFormat& format() {
  static const auto f = [] {
    auto p = std::make_unique<StringFormat>(StringFormat::GenericTypographic());
    p->SetFormatFlags(p->GetFormatFlags() | StringFormatFlagsMeasureTrailingSpaces | StringFormatFlagsNoWrap | StringFormatFlagsNoClip);
    return p;
  }();
  return *f;
}
static Face& face(const Style& st) {
  Face& f = faces[{st.size, st.bold, st.head, st.strike}];
  if (!f.font) {
    FontFamily fam((st.head ? headFace : textFace).c_str());
    const int style = (st.bold ? FontStyleBold : 0) | (st.strike ? FontStyleStrikeout : 0);
    f.font = std::make_unique<Font>(&fam, st.size, style, UnitPixel);
    const float em = fam.GetEmHeight(style);
    f.asc = st.size * fam.GetCellAscent(style) / em; f.desc = st.size * fam.GetCellDescent(style) / em;
  }
  return f;
}
static float wordWidth(Face& f, const std::wstring& s) {
  auto [it, fresh] = f.widths.try_emplace(s, 0.f);
  if (fresh) { RectF r; g->MeasureString(s.c_str(), int(s.size()), f.font.get(), PointF(0, 0), &format(), &r); it->second = r.Width; }
  return it->second;
}
float width(const std::wstring& s, const Style& st) { return wordWidth(face(st), s); }

void shutdown() {
  faces.clear(); g.reset(); surface.reset();
  // снимки освобождаются вместе с процессом
}
void begin(uint32_t* px, int w, int h, double scale) {
  if (scale != S) { faces.clear(); S = scale; }
  surface = std::make_unique<Bitmap>(w, h, w * 4, PixelFormat32bppRGB, reinterpret_cast<BYTE*>(px));
  g = std::make_unique<Graphics>(surface.get());
  g->ScaleTransform(float(S), float(S));
  g->SetTextRenderingHint(TextRenderingHintClearTypeGridFit);
  g->SetSmoothingMode(SmoothingModeAntiAlias);
  g->SetPixelOffsetMode(PixelOffsetModeHalf);
  W = float(w / S); H = float(h / S);
  zones.clear(); shown.clear(); clips.clear(); quiet = 0;
}
void end() {
  if (focus >= int(zones.size())) focus = -1;
  if (focus >= 0) { const Zone& z = zones[focus]; border(z.x - 3, z.y - 3, z.w + 6, z.h + 6, 3, PORTAL); }
  g->Flush(FlushIntentionSync);
  g.reset(); surface.reset();
}
bool measuring() { return quiet > 0; }
float measure(const std::function<float()>& f) { quiet++; const float h = f(); quiet--; return h; }

/* ---------- фигуры ---------- */
void fill(float x, float y, float w, float h, Col c) {
  if (quiet || !(c >> 24)) return;
  g->SetSmoothingMode(SmoothingModeNone);
  SolidBrush b{Color(c)}; g->FillRectangle(&b, x, y, w, h);
  g->SetSmoothingMode(SmoothingModeAntiAlias);
}
void border(float x, float y, float w, float h, float t, Col c) {
  fill(x, y, w, t, c); fill(x, y + h - t, w, t, c); fill(x, y + t, t, h - 2 * t, c); fill(x + w - t, y + t, t, h - 2 * t, c);
}
void disc(float cx, float cy, float r, Col c) { if (quiet) return; SolidBrush b{Color(c)}; g->FillEllipse(&b, cx - r, cy - r, 2 * r, 2 * r); }
void gradient(float x, float y, float w, float h, const std::vector<std::pair<float, Col>>& st) {
  if (quiet) return;
  g->SetSmoothingMode(SmoothingModeNone);
  for (size_t i = 0; i + 1 < st.size(); i++) {
    const float a = y + h * st[i].first, b = y + h * st[i + 1].first;
    if (b - a < .01f) continue;
    LinearGradientBrush br(RectF(x, a - 1, w, b - a + 2), Color(st[i].second), Color(st[i + 1].second), LinearGradientModeVertical);
    g->FillRectangle(&br, x, a, w, b - a);
  }
  g->SetSmoothingMode(SmoothingModeAntiAlias);
}
void pixels(const Canvas& c, float x, float y, float w, float h) {
  if (quiet) return;
  Bitmap b(c.w, c.h, c.w * 4, PixelFormat32bppARGB, reinterpret_cast<BYTE*>(const_cast<Col*>(c.px.data())));
  g->SetInterpolationMode(InterpolationModeNearestNeighbor);
  g->DrawImage(&b, RectF(x, y, w, h), 0, 0, float(c.w), float(c.h), UnitPixel);
}

/* ---------- текст ---------- */
float text(const std::vector<Run>& runs, float x, float y, float w, Align al, int limit) {
  struct Word { const Run* run; Face* f; std::wstring s; float w, gap; bool glue; };
  std::vector<Word> line; float used = 0, cy = y; int count = 0; const Run* lastLink = nullptr;
  auto flush = [&] {
    if (line.empty()) return;
    float size = 0, lh = 0, asc = 0, desc = 0;
    for (auto& q : line) if (q.run->st.size > size) { size = q.run->st.size; lh = size * q.run->st.lh; asc = q.f->asc; desc = q.f->desc; }
    const bool seen = !quiet && (clips.empty() || (cy + lh > clips.back().Y && cy < clips.back().Y + clips.back().Height));
    if (seen) {
      float cx = x + (al == Center ? (w - used) / 2 : al == Right ? w - used : 0);
      const float base = cy + (lh - asc - desc) / 2 + asc;
      for (size_t i = 0; i < line.size();) {
        /* слова одного стиля рисуются одной строкой: так пробелы получаются ровными */
        const Word& q = line[i]; std::wstring t = q.s; float ww = q.w; cx += q.gap;
        for (i++; i < line.size() && line[i].run == q.run; i++) { if (!line[i].glue) t += L' '; t += line[i].s; ww += line[i].gap + line[i].w; }
        if (limit >= 0) { const int left = std::max(0, limit - count); count += int(t.size()) + 1; if (int(t.size()) > left) t.resize(left); }
        SolidBrush b{Color(q.run->st.color)};
        if (!t.empty()) g->DrawString(t.c_str(), int(t.size()), q.f->font.get(), PointF(cx, base - q.f->asc), &format(), &b);
        if (!q.run->url.empty()) {
          fill(cx, base + 2, ww, 1, q.run->st.color);
          zone({cx - 1, cy, ww + 2, lh, [u = q.run->url] { ShellExecuteW(nullptr, L"open", u.c_str(), nullptr, nullptr, SW_SHOWNORMAL); }, false, false, lastLink != q.run});
          lastLink = q.run;
        }
        cx += ww;
      }
    }
    cy += lh; line.clear(); used = 0;
  };
  bool space = false;
  for (auto& r : runs) {
    Face& f = face(r.st);
    const float sp = wordWidth(f, L" ");
    size_t i = 0;
    while (i < r.text.size()) {
      if (r.text[i] == L' ') { space = true; i++; continue; }
      size_t j = r.text.find(L' ', i); if (j == std::wstring::npos) j = r.text.size();
      std::wstring s = r.text.substr(i, j - i);
      const float ww = wordWidth(f, s);
      float gap = line.empty() || !space ? 0 : line.back().run == &r ? sp : sp + r.st.size * .12f;  // между разными стилями чуть шире
      if (!line.empty() && space && used + gap + ww > w + .5f) { flush(); gap = 0; }
      line.push_back({&r, &f, std::move(s), ww, gap, !space}); used += gap + ww;
      space = false; i = j;
    }
  }
  flush();
  return cy - y;
}
float text(const std::wstring& s, const Style& st, float x, float y, float w, Align al) { return text({{s, st, L""}}, x, y, w, al); }

/* ---------- снимки ---------- */
static Image* source(const std::string& id) {
  static auto& cache = *new std::map<std::string, std::unique_ptr<Image>>;  // живёт до конца процесса: GDI+ нельзя закрывать раньше
  auto& im = cache[id];
  if (!im) {
    std::wstring f = folder + L"\\" + D::photo(id).file;
    for (auto& c : f) if (c == L'/') c = L'\\';
    im = std::make_unique<Image>(f.c_str());
  }
  return im->GetLastStatus() == Ok ? im.get() : nullptr;
}
float aspect(const std::string& id) {
  if (!D::photo(id).file) return 520.f / 900;
  Image* im = source(id);
  return im && im->GetWidth() ? float(im->GetHeight()) / im->GetWidth() : .66f;
}
void photo(const std::string& id, float x, float y, float w, float h, Fit fit) {
  if (quiet || w < 1 || h < 1) return;
  if (!D::photo(id).file) { const float k = std::min(w, h * 900 / 520); map(x + (w - k) / 2, y + (h - k * 520 / 900) / 2, k); return; }
  Image* im = source(id);
  if (!im) { text(game::T(D::photo(id).title), {14, SAND}, x + 8, y + 8, w - 16); return; }  // файл снимка удалён
  const float iw = float(im->GetWidth()), ih = float(im->GetHeight()), k = fit == Cover ? std::max(w / iw, h / ih) : std::min(w / iw, h / ih);
  const float dw = fit == Cover ? w : iw * k, dh = fit == Cover ? h : ih * k;
  const int pw = std::max(1, int(dw * S + .5)), ph = std::max(1, int(dh * S + .5));
  static auto& cache = *new std::map<std::tuple<std::string, int, int>, std::unique_ptr<Bitmap>>;
  if (cache.size() > 60) cache.clear();
  auto& b = cache[{id, pw, ph}];
  if (!b) {
    b = std::make_unique<Bitmap>(pw, ph, PixelFormat32bppRGB);
    Graphics q(b.get()); q.SetInterpolationMode(InterpolationModeHighQualityBicubic); q.SetPixelOffsetMode(PixelOffsetModeHalf);
    const float sw = dw / k, sh = dh / k;
    ImageAttributes wrap; wrap.SetWrapMode(WrapModeTileFlipXY);  // без светлой каймы по краям
    q.DrawImage(im, RectF(0, 0, float(pw), float(ph)), (iw - sw) / 2, (ih - sh) / 2, sw, sh, UnitPixel, &wrap);
  }
  g->SetInterpolationMode(InterpolationModeNearestNeighbor);
  g->DrawImage(b.get(), RectF(x + (w - dw) / 2, y + (h - dh) / 2, dw, dh), 0, 0, float(pw), float(ph), UnitPixel);
}

void map(float x, float y, float w) {
  if (quiet) return;
  auto X = [](double l) { return float((l - 45) * 20); };
  auto Y = [](double b) { return float((52 - b) * 32); };
  using Pts = std::vector<std::pair<double, double>>;
  auto pts = [&](const Pts& p) { std::vector<PointF> v; for (auto& [a, b] : p) v.emplace_back(X(a), Y(b)); return v; };
  const GraphicsState st = g->Save();
  g->TranslateTransform(x, y); g->ScaleTransform(w / 900, w / 900);
  g->SetClip(RectF(0, 0, 900, 520), CombineModeIntersect);
  g->SetTextRenderingHint(TextRenderingHintAntiAlias);
  SolidBrush land{Color("#e2cf9f"_c)}; g->FillRectangle(&land, 0, 0, 900, 520);
  auto area = [&](double l, double b, float rx, float ry, Col c) { SolidBrush q{Color(c)}; g->FillEllipse(&q, X(l) - rx, Y(b) - ry, rx * 2, ry * 2); };
  area(62, 43.4, 112, 66, alpha("#a63d2f"_c, .24)); area(73.5, 43, 135, 62, alpha("#c98a1e"_c, .32)); area(55, 36.4, 190, 46, alpha("#5b4a6a"_c, .22));
  SolidBrush sea{Color("#5d9aa5"_c)}; Pen river{Color("#3b8496"_c), 5}; river.SetLineJoin(LineJoinRound);
  for (auto& p : std::vector<Pts>{{{47, 45}, {50, 46.8}, {53, 46.6}, {53, 45}, {50.5, 44.5}, {52, 42.5}, {54, 41.5}, {53.5, 39}, {54, 37}, {51, 36.7}, {49, 38}, {49.5, 40.5}, {47.6, 43}},
                                  {{58.3, 44}, {58.6, 46}, {60.5, 46.7}, {61.7, 46}, {60.6, 44.2}}, {{73.6, 45.2}, {74.5, 46.6}, {77, 46.9}, {79.2, 46.6}, {77, 46.2}, {75, 45.9}, {74.2, 44.9}}}) { auto v = pts(p); g->FillPolygon(&sea, v.data(), int(v.size())); }
  for (auto& p : std::vector<Pts>{{{77, 41.4}, {72, 40.9}, {69, 40.6}, {67.6, 43}, {65.5, 44.8}, {61.6, 46}}, {{71, 37}, {66.5, 37.4}, {62.8, 39.6}, {60, 42}, {59.2, 44}}, {{81, 43.8}, {78, 43.9}, {75.4, 45}}}) { auto v = pts(p); g->DrawLines(&river, v.data(), int(v.size())); }
  auto label = [&](float px, float py, const char* key, float size, int style, Col c, Align al) {
    FontFamily fam(textFace.c_str()); Font f(&fam, size, style, UnitPixel); const std::wstring s = game::U(key); RectF r;
    g->MeasureString(s.c_str(), -1, &f, PointF(0, 0), &format(), &r);
    SolidBrush b{Color(c)};
    g->DrawString(s.c_str(), -1, &f, PointF(px - (al == Center ? r.Width / 2 : al == Right ? r.Width : 0), py - size * fam.GetCellAscent(style) / fam.GetEmHeight(style)), &format(), &b);
  };
  struct L { double l, b; const char* k; Align al; };
  for (auto& q : std::vector<L>{{50.6, 43.4, "m_casp", Center}, {59.7, 47.2, "m_aral", Center}, {76.5, 47.5, "m_balk", Center}, {64, 46, "m_syr", Left}, {61.3, 39.1, "m_amu", Right}}) label(X(q.l), Y(q.b), q.k, 17, FontStyleItalic, "#1d5361"_c, q.al);
  for (auto& q : std::vector<L>{{62.2, 43.4, "m_mass", Center}, {72.2, 42.2, "m_tig", Center}, {55, 36.2, "m_per", Center}}) label(X(q.l), Y(q.b), q.k, 21, FontStyleBold, INK, q.al);
  for (auto& q : std::vector<L>{{66.6, 43.9, "m_ara", Center}, {63.4, 41, "m_ara", Center}}) label(X(q.l), Y(q.b), q.k, 17, FontStyleBold, MADDER, q.al);
  struct Dot { double l, b; const char* k; Align al; float dy; };
  SolidBrush red{Color(MADDER)};
  for (auto& q : std::vector<Dot>{{77.45, 43.35, "m_iss", Left, 16}, {78.3, 44, "m_bes", Left, -4}, {75.5, 43.8, "m_tam", Right, -4}, {84.3, 47.2, "m_shi", Right, 5}, {86.4, 49.4, "m_ber", Right, 5}}) {
    g->FillEllipse(&red, X(q.l) - 5, Y(q.b) - 5, 10.f, 10.f);
    label(X(q.l) + (q.al == Right ? -10 : 10), Y(q.b) + q.dy, q.k, 17, FontStyleRegular, INK, q.al);
  }
  label(880, 504, "m_note", 14, FontStyleRegular, INK2, Right);
  g->Restore(st);
}

/* ---------- зоны нажатия ---------- */
static bool inside(float px, float py, float x, float y, float w, float h) { return px >= x && py >= y && px < x + w && py < y + h; }
static bool visible(float x, float y, float w, float h) {
  if (clips.empty()) return true;
  const RectF& c = clips.back(); return x < c.X + c.Width && x + w > c.X && y < c.Y + c.Height && y + h > c.Y;
}
struct Extra { RectF clip; bool clipped; std::string scroll; };
static std::vector<Extra> extra;  // по одному на зону
void zone(Zone z) {
  if (quiet) return;
  if (zones.empty()) extra.clear();
  extra.push_back({clips.empty() ? RectF() : clips.back(), !clips.empty(), current});
  zones.push_back(std::move(z));
}
static bool hit(size_t i) {
  const Zone& z = zones[i]; const Extra& e = extra[i];
  return inside(mx, my, z.x, z.y, z.w, z.h) && (!e.clipped || inside(mx, my, e.clip.X, e.clip.Y, e.clip.Width, e.clip.Height));
}
bool hovered(float x, float y, float w, float h) {
  if (quiet || !visible(x, y, w, h) || !inside(mx, my, x, y, w, h)) return false;
  return clips.empty() || inside(mx, my, clips.back().X, clips.back().Y, clips.back().Width, clips.back().Height);
}
void dropZones() { zones.clear(); shown.clear(); }
bool pointing() { for (size_t i = 0; i < zones.size(); i++) if (hit(i)) return true; return false; }
void resetFocus() { focus = -1; dirty = true; }

/* ---------- кнопки ---------- */
static const Style LABEL{16, INK, true, true};
float buttonW(const std::wstring& s) { return std::max(44.f, width(s, LABEL) + 35); }
float button(const std::wstring& label, float x, float y, const Fn& fn, const Btn& b) {
  const float w = b.w ? b.w : buttonW(label), h = 44;
  if (quiet) return w;
  const bool hot = !b.off && hovered(x, y, w, h);
  Style st = LABEL; if (b.look == Main) st.color = CREAM; if (b.look == Danger) st.color = MADDER;
  if (b.off) st.color = alpha(st.color, .5);
  if (b.look == Plain || b.look == Main) {
    const Col c = b.look == Main ? MADDER : FELT2;
    fill(x, y, w, h, b.off ? alpha(c, .45) : c);
    if (hot) fill(x, y, w, h, alpha("#ffffff"_c, .14));
    fill(x, y + h - 4, w, 4, alpha(INK, b.off ? .1 : .2));
  } else { if (hot) fill(x, y, w, h, alpha(INK, .08)); border(x, y, w, h, 2, b.look == Danger ? MADDER : INK2); }
  text(label, st, x - 20, y + (h - st.size * st.lh) / 2 - 1, w + 40, Center);
  if (!b.off) zone({x, y, w, h, fn, false, b.primary || b.look == Main});
  return w;
}
float buttons(const std::vector<Item>& v, float x, float y, float w, Align al) {
  size_t i = 0; float cy = y;
  while (i < v.size()) {
    size_t j = i; float used = 0;
    while (j < v.size()) { const float bw = buttonW(v[j].label) + (j > i ? 10 : 0); if (j > i && used + bw > w) break; used += bw; j++; }
    float cx = x + (al == Right ? w - used : al == Center ? (w - used) / 2 : 0);
    for (; i < j; i++) cx += button(v[i].label, cx, cy, v[i].fn, v[i].b) + 10;
    cy += 54;
  }
  return v.empty() ? 0 : cy - y - 10;
}
float segment(const std::vector<std::pair<std::wstring, bool>>& v, const std::function<void(int)>& pick, float x, float y, Col back) {
  const Style st{16, back == alpha(INK, .16) ? INK : SAND, true};
  float w = 4; for (auto& q : v) w += width(q.first, st) + 33;
  fill(x, y, w, 48, back);
  float cx = x + 4;
  for (size_t i = 0; i < v.size(); i++) {
    const float bw = width(v[i].first, st) + 29;
    if (v[i].second) fill(cx, y + 4, bw, 40, GOLD); else if (hovered(cx, y + 4, bw, 40)) fill(cx, y + 4, bw, 40, alpha(GOLD, .25));
    Style q = st; if (v[i].second) q.color = INK;
    text(v[i].first, q, cx - 10, y + 12, bw + 20, Center);
    zone({cx, y + 4, bw, 40, [pick, i] { pick(int(i)); }});
    cx += bw + 4;
  }
  return w;
}

/* ---------- прокрутка ---------- */
void scroll(const std::string& key, float x, float y, float w, float h, const Block& body, float padX, float padY) {
  if (quiet) return;
  Scroll& s = scrolls[key];
  s.r = RectF(x, y, w, h); s.view = h; shown.push_back(key);
  const GraphicsState st = g->Save(); g->SetClip(s.r, CombineModeIntersect);
  clips.push_back(s.r); const std::string was = current; current = key;
  const float content = body(x + padX, y + padY - s.y, w - 2 * padX) + 2 * padY;
  current = was; clips.pop_back(); g->Restore(st);
  s.max = std::max(0.f, content - h);
  if (s.to > s.max) { s.to = s.max; dirty = true; }
  if (s.max > 1) {
    const float len = std::max(36.f, h * h / content), ty = y + (h - len) * std::min(1.f, s.y / s.max);
    const bool hot = dragging == key || inside(mx, my, x + w - 14, y, 14, h);
    fill(x + w - (hot ? 10 : 7), ty + 2, hot ? 8 : 5, len - 4, alpha(INK2, hot ? .85 : .5));
  }
}
void scrollTo(const std::string& key, float y) { Scroll& s = scrolls[key]; s.y = s.to = std::max(0.f, y); dirty = true; }
static Scroll* scrollUnder() {
  for (size_t i = shown.size(); i--;) { Scroll& s = scrolls[shown[i]]; if (inside(mx, my, s.r.X, s.r.Y, s.r.Width, s.r.Height)) return &s; }
  return nullptr;
}
static void by(Scroll& s, float d) { s.to = std::clamp(s.to + d, 0.f, s.max); dirty = true; }
void wheel(double t) { if (Scroll* s = scrollUnder()) by(*s, float(-t * 90)); else if (!shown.empty()) by(scrolls[shown.back()], float(-t * 90)); }
bool page(double part) { if (shown.empty()) return false; Scroll& s = scrolls[shown.back()]; by(s, float(part * s.view)); return true; }

/* ---------- события ---------- */
void mouseMove(double x, double y) {
  mx = float(x / S); my = float(y / S);
  if (!dragging.empty()) { Scroll& s = scrolls[dragging]; const float len = std::max(36.f, s.view * s.view / (s.view + s.max)); s.y = s.to = std::clamp(dragFrom + (my - dragY) * s.max / std::max(1.f, s.view - len), 0.f, s.max); }
  dirty = true;
}
bool mouseDown() {
  if (focus >= 0) resetFocus();
  for (size_t i = shown.size(); i--;) {
    const std::string key = shown[i]; Scroll& s = scrolls[key];
    if (s.max > 1 && inside(mx, my, s.r.X + s.r.Width - 14, s.r.Y, 14, s.r.Height)) { dragging = key; dragFrom = s.y; dragY = my; dirty = true; return true; }
  }
  for (size_t i = zones.size(); i--;) if (hit(i)) { const Fn f = zones[i].fn; dirty = true; f(); return true; }
  return false;
}
void mouseUp() { if (!dragging.empty()) { dragging.clear(); dirty = true; } }
bool tab(bool back) {
  if (zones.empty()) return false;
  const int n = int(zones.size());
  int i = focus;
  for (int k = 0; k < n; k++) { i = focus < 0 && k == 0 ? (back ? n - 1 : 0) : (i + (back ? n - 1 : 1)) % n; if (zones[i].tab) break; }
  focus = i; dirty = true;
  const Extra& e = extra[focus]; const Zone& z = zones[focus];
  if (!e.scroll.empty()) { Scroll& s = scrolls[e.scroll]; if (z.y < s.r.Y + 8) by(s, z.y - s.r.Y - 20); else if (z.y + z.h > s.r.Y + s.view - 8) by(s, z.y + z.h - s.r.Y - s.view + 20); }
  return true;
}
bool activate() {
  int i = focus;
  if (i < 0) for (size_t k = 0; k < zones.size(); k++) if (zones[k].primary) { i = int(k); break; }
  if (i < 0 || i >= int(zones.size())) return false;
  const Fn f = zones[i].fn; dirty = true; f(); return true;
}
bool number(int n) {
  for (auto& z : zones) if (z.num && --n == 0) { const Fn f = z.fn; dirty = true; f(); return true; }
  return false;
}
}  // namespace gfx
