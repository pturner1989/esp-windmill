// Festoon glue: connects festoon.h to the string's two PWM outputs and its
// light in village/festoon.yaml.
#pragma once

#include "esphome/components/light/light_state.h"
#include "esphome/components/output/float_output.h"
#include "esphome/core/hal.h"
#include "festoon.h"

namespace festoon {

// Seconds since boot, as a double so the effects stay smooth for weeks.
inline double now_s() { return esphome::millis() / 1000.0; }

// Both groups at one level the light has already gamma-corrected: the light
// with no effect.
inline void show_steady(esphome::output::FloatOutput *a, esphome::output::FloatOutput *b, float level) {
  a->set_level(duty(level));
  b->set_level(duty(level));
}

// An effect's levels at the light's current brightness and gamma.
inline void show(esphome::output::FloatOutput *a, esphome::output::FloatOutput *b,
                 esphome::light::LightState *light, Levels levels) {
  const float brightness = light->current_values.get_brightness();
  const float gamma = light->get_gamma_correct();
  a->set_level(duty(corrected(levels.a, brightness, gamma)));
  b->set_level(duty(corrected(levels.b, brightness, gamma)));
}

}  // namespace festoon
