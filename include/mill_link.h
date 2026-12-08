// Village link maths (packages/mill_link.yaml on the mill and
// village/mill_link_hub.yaml on the hub), with no ESPHome dependency so
// tests/mill_link_test.cpp can run it on the host.
#pragma once

#include <cmath>

namespace mill_link {

// Village modes, as the hub's "Village Mode" options in order.
constexpr int kModeOff = 0;
constexpr int kModeEvening = 1;
constexpr int kModeDisco = 2;
constexpr int kModeWave = 3;
constexpr int kModeSnowy = 4;
constexpr int kModeLast = kModeSnowy;

// The sails' speed in rpm for each village mode: they turn in every mode but
// Off, slowest in Snowy Night and fastest in Disco. A whole or half rpm, as
// the mill's "Sail Speed" steps. 0 for Off or no mode.
inline float sail_speed(int mode) {
  switch (mode) {
    case kModeEvening: return 4.0f;
    case kModeDisco: return 7.0f;
    case kModeWave: return 5.5f;
    case kModeSnowy: return 2.0f;
    default: return 0.0f;
  }
}

// The village mode to follow for a received value x, or -1 when x is no mode
// or the mode already followed. A new mode becomes `last`. `last` starts at
// -1, so the first mode after a restart is new.
inline int new_mode(float x, int &last) {
  if (std::isnan(x)) return -1;
  const long mode = std::lround(x);
  if (mode < 0 || mode > kModeLast || mode == last) return -1;
  last = static_cast<int>(mode);
  return last;
}

// A command from the hub's mill controls is one number: a count of presses
// times kValues, plus the value (0 to kValues - 1). The hub counts from 1, so
// 0 means no press since the hub started. The mill acts on a value only when
// the count changes, so a control set again on the mill or in HA stays as it
// is until the next press on the hub. The count stays below kSeqLimit, so the
// number stays exact as a float.
constexpr int kValues = 32;
constexpr int kSeqLimit = 500000;

// The hub's next command for value v: counts the press in `seq` (which starts
// at 0) and returns the number to send.
inline float encode(int &seq, int v) {
  seq = seq % (kSeqLimit - 1) + 1;
  return static_cast<float>(seq * kValues + v);
}

// The value the mill acts on for a received command x, or -1 when there is
// nothing to do. `last` is the last count seen; it starts at -1. The first
// command after a mill restart only sets `last`, so an old press is not
// acted on again. A count of 0 (the hub restarted) only sets `last`.
inline int new_command(float x, int &last) {
  if (std::isnan(x)) return -1;
  const long n = std::lround(x);
  if (n < 0) return -1;
  const int seq = static_cast<int>(n / kValues);
  const int value = static_cast<int>(n % kValues);
  const bool act = last >= 0 && seq != last && seq != 0;
  last = seq;
  return act ? value : -1;
}

}  // namespace mill_link
