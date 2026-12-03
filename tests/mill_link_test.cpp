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
  int last = -1;
  check(mill_link::new_mode(1.0f, last) == 1 && last == 1, "first mode after restart is followed");
  check(mill_link::new_mode(1.0f, last) == -1 && last == 1, "same mode again is ignored");
  check(mill_link::new_mode(2.0f, last) == 2 && last == 2, "change to disco is followed");
  check(mill_link::new_mode(0.0f, last) == 0 && last == 0, "change to off is followed");
  check(mill_link::new_mode(0.9999f, last) == 1 && last == 1, "value rounds to nearest mode");
  check(mill_link::new_mode(NAN, last) == -1 && last == 1, "NaN is ignored");
  check(mill_link::new_mode(3.0f, last) == -1 && last == 1, "mode above 2 is ignored");
  check(mill_link::new_mode(-1.0f, last) == -1 && last == 1, "negative mode is ignored");

  int fresh = -1;
  check(mill_link::new_mode(0.0f, fresh) == 0, "off is followed after restart");

  if (failures != 0) return EXIT_FAILURE;
  std::printf("mill_link_test: all checks passed\n");
  return EXIT_SUCCESS;
}
