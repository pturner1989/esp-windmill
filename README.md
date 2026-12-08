# esp-windmill

ESPHome firmware for the motorised Matchmaker MM02 windmill. One ESP32-C3 node
(`village-windmill`) joins Home Assistant as "Windmill". `spec.md` holds the build spec.

## Setup

Create the Python venv with the pinned tools:

```bash
python3 -m venv .venv && . .venv/bin/activate && pip install -r requirements.txt
```

Copy the example secrets:

```bash
cp secrets.example.yaml secrets.yaml
```

The example values let the firmware validate and compile, but they connect to nothing.
Before you flash a device, put your real values in `secrets.yaml`:

- `wifi_ssid` and `wifi_password`: your WiFi network.
- `ap_password`: the password for the "Windmill Fallback" access point (8 or more characters).
- `ota_password`: the password for network updates.
- `api_key`: the Home Assistant encryption key, a fresh 32-byte base64 value. Make one with
  `openssl rand -base64 32`, or with
  `python3 -c "import os,base64;print(base64.b64encode(os.urandom(32)).decode())"`.

Git ignores `secrets.yaml`. Never add it to a commit.

## Checks

With the venv active, run:

```bash
scripts/check.sh
```

The script lints all YAML (`yamllint -s .`), validates the config (`esphome config local.yaml`)
and compiles the firmware (`esphome compile local.yaml`). It stops at the first failure.
It refuses to start if `esphome` or `yamllint` is not on the path, if `secrets.yaml` is missing,
or if `secrets.yaml` is staged in git. The first compile downloads the ESP-IDF toolchain
(several GB), so it takes several minutes.

`scripts/test_check.sh` tests the check script, the secrets handling, the node, sails and lights
settings, that no action writes the pixel strip directly, and that no package holds node-level config
or a literal GPIO number.
Run it with the venv active.

## First USB flash and OTA

First flash, over USB. Unplug the USB charger and connect the C3 to the laptop:

```bash
esphome run local.yaml --device /dev/ttyACM0
```

If Home Assistant still lists the old device from the web installer, remove it before you adopt
the new one. Home Assistant then discovers "Windmill" and asks for the encryption key:
enter the `api_key` from `secrets.yaml`.

After the first flash, update over the network:

```bash
esphome run local.yaml --device village-windmill.local
```

If `village-windmill.local` does not resolve on this laptop (mDNS discovery is blocked here),
use the device's IP address instead: `--device <ip>`. Find the current IP in the router or in HA.

`esphome run` compiles and then uploads. `esphome upload` sends the last build in the
build directory, so compile the config you want (or use `esphome run`) before an upload.

Serial logging is off. Read the device log over the network:

```bash
esphome logs local.yaml
```

If the device cannot join the configured WiFi, it starts the access point "Windmill Fallback"
(password `ap_password`) after about 90 s. Join it with a phone and enter a working network on the
setup page. The device keeps that network across network updates until a full flash erase. To go
back to the network in `secrets.yaml`, enter it again on the setup page, or erase the flash and
flash over USB.

## Build from Home Assistant

`windmill.yaml` holds no secrets, so the ESPHome dashboard in HA can build it straight from
GitHub. `local.yaml` is only for builds from this repo.

1. Push to `main`, then update over the network once from the laptop. The running firmware must
   include `dashboard_import` before the dashboard offers to adopt the device.
2. In HA, open the ESPHome dashboard. "Windmill" shows as discovered. Click **Adopt**. The
   dashboard writes a short config that pulls `windmill.yaml` from GitHub and adds WiFi.
3. Edit that config before the first install:
   - Set or add `api: encryption: key:` with the `api_key` from `secrets.yaml`. The dashboard
     makes a new key, or none if it could not read the package, and HA already knows the old one.
   - Add the update password and the fallback access point password. The running firmware asks
     for the update password, so the first install fails without it. Put both values in the
     dashboard's secrets.

     ```yaml
     ota:
       - id: !extend mill_ota
         password: !secret windmill_ota_password
     wifi:
       ap:
         password: !secret windmill_ap_password
     ```

4. Click **Install**, then **Wirelessly**.

The dashboard fetches `main` again at most once a day. To build a change pushed today, add
`refresh: 0s` to the package, or use **Clean build files** before you install.

## Forward direction

The sails must turn anticlockwise when you look from the sail side. The substitution
`sails_forward_direction` in `windmill.yaml` sets which way the stepper turns. Check it on the bench:

1. Put a mark on the motor coupler.
2. Turn on "Sails Turning" in HA.
3. Look at the coupler from the sail side.
4. If the mark turns clockwise, set `sails_forward_direction: "-1"` in the `substitutions` of
   `windmill.yaml` (or back to `"1"` if it is already `"-1"`). Then update over the network
   (see "First USB flash and OTA").

## Sail speed

