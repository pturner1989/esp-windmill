// The village "Wave" maths, shared by the hub (village/hub.yaml) and the mill
// (packages/mill_lights.yaml), with no ESPHome dependency so
// tests/village_wave_test.cpp can run it on the host.
//
// A wave of colour travels through ten places: the hub's six pixels (cottage
// 0, pub 1, bakery 2, post office 3, and the tree's two uplighters 4 and 5),
// then the mill's four pixels (6 to 9). Each place goes once round the colour
// wheel every kPeriodS seconds, and each place shows the colour the place
// before it showed kPeriodS / kPlaces seconds earlier, so the whole wheel is
// spread across the village at once and moves along it. Both devices read the
// same wall clock (SNTP), so the wave runs on from the hub's tree into the
// mill.
#pragma once

#include <cmath>
#include <cstdint>

namespace village_wave {

// Seconds for one trip round the colour wheel. 86400 is a whole number of
// periods, so the wave runs on smoothly through midnight.
constexpr double kPeriodS = 20.0;
// Places in the wave: six on the hub, four on the mill.
constexpr int kPlaces = 10;

struct Rgb {
  uint8_t r, g, b;
};

// The hue (0 to 1) of `place` at `t` seconds past midnight.
inline double hue(double t, int place) {
  const double h = t / kPeriodS - static_cast<double>(place) / kPlaces;
  return h - std::floor(h);
}

// A fully saturated, full value colour for a hue from 0 to 1: red at 0, green
// at 1/3, blue at 2/3.
inline Rgb colour(double hue) {
  const double h = (hue - std::floor(hue)) * 6.0;
  const int sector = static_cast<int>(h) % 6;
  const double f = h - std::floor(h);
  const auto level = [](double v) { return static_cast<uint8_t>(std::lround(v * 255.0)); };
  const uint8_t up = level(f), down = level(1.0 - f);
  switch (sector) {
    case 0: return {255, up, 0};
    case 1: return {down, 255, 0};
    case 2: return {0, 255, up};
    case 3: return {0, down, 255};
    case 4: return {up, 0, 255};
    default: return {255, 0, down};
  }
}

}  // namespace village_wave
