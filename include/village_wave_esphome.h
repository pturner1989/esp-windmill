// Wave glue: connects village_wave.h to the clock and a light's pixel. The
// "Wave" effect of each place on the hub (village/hub.yaml) and each pixel on
// the mill (packages/mill_lights.yaml) calls render() with the place of its
// first pixel. It writes only the light's own pixels, each pixel the next
// place on, so the light's brightness, cap and gamma apply, with the white
// channel dark. The mill's lights and most of the hub's have one pixel; the
// hub's tree has two (places 4 and 5).
#pragma once

#include <sys/time.h>

#include "esphome/components/light/addressable_light.h"
#include "village_wave.h"

namespace village_wave {

// Seconds past midnight UTC, to the microsecond. SNTP sets the system clock
// on both devices, so they agree to a few milliseconds. Before the first sync
// each device runs on its own clock, and the wave still flows.
inline double now_s() {
  struct timeval tv;
  gettimeofday(&tv, nullptr);
  return static_cast<double>(tv.tv_sec % 86400) + tv.tv_usec / 1e6;
}

inline void render(esphome::light::AddressableLight &it, int place) {
  const double t = now_s();
  for (int32_t i = 0; i < it.size(); i++) {
    const Rgb c = colour(hue(t, place + static_cast<int>(i)));
    it[i] = esphome::Color(c.r, c.g, c.b, 0);
  }
}

}  // namespace village_wave
