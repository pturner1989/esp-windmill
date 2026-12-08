// Host tests for include/village_party.h.
#include "village_party.h"

#include <cstdio>
#include <cstdlib>

static int failures = 0;

static void check(bool ok, const char *what) {
  if (!ok) {
    std::printf("FAIL: %s\n", what);
    ++failures;
  }
}

static bool same(village_party::Rgb a, village_party::Rgb b) { return a.r == b.r && a.g == b.g && a.b == b.b; }

static bool near(double a, double b, double tol) { return a - b < tol && b - a < tol; }

int main() {
  using namespace village_party;

  // One palette colour per bar, passed one place along each bar.
  check(same(colour(1.5, 0), kPalette[0]), "the cottage holds the first colour through bar 0");
  check(same(colour(5.0, 0), kPalette[1]), "the cottage has switched colour in bar 1");
  check(same(colour(5.0, 1), kPalette[2]), "the pub is one colour ahead of the cottage");
  check(same(colour(9.0, 0), colour(5.0, 1)), "the colours pass one place along each bar");
  check(same(colour(-0.5, 0), kPalette[kColours - 1]), "before zero the colours wrap round");
  for (int bar = -3; bar < 12; ++bar)
    for (int place = 0; place < 9; ++place)
      check(!same(colour(bar * 4 + 2.0, place), colour(bar * 4 + 2.0, place + 1)), "neighbours never share a colour");

  // No flashing: between switches each colour holds exactly, at full level.
  for (double b = kSwitchBeats; b < 4.0; b += 0.01) check(same(colour(b, 3), kPalette[3]), "a colour holds steady all bar");
  for (int place = 0; place < 10; ++place) {
    const Rgb c = colour(2.0, place);
    check(c.r == 255 || c.g == 210 || c.b == 255, "every colour is at its full level");
  }

  // The switch is short and soft.
  check(same(colour(4.0, 0), kPalette[0]), "a bar starts in the last bar's colour");
  check(same(colour(4.0 + kSwitchBeats, 0), kPalette[1]), "the switch is done after a quarter beat");
  const Rgb mid = colour(4.0 + kSwitchBeats / 2, 0);
  check(near(mid.r, (kPalette[0].r + kPalette[1].r) / 2.0, 1.0) && near(mid.g, (kPalette[0].g + kPalette[1].g) / 2.0, 1.0),
        "half way through the switch is half way between the colours");
  for (double b = 3.99; b < 4.3; b += 0.002) {
    const Rgb x = colour(b, 2), y = colour(b + 0.002, 2);
    check(near(x.r, y.r, 12) && near(x.g, y.g, 12) && near(x.b, y.b, 12), "a switch never jumps");
  }

  // Time to beats: at 120 bpm a bar is 2 s.
  check(near(beats(2.0, 120.0f), 4.0, 1e-9), "two seconds is a bar at 120 bpm");
  check(same(pixel(2.5, 120.0f, 0), kPalette[1]), "the pixel follows the clock and the tempo");

  if (failures != 0) return EXIT_FAILURE;
  std::printf("village_party_test: all checks passed\n");
  return EXIT_SUCCESS;
}
