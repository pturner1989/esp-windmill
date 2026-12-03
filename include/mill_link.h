// Village link maths (packages/mill_link.yaml), with no ESPHome dependency so
// tests/mill_link_test.cpp can run it on the host.
#pragma once

#include <cmath>

namespace mill_link {

// The village mode to follow for a received value x (0 off, 1 on, 2 disco),
// or -1 when x is no mode or the mode already followed. A new mode becomes
// `last`. `last` starts at -1, so the first mode after a restart is new.
inline int new_mode(float x, int &last) {
  if (std::isnan(x)) return -1;
  const long mode = std::lround(x);
  if (mode < 0 || mode > 2 || mode == last) return -1;
  last = static_cast<int>(mode);
  return last;
}

}  // namespace mill_link
