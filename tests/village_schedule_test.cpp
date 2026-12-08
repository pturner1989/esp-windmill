// Host tests for include/village_schedule.h.
#include "village_schedule.h"

#include <cstdio>
#include <cstdlib>

static int failures = 0;

static void check(bool ok, const char *what) {
  if (!ok) {
    std::printf("FAIL: %s\n", what);
    ++failures;
  }
}

int main() {
  using namespace village_schedule;

  check(next_cycle_mode(kOff, true) == kEvening, "the cycle starts at Evening from Off");
  check(next_cycle_mode(kEvening, true) == kDisco, "Evening is followed by Disco");
  check(next_cycle_mode(kDisco, true) == kWave, "Disco is followed by Wave");
  check(next_cycle_mode(kWave, true) == kSnowyNight, "Wave is followed by Snowy Night");
  check(next_cycle_mode(kSnowyNight, true) == kEvening, "Snowy Night goes back to Evening, never Off");

  check(next_cycle_mode(kEvening, false) == kWave, "without Disco, Evening is followed by Wave");
  check(next_cycle_mode(kDisco, false) == kWave, "without Disco, a cycle in Disco moves on to Wave");
  check(next_cycle_mode(kSnowyNight, false) == kEvening, "without Disco, Snowy Night goes back to Evening");
  check(next_cycle_mode(kOff, false) == kEvening, "without Disco, the cycle still starts at Evening");
  check(next_cycle_mode(-1, true) == kEvening && next_cycle_mode(9, true) == kEvening,
        "an unknown mode starts the cycle at Evening");
  for (int m = kOff; m <= kLastMode; ++m) {
    check(next_cycle_mode(m, false) != kDisco, "without Disco the cycle never picks Disco");
    check(next_cycle_mode(m, true) != kOff, "the cycle never picks Off");
  }

  check(minutes(0, 0) == 0 && minutes(16, 30) == 990, "minutes past midnight");

  const int on = minutes(16, 0), off = minutes(22, 30);
  check(!in_window(minutes(15, 59), on, off), "before the on time is outside");
  check(in_window(on, on, off), "the on time itself is inside");
  check(in_window(minutes(20, 0), on, off), "the evening is inside");
  check(!in_window(off, on, off), "the off time itself is outside");
  check(!in_window(minutes(23, 0), on, off), "after the off time is outside");

  const int late_on = minutes(18, 0), early_off = minutes(1, 0);
  check(in_window(minutes(23, 30), late_on, early_off), "a window past midnight includes late evening");
  check(in_window(minutes(0, 30), late_on, early_off), "a window past midnight includes after midnight");
  check(!in_window(minutes(1, 0), late_on, early_off), "a window past midnight ends at its off time");
  check(!in_window(minutes(12, 0), late_on, early_off), "a window past midnight excludes midday");

  check(!in_window(minutes(12, 0), on, on), "equal on and off times mean no window");

  if (failures != 0) return EXIT_FAILURE;
  std::printf("village_schedule_test: all checks passed\n");
  return EXIT_SUCCESS;
}
