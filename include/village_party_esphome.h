// Party glue: connects village_party.h to the wall clock and a light's
// pixels. Each place's "Disco" effect on the hub (village/hub.yaml) and each
// mill light's "Party" effect (packages/mill_lights.yaml) calls render() with
// the place of its first pixel and the village's Disco BPM. It writes only the
// light's own pixels, each pixel the next place on, with the white channel
// dark, so the light's brightness and gamma apply. The clock is
// village_wave::now_s(), set by SNTP on both devices, so they switch together.
#pragma once

#include "esphome/components/light/addressable_light.h"
#include "village_party.h"
#include "village_wave_esphome.h"

namespace village_party {

inline void render(esphome::light::AddressableLight &it, int place, float bpm) {
  const double t = village_wave::now_s();
  for (int32_t i = 0; i < it.size(); i++) {
    const Rgb c = pixel(t, bpm, place + static_cast<int>(i));
    it[i] = esphome::Color(c.r, c.g, c.b, 0);
  }
}

}  // namespace village_party
