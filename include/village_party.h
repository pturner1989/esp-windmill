// The village's Disco, as a party: pure maths with no ESPHome dependency so
// tests/village_party_test.cpp can run it on the host. Each place's "Disco"
// effect on the hub (village/hub.yaml) and each mill light's "Party" effect
// (packages/mill_lights.yaml) calls it through include/village_party_esphome.h.
//
// No flashing: each place holds one festive colour at full level for a bar
// (four beats), then switches to the next, easing over a quarter of a beat so
// the change is soft. The colours pass one place along the village each bar,
// so neighbours always differ. Places are numbered as in village_wave.h:
// cottage 0, pub 1, snowman 2, firepit 3, the tree's two pixels 4 and 5, then
// the mill's door lamp 6, door glow 7, stone floor window 8 and bin floor
// window 9. Both devices read the same wall clock, so the hub and the mill
// switch together.
#pragma once

#include <cmath>
#include <cstdint>

namespace village_party {

constexpr int kBeatsPerBar = 4;
// How much of a beat a switch from one colour to the next takes.
constexpr double kSwitchBeats = 0.25;

struct Rgb {
  uint8_t r, g, b;
};

// Festive colours, in an order where each contrasts with the next.
constexpr Rgb kPalette[] = {
    {255, 18, 8},    // berry red
    {20, 210, 50},   // holly green
    {255, 150, 0},   // gold
    {150, 40, 255},  // violet
    {255, 40, 130},  // party pink
    {0, 170, 255},   // icy blue
};
constexpr int kColours = sizeof(kPalette) / sizeof(kPalette[0]);

inline int wrap(int64_t i) { return static_cast<int>(((i % kColours) + kColours) % kColours); }

// The palette colour of `place` in `bar`.
inline Rgb palette(int64_t bar, int place) { return kPalette[wrap(bar + place)]; }

// The place's colour `beats` beats in: the bar's colour, switched to from the
// last bar's over the bar's first kSwitchBeats.
inline Rgb colour(double beats, int place) {
  const auto bar = static_cast<int64_t>(std::floor(beats / kBeatsPerBar));
  const double into = beats - static_cast<double>(bar) * kBeatsPerBar;
  const Rgb to = palette(bar, place);
  if (into >= kSwitchBeats) return to;
  const Rgb from = palette(bar - 1, place);
  const double x = into / kSwitchBeats;
  const double s = x * x * (3.0 - 2.0 * x);  // smoothstep
  const auto mix = [s](uint8_t a, uint8_t b) {
    return static_cast<uint8_t>(std::lround(a + (static_cast<double>(b) - a) * s));
  };
  return {mix(from.r, to.r), mix(from.g, to.g), mix(from.b, to.b)};
}

// Beats since the clock's zero at `bpm`.
inline double beats(double t, float bpm) { return t * bpm / 60.0; }

// The colour of `place` `t` seconds in, before the light's brightness and
// gamma.
inline Rgb pixel(double t, float bpm, int place) { return colour(beats(t, bpm), place); }

}  // namespace village_party
