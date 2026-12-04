// Glue for the village link (packages/mill_link.yaml).
#pragma once

#include "soc/soc_caps.h"
#if SOC_USB_SERIAL_JTAG_SUPPORTED
#include "hal/usb_serial_jtag_ll.h"
#endif

namespace mill_link {

// The link's UART uses the C3's USB D+ and D- pins (GPIO19 and GPIO18).
// Neither ESP-IDF nor ESPHome takes them from the USB PHY, which would keep
// its pull-up on D+ and load both lines. Turn the PHY's pads off so the pins
// carry only the UART. The ROM turns them back on in download mode.
inline void release_usb_pins() {
#if SOC_USB_SERIAL_JTAG_SUPPORTED
  usb_serial_jtag_ll_phy_enable_pad(false);
#endif
}

}  // namespace mill_link
