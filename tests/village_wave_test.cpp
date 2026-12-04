// Host tests for include/village_wave.h.
#include "village_wave.h"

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

static bool near(double a, double b) { return std::fabs(a - b) < 1e-9; }

static bool same(village_wave::Rgb c, int r, int g, int b) { return c.r == r && c.g == g && c.b == b; }

int main() {
  using namespace village_wave;
  check(near(hue(0.0, 0), 0.0), "cottage starts the wheel at midnight");
  check(near(hue(kPeriodS / 4, 0), 0.25), "a quarter period moves a quarter of the wheel");
  check(near(hue(kPeriodS, 0), 0.0), "one period goes once round the wheel");
  check(near(hue(0.0, 1), 0.9), "each place lags the one before it by a tenth of the wheel");
  check(near(hue(kPeriodS / kPlaces, 1), hue(0.0, 0)), "a place shows the previous place's colour a step later");
  check(near(hue(3.0, 6), hue(3.0 - 6 * kPeriodS / kPlaces, 0)), "the mill's first pixel follows on from the pond");
  check(near(hue(86400.0, 3), hue(0.0, 3)), "the wave is the same either side of midnight");
  for (int p = 0; p < kPlaces; ++p) {
    const double h = hue(12345.678, p);
    check(h >= 0.0 && h < 1.0, "hue stays between 0 and 1");
  }

  check(same(colour(0.0), 255, 0, 0), "hue 0 is red");
  check(same(colour(1.0 / 6), 255, 255, 0), "hue 1/6 is yellow");
  check(same(colour(1.0 / 3), 0, 255, 0), "hue 1/3 is green");
  check(same(colour(0.5), 0, 255, 255), "hue 1/2 is cyan");
  check(same(colour(2.0 / 3), 0, 0, 255), "hue 2/3 is blue");
  check(same(colour(5.0 / 6), 255, 0, 255), "hue 5/6 is magenta");
  check(same(colour(1.0), 255, 0, 0), "hue 1 wraps to red");
  check(same(colour(1.0 / 12), 255, 128, 0), "halfway from red to yellow is orange");

  if (failures != 0) return EXIT_FAILURE;
  std::printf("village_wave_test: all checks passed\n");
  return EXIT_SUCCESS;
}