"Sail Speed" in HA sets how fast the sails turn, in rpm: 1 to 9 in steps of 0.5. It starts at 5 rpm
and keeps its value across a restart, but a restart never starts the sails. A value between two steps
is rounded, and HA shows the rounded value. The sails never jump to a speed: "Sails Turning" on spins
them up over about 3 s, off (or a short press of the Mill Button) spins them down over about 3 s, and a
new "Sail Speed" while they turn ramps them to it at the same rate. "Sails Turning" shows off while
the sails spin down.

## Sail direction

The "Reverse Rotation" switch in HA sets the sail direction. When it is off, the sails turn
forward; when it is on, they turn the other way. Switch it while the sails turn and they slow to a
stop, then speed up the other way, and "Sails Turning" stays on. Switch it while they are stopped and it only sets the direction
for the next start. A short press of the Mill Button never changes it. A long press (hold 1 s to 5 s,
then release) toggles it while the sails turn, so they slow to a stop and reverse; while the sails are stopped, a
long press does nothing. While "Disco Mode" is on, a long press leaves disco instead (see "Disco"). The switch is off after every restart, so the sails always start forward.
`sails_forward_direction` (see "Forward direction") still sets which way is forward. Keep
"Reverse Rotation" off when you check the forward direction.

## HA light groups

The firmware gives HA four lights, one for each pixel: "Mill Door Lamp" (pixel 0),
"Mill Door Glow" (pixel 1), "Mill Stone Floor Window" (pixel 2) and "Mill Bin Floor Window" (pixel 3).
Create two light groups in HA to control them together. HA lists each light with the device name
in front, for example "Windmill Mill Door Glow".

1. In HA, go to Settings → Devices & services → Helpers.
2. Select Create helper → Group → Light group.
3. Name it "Mill Interior" and add Mill Door Glow, Mill Stone Floor Window and Mill Bin Floor Window
   (pixels 1–3). Submit.
4. Repeat steps 2 and 3 for a group named "Mill Lights" with all four lights.

The groups exist only in HA. The mill button and the firmware scripts act on the four lights
directly, not on these groups.

## Disco

Turn on the "Disco Mode" switch in HA to start disco. All four lights turn on at full brightness with
the "Disco" effect: each pixel flashes in turn and fades, the firing order changes every bar and the
colours change every 16 beats. Turn the switch off to end disco: within 4 s all four lights show the
lamplight look (warm amber, with Lamplight on the three interior lights), also a light that was off
before disco. Disco never touches the sails, so turning sails keep turning and stopped sails stay
stopped. The switch is off after every restart.

