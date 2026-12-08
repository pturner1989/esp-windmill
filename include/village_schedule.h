// The village's mode cycling and daily schedule rules, with no ESPHome
// dependency so tests/village_schedule_test.cpp can run them on the host.
// village/schedule.yaml calls them.
//
// Modes are Village Mode positions, the numbers the mill also follows
// (include/mill_link.h): 0 Off, 1 Evening, 2 Disco, 3 Wave, 4 Snowy Night.
#pragma once

namespace village_schedule {

constexpr int kOff = 0;
constexpr int kEvening = 1;
constexpr int kDisco = 2;
constexpr int kWave = 3;
constexpr int kSnowyNight = 4;
constexpr int kLastMode = kSnowyNight;

// The mode after `current` in the cycle: Evening, Disco, Wave, Snowy Night,
// then Evening again, skipping Disco unless `include_disco`. From Off the
// cycle starts at Evening.
inline int next_cycle_mode(int current, bool include_disco) {
  int mode = (current < kEvening || current > kLastMode) ? kLastMode : current;
  for (int i = 0; i < kLastMode; ++i) {
    mode = mode % kLastMode + 1;
    if (mode != kDisco || include_disco) return mode;
  }
  return kEvening;
}

// Minutes past midnight for a time of day.
inline int minutes(int hour, int minute) { return hour * 60 + minute; }

// Whether `now` lies in the schedule's lit window, from `on` (included) to
// `off` (not included), all in minutes past midnight. A window whose off time
// is earlier than its on time runs on past midnight. Equal times mean no
// window.
inline bool in_window(int now, int on, int off) {
  if (on == off) return false;
  if (on < off) return now >= on && now < off;
  return now >= on || now < off;
}

}  // namespace village_schedule
