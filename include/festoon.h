// The festoon string's maths, with no ESPHome dependency so
// tests/festoon_test.cpp can run it on the host. village/festoon.yaml drives
// the string through include/festoon_esphome.h.
//
// The string is two wires with two groups of LEDs across them, wired in
// opposite directions: current one way lights group A, the other way group B.
// The hub drives each wire from a GPIO with PWM, B's pulse starting half a
// period after A's. While each duty stays at kMaxDuty (half) or below the two
// pulses never overlap, so each group's brightness is its own duty.
#pragma once

#include <cmath>

namespace festoon {

// Each group's share of the PWM period at full brightness.
constexpr float kMaxDuty = 0.5f;
// Seconds for Wave to cross from group A to group B and back.
constexpr double kWavePeriodS = 6.0;
// Seconds for one Breathe.
constexpr double kBreathePeriodS = 5.0;

constexpr double kPi = 3.14159265358979323846;

// Each group's level, 0 to 1, before the light's brightness and gamma.
struct Levels {
  float a, b;
};

inline float clamp01(float v) { return v < 0.0f ? 0.0f : (v > 1.0f ? 1.0f : v); }

inline double frac(double v) { return v - std::floor(v); }

// The PWM duty for a level the light has already gamma-corrected.
inline float duty(float level) { return kMaxDuty * clamp01(level); }

// The gamma-corrected level for an effect's level at the light's brightness.
inline float corrected(float level, float brightness, float gamma) {
  return std::pow(clamp01(level * brightness), gamma);
}

// Wave: the light crosses slowly from group A to group B and back.
inline Levels wave(double t) {
  const float a = static_cast<float>(0.5 + 0.5 * std::cos(2.0 * kPi * frac(t / kWavePeriodS)));
  return {a, 1.0f - a};
}

// The level of the group that is out in the Disco chase: a faint glow, so
// the path never goes dark.
constexpr float kChaseLow = 0.1f;

// How far group A is lit in the chase, 0 to 1, at `phase` beats: on for the
// first half of each beat and out for the second, with short soft edges.
inline float chase(double phase) {
  const double c = 0.5 + 2.5 * std::cos(2.0 * kPi * frac(phase));
  return static_cast<float>(c < 0.0 ? 0.0 : (c > 1.0 ? 1.0 : c));
}

// Disco: the two groups chase each other, A lit on the beat and B on the
// off-beat.
inline Levels disco(double t, float bpm) {
  const float a = chase(t * bpm / 60.0);
  return {kChaseLow + (1.0f - kChaseLow) * a, kChaseLow + (1.0f - kChaseLow) * (1.0f - a)};
}

// One group's shimmer: a gentle, uneven waver between 0.4 and 1.
inline float shimmer(double x) {
  return static_cast<float>(0.7 + 0.18 * std::sin(x) + 0.12 * std::sin(2.7 * x + 1.0));
}

// Twinkle: each group shimmers on its own, at its own pace.
inline Levels twinkle(double t) {
  // Reduce first, so the sines stay precise however long the hub has run.
  return {shimmer(2.0 * kPi * frac(t / 3.3)), shimmer(2.0 * kPi * frac(t / 2.7) + 4.0)};
}

// Breathe: both groups rise and fall together, never quite to dark.
inline Levels breathe(double t) {
  const float v = static_cast<float>(0.625 - 0.375 * std::cos(2.0 * kPi * frac(t / kBreathePeriodS)));
  return {v, v};
}

}  // namespace festoon