The Mill Button works in disco, also with no WiFi or HA. A short press (50 ms to 500 ms) turns the
mill off as it does outside disco: the sails spin down, all four lights fade off, and "Disco Mode" turns
off. A long press (hold 1 s to 5 s, then release) leaves disco: all four lights show the lamplight look
within 4 s, and the sails keep their speed and direction, with no reversal. Other presses do nothing.
The button never starts disco on its own. Outside disco, the button acts as before. While the mill
is linked to the Christmas village, a short press moves the village on to its next mode instead
(see [Christmas village](#christmas-village)).

Set the tempo with "Disco BPM" (60 to 180 in steps of 0.1) and the flashes per beat with "Disco Rate":
½× flashes each pixel every second beat, 1× every beat and 2× every beat and half beat. A change takes
effect at once and keeps the beat. 2× is allowed only at 90 BPM or below, so no pixel flashes more than
three times a second: above 90 BPM the mill refuses 2× and HA shows 1×, and a tempo above 90 BPM drops
2× to 1×. Both controls go back to 120 BPM and 1× after every restart.

## WLED

Every light offers a "WLED" effect, so the mill can follow a WLED device on the same network.
Pick "WLED" on a light in HA, or on all four with a light group. The node always listens; a light shows
what it hears only while "WLED" is its effect. Each light keeps its cap and its own brightness,
and the effect is never restored at boot. The door lamp and door glow are capped at 60%; the two
windows have no cap, because their window masks take most of the light.

Two ways to feed it, set up on the WLED device:

- **Sync, colour only.** In WLED, Config, Sync Interfaces, turn on "Send notifications" (UDP port
  21324, the default). When the WLED changes colour or brightness, all four pixels take its primary
  colour times its brightness, and keep it until the next change. The WLED sends only on a change, so
  after a restart of the mill the pixels stay dark until the WLED changes once.
- **Live effect, pixel by pixel.** In WLED, Config, LED Preferences, add an output of type
  "DDP RGB" (or "DDP RGBW"), 4 LEDs long, with the mill's IP address. The WLED then streams its own
  effect to the mill: LED 0 to the Door Lamp, 1 to the Door Glow, 2 to the Stone Floor Window and 3 to
  the Bin Floor Window. If the stream stops for 2.5 s, the pixels go back to the sync colour (or dark).
  WLED puts its "Color gamma" on the colours it streams, and the mill takes that back off, so the
  pixels show what the WLED shows. Leave WLED's color gamma at 2.8, the default.
  The WLED UDP realtime protocols (WARLS, DRGB, DRGBW, DNRGB on port 21324, as sent by Hyperion and
  similar tools) work the same way, with the timeout the sender sets.

A light that picks "WLED" while "Disco Mode" is on ends disco, as any other effect does: the other
lights take the lamplight look. The Mill Button turns the mill off as usual.

## Christmas village

The mill sits in a Christmas village whose hub, an ESP32 devkit under the board (`village-hub`,
"Christmas Village" in HA), lights five places from a chain of six pixels: the cottage, pub, snowman,
firepit and tree (two uplighters from the window side, one light). The hub's config lives in `village/`:
`village/hub.yaml` holds the node config with no secrets, `village/mill_link_hub.yaml` the hub's end
of the link, and `village/local.yaml` adds `village/secrets.yaml` (copy
`village/secrets.example.yaml`) for a build from this repo. `village/village_sign.yaml` is the
"Merry Christmas" lightbox, not yet wired in.

The hub and the mill talk over a wire: the mill's USB D+ and D- pins (GPIO19 and GPIO18) carry a
38400 baud UART to the hub's GPIO33 and GPIO32, through the breakout on the mill's USB cable
(`packages/mill_link.yaml`, wiring in `village/mill_link_hub.yaml`). "Village Mode" on the hub
and "Village Disco BPM" go to the mill every 3 s and on each change, and "Village Brightness"
scales every place on the hub (every mode runs the places at full Village Brightness). The mill follows each change of mode:

| Village Mode | The village | The mill |
| --- | --- | --- |
| Off | Dark | Off |
| Evening | Warm lamplight in the cottage and pub, a snowy white snowman, a flickering firepit, a green twinkling tree | Sails turn at 4 rpm, lamplight |
| Disco | A party with no flashing: each place holds a festive colour and switches to the next each bar, the colours passing along the village; the firepit keeps burning | Sails turn fastest, at 7 rpm, its lights join the party's colours |
| Wave | A slow wave of colour flows from the cottage to the tree | Sails turn at 5.5 rpm, the wave runs on up its four lights |
| Snowy Night | Icy blue-white twinkle, a sparkling white snowman and tree, the firepit still burning | Sails turn slowly, at 2 rpm, the same icy look |

While the mill is linked, a short press of the Mill Button moves the whole village on to its
next mode (Off, Evening, Disco, Wave, Snowy Night, then Off again); unlinked, it turns the mill on
and off as before. A long press still reverses the sails or leaves disco. Between mode changes the
mill's own controls in HA work as usual. The hub also has "Mill Sails", "Mill Sail
Speed" and "Mill Lights", which control the mill over the link and show what the mill reports
back, so one device runs the whole village. The hub shows "Mill Linked" and the mill shows
"Village Linked" while the other end's packets arrive.

"Festoon Lights" on the hub (`village/festoon.yaml`) is the two-wire micro LED string along the
festoons and the path to the mill. Its two wires go straight to GPIO26 and GPIO27, with no driver
board or modes box: the string holds two groups of LEDs wired in opposite directions, and the hub
lights each group in turn with PWM, so each dims on its own. It follows Village Mode: steady in
Evening, a chase between group A and group B on the beat in Disco, a slow crossfade between the
groups in Wave, and twinkling in Snowy Night, at Village Brightness. In HA it is dimmable and also
has Breathe, and Group A only and Group B only to see which LEDs are which.

"Cycle Modes" moves the village on to its next mode every "Cycle Minutes" (5 to start) while it is
lit: Evening, Disco, Wave, Snowy Night, then Evening again ("Cycle Disco" off leaves Disco out).
Any change of mode starts the wait again, and Off stays off. "Daily Schedule" lights the village at
"Schedule On" in "Schedule Mode" (one of the four modes, or Cycle, which starts at Evening and turns
Cycle Modes on) and turns it Off at "Schedule Off"; the window may run past midnight. The times are
UK time. After a power cut the hub starts Off, then lights up once its clock is set if the
schedule's window is open. The rules are in `include/village_schedule.h`, the entities in
`village/schedule.yaml`.

`village/ha/christmas-village-card.js` is a festive dashboard card for all of this: falling snow,
a festoon garland that follows the real string, a glowing lantern per place (tap to switch it), the
modes, brightness, and tabs for the mill, the festoon, cycling and the schedule. Copy it to HA's
`/config/www/`, add `/local/christmas-village-card.js?v=1.0.0` as a dashboard resource (JavaScript
module), and use `type: custom:christmas-village-card` (optional `prefix:`, default
`christmas_village`, and `title:`). Bump the `?v=` after each change, or browsers keep the old copy.

Wave runs on the wall clock: both devices set it by SNTP, so the wave flows from the hub into the
mill. Its maths is in `include/village_wave.h`, shared by both.

The link takes the C3's USB pins, so the mill no longer talks USB once it boots: update it over
the air. To flash it over USB, hold BOOT while you plug it in.

Build and flash the hub from this repo (it has a USB serial chip, so USB always works):

```bash
esphome run village/local.yaml --device /dev/ttyUSB0
```
