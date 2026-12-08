// Host tests for include/mill_link.h.
#include "mill_link.h"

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

int main() {
  using namespace mill_link;
  int last = -1;
  check(new_mode(1.0f, last) == 1 && last == 1, "first mode after restart is followed");
  check(new_mode(1.0f, last) == -1 && last == 1, "same mode again is ignored");
  check(new_mode(2.0f, last) == 2 && last == 2, "change to disco is followed");
  check(new_mode(0.0f, last) == 0 && last == 0, "change to off is followed");
  check(new_mode(0.9999f, last) == 1 && last == 1, "value rounds to nearest mode");
  check(new_mode(3.0f, last) == kModeWave && last == 3, "change to wave is followed");
  check(new_mode(4.0f, last) == kModeSnowy && last == 4, "change to snowy night is followed");

  check(sail_speed(kModeOff) == 0.0f, "Off has no sail speed");
  for (int m = kModeEvening; m <= kModeLast; ++m) {
    const float s = sail_speed(m);
    check(s >= 1.0f && s <= 9.0f && s * 2.0f == static_cast<float>(static_cast<int>(s * 2.0f)),
          "every lit mode turns the sails at a Sail Speed step (1 to 9 rpm, in halves)");
  }
  check(sail_speed(kModeSnowy) < sail_speed(kModeEvening) && sail_speed(kModeEvening) < sail_speed(kModeWave) &&
            sail_speed(kModeWave) < sail_speed(kModeDisco),
        "Snowy Night is slowest, then Evening, Wave, and Disco fastest");
  check(sail_speed(-1) == 0.0f && sail_speed(9) == 0.0f, "no mode has no sail speed");
  check(new_mode(NAN, last) == -1 && last == 4, "NaN is ignored");
  check(new_mode(5.0f, last) == -1 && last == 4, "mode above the last is ignored");
  check(new_mode(-1.0f, last) == -1 && last == 4, "negative mode is ignored");

  int fresh = -1;
  check(new_mode(0.0f, fresh) == 0, "off is followed after restart");

  int seq = 0;
  const float first = encode(seq, 1);
  check(seq == 1 && first == 1.0f * kValues + 1, "the hub's first press counts 1");
  const float second = encode(seq, 1);
  check(seq == 2 && second == 2.0f * kValues + 1, "each press counts one more, same value or not");
  int wrap = kSeqLimit - 1;
  encode(wrap, 0);
  check(wrap == 1, "the count wraps to 1, never 0");
  const float top = encode(wrap = kSeqLimit - 2, kValues - 1);
  check(top == static_cast<float>((kSeqLimit - 1) * kValues + kValues - 1), "the largest command is exact as a float");

  int seen = -1;
  check(new_command(first, seen) == -1 && seen == 1, "the first command after a mill restart is not acted on");
  check(new_command(first, seen) == -1, "the same command again is ignored");
  check(new_command(second, seen) == 1 && seen == 2, "a new press is acted on, even with the same value");
  check(new_command(3.0f * kValues + 18, seen) == 18, "the value comes back out");
  check(new_command(0.0f * kValues + 1, seen) == -1 && seen == 0, "a count of 0 (hub restart) is not acted on");
  check(new_command(1.0f * kValues + 0, seen) == 0 && seen == 1, "the hub's first press after its restart is acted on");
  check(new_command(NAN, seen) == -1 && seen == 1, "NaN is ignored");
  check(new_command(-5.0f, seen) == -1 && seen == 1, "a negative number is ignored");

  if (failures != 0) return EXIT_FAILURE;
  std::printf("mill_link_test: all checks passed\n");
  return EXIT_SUCCESS;
}
