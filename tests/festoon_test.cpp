// Host tests for include/festoon.h.
#include "festoon.h"

#include <cmath>
#include <cstdio>
#include <cstdlib>

static int failures = 0;

static void check(bool ok, const char *what) {
  if (!ok) {
    std::printf("FAIL: %s\n", what);
    ++failures;
  }
}

static bool near(double a, double b) { return std::fabs(a - b) < 1e-5; }

static bool in_range(festoon::Levels l, float lo, float hi) {
  return l.a >= lo && l.a <= hi && l.b >= lo && l.b <= hi;
}

int main() {
  using namespace festoon;

  check(near(duty(0.0f), 0.0), "off is no duty");
  check(near(duty(1.0f), kMaxDuty), "full is half the period");
  check(near(duty(2.0f), kMaxDuty), "duty never passes half, so the two pulses never overlap");
  check(near(duty(-1.0f), 0.0), "duty never goes below zero");
  check(duty(1.0f) + duty(1.0f) <= 1.0f, "both groups at full fit in one period");

  check(near(corrected(1.0f, 1.0f, 2.8f), 1.0), "full level at full brightness stays full");
  check(near(corrected(1.0f, 0.5f, 1.0f), 0.5), "brightness scales the level");
  check(near(corrected(0.5f, 1.0f, 2.0f), 0.25), "gamma applies after brightness");

  check(near(wave(0.0).a, 1.0) && near(wave(0.0).b, 0.0), "Wave starts on group A");
  check(near(wave(kWavePeriodS / 2).a, 0.0) && near(wave(kWavePeriodS / 2).b, 1.0), "Wave crosses to group B halfway");
  check(near(wave(kWavePeriodS).a, 1.0), "Wave returns to group A after one period");
  for (double t = 0.0; t < 20.0; t += 0.37) {
    const Levels l = wave(t);
    check(near(l.a + l.b, 1.0), "Wave keeps the total light steady");
  }

  check(near(disco(0.0, 120.0f).a, 1.0), "Disco group A is full on the beat");
  check(near(disco(0.0, 120.0f).b, pulse(0.5)), "Disco group B is half way through its pulse on the beat");
  check(near(disco(0.25, 120.0f).b, 1.0), "Disco group B is full on the off-beat (120 bpm)");
  check(near(pulse(0.999999), 0.12), "the pulse fades to a glow, not to dark");

  for (double t = 0.0; t < 60.0; t += 0.05) {
    check(in_range(twinkle(t), 0.39f, 1.0f), "Twinkle stays between 0.4 and 1");
    check(in_range(breathe(t), 0.249f, 1.0f), "Breathe stays between 0.25 and 1");
  }
  check(!near(twinkle(1.0).a, twinkle(1.0).b), "Twinkle's groups shimmer independently");
  check(near(breathe(0.0).a, 0.25) && near(breathe(kBreathePeriodS / 2).a, 1.0), "Breathe rises from 0.25 to full");

  // Weeks after boot the effects still move smoothly.
  const double later = 40.0 * 86400.0;
  check(!near(twinkle(later).a, twinkle(later + 0.02).a), "Twinkle still moves weeks after boot");
  check(std::fabs(wave(later).a - wave(later + 0.02).a) < 0.05, "Wave still changes smoothly weeks after boot");

  if (failures != 0) return EXIT_FAILURE;
  std::printf("festoon_test: all checks passed\n");
  return EXIT_SUCCESS;
}
