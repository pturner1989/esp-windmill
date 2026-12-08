/*
 * christmas-village-card.js: a festive Home Assistant card for the Christmas
 * village hub (village/hub.yaml) and the mill it runs.
 *
 * Served from /config/www as /local/christmas-village-card.js and registered
 * as a dashboard resource (type module). Use it as:
 *
 *   type: custom:christmas-village-card
 *   prefix: christmas_village     # optional: the hub's entity id prefix
 *   title: Christmas Village      # optional
 *
 * Every entity comes from the hub's ESPHome device "Christmas Village":
 * Village Mode, Village Brightness, Village Disco BPM, the five places, the
 * festoon string, the mill's controls, Cycle Modes and the Daily Schedule.
 */

const CARD_VERSION = "1.0.0";

const MODES = [
  { name: "Off", icon: "mdi:power", accent: "#8b93a7" },
  { name: "Evening", icon: "mdi:candle", accent: "#f2a93b" },
  { name: "Disco", icon: "mdi:music", accent: "#e84bd0" },
  { name: "Wave", icon: "mdi:waves", accent: "#35c8c0" },
  { name: "Snowy Night", icon: "mdi:snowflake", accent: "#9fd4ff" },
];

const PLACES = [
  { key: "cottage", label: "Cottage", icon: "mdi:home-variant" },
  { key: "pub", label: "Pub", icon: "mdi:glass-mug-variant" },
  { key: "snowman", label: "Snowman", icon: "mdi:snowman" },
  { key: "firepit", label: "Firepit", icon: "mdi:campfire" },
  { key: "tree", label: "Tree", icon: "mdi:pine-tree" },
  { key: "mill", label: "Mill", icon: "mdi:windmill" },
];

const FESTOON_EFFECTS = [
  { label: "Steady", effect: "None" },
  { label: "Wave", effect: "Wave" },
  { label: "Twinkle", effect: "Twinkle" },
  { label: "Breathe", effect: "Breathe" },
  { label: "Disco", effect: "Disco" },
];

const SCHEDULE_MODES = ["Evening", "Disco", "Wave", "Snowy Night", "Cycle"];

const BULB_COLOURS = ["#ff3b3b", "#ffd24a", "#3bd16f", "#4aa8ff", "#ff7ad9", "#ff9a3b"];

const TABS = [
  { key: "mill", label: "Mill", icon: "mdi:windmill" },
  { key: "festoon", label: "Festoon", icon: "mdi:string-lights" },
  { key: "cycle", label: "Cycle", icon: "mdi:autorenew" },
  { key: "schedule", label: "Schedule", icon: "mdi:calendar-clock" },
];

function entityIds(p) {
  return {
    mode: `select.${p}_village_mode`,
    brightness: `number.${p}_village_brightness`,
    bpm: `number.${p}_village_disco_bpm`,
    linked: `binary_sensor.${p}_mill_linked`,
    festoon: `light.${p}_festoon_lights`,
    sails: `switch.${p}_mill_sails`,
    millLights: `switch.${p}_mill_lights`,
    sailSpeed: `number.${p}_mill_sail_speed`,
    cycle: `switch.${p}_cycle_modes`,
    cycleDisco: `switch.${p}_cycle_disco`,
    cycleMinutes: `number.${p}_cycle_minutes`,
    schedule: `switch.${p}_daily_schedule`,
    scheduleMode: `select.${p}_schedule_mode`,
    scheduleOn: `time.${p}_schedule_on`,
    scheduleOff: `time.${p}_schedule_off`,
    place: (key) => (key === "mill" ? `switch.${p}_mill_lights` : `light.${p}_${key}`),
  };
}

// A small deterministic random, so the snow and the bulbs' twinkle look the
// same on every render.
function seeded(seed) {
  let s = seed;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

const css = `
  :host { display: block; }
  [hidden] { display: none !important; }
  ha-card {
    position: relative;
    overflow: hidden;
    color: #fbf6ec;
    background:
      radial-gradient(120% 80% at 50% 0%, #1d2a5c 0%, #0d1533 55%, #070b1d 100%);
    border: 1px solid rgba(232, 184, 74, 0.35);
    box-shadow: 0 0 0 1px rgba(0,0,0,.2), 0 8px 24px rgba(0,0,0,.35);
    padding-bottom: 12px;
  }
  .sky { position: absolute; inset: 0; pointer-events: none; overflow: hidden; }
  .star { position: absolute; width: 2px; height: 2px; border-radius: 50%; background: #fff;
          opacity: .6; animation: star 4s ease-in-out infinite; }
  .flake { position: absolute; top: -10px; color: #fff; opacity: .8; font-size: 10px;
           animation: fall linear infinite; text-shadow: 0 0 4px rgba(255,255,255,.8); }
  @keyframes fall { to { transform: translate3d(var(--drift), 420px, 0) rotate(360deg); } }
  @keyframes star { 50% { opacity: .15; } }

  .garland { position: relative; height: 54px; cursor: pointer; }
  .garland svg { position: absolute; inset: 0; width: 100%; height: 100%; }
  .wire { fill: none; stroke: #2f5d36; stroke-width: 2.5; vector-effect: non-scaling-stroke; }
  .bulb { position: absolute; width: 9px; height: 13px; margin: -2px 0 0 -4.5px;
          border-radius: 50% 50% 50% 50% / 40% 40% 60% 60%; background: #3a3d4a;
          transition: background .4s, box-shadow .4s, opacity .4s; }
  .bulb::before { content: ""; position: absolute; top: -3px; left: 2px; width: 5px; height: 4px;
                  border-radius: 1px; background: #8a7a4a; }
  .garland.on .bulb { background: var(--c);
          box-shadow: 0 0 6px 2px var(--c), 0 0 16px 4px color-mix(in srgb, var(--c) 45%, transparent); }
  .garland.on.fx-Wave .bulb { animation: wave 6s ease-in-out infinite; }
  .garland.on.fx-Wave .bulb.b { animation-delay: -3s; }
  .garland.on.fx-Twinkle .bulb { animation: twinkle var(--tw) ease-in-out infinite var(--td); }
  .garland.on.fx-Breathe .bulb { animation: breathe 5s ease-in-out infinite; }
  .garland.on.fx-Disco .bulb { animation: disco var(--beat, .5s) steps(1, end) infinite; }
  .garland.on.fx-Disco .bulb.b { animation-delay: calc(var(--beat, .5s) / -2); }
  .garland.on.fx-Group-A-only .bulb.b, .garland.on.fx-Group-B-only .bulb.a {
          background: #3a3d4a; box-shadow: none; }
  @keyframes wave { 50% { opacity: .12; } }
  @keyframes twinkle { 50% { opacity: .45; } }
  @keyframes breathe { 50% { opacity: .3; } }
  @keyframes disco { 0% { opacity: 1; } 50% { opacity: .15; } }

  header { position: relative; text-align: center; padding: 0 16px 4px; }
  h1 { margin: 2px 0 0; font: italic 700 26px/1.15 Georgia, "Times New Roman", serif; letter-spacing: .5px;
       background: linear-gradient(180deg, #fff3c4, #e8b84a 60%, #b07d1e);
       -webkit-background-clip: text; background-clip: text; color: transparent;
       filter: drop-shadow(0 1px 6px rgba(232,184,74,.35)); }
  .status { display: flex; flex-wrap: wrap; gap: 6px; justify-content: center; margin-top: 6px; font-size: 12px; }
  .pill { display: inline-flex; align-items: center; gap: 4px; padding: 2px 9px; border-radius: 999px;
          background: rgba(255,255,255,.08); border: 1px solid rgba(255,255,255,.12); }
  .pill ha-icon { --mdc-icon-size: 14px; }
  .pill.good { border-color: rgba(59,209,111,.5); }
  .pill.bad { border-color: rgba(255,90,90,.6); color: #ffb3b3; }

  .scene { position: relative; display: grid; grid-template-columns: repeat(6, 1fr); gap: 2px;
           padding: 14px 8px 30px; margin-top: 4px; }
  .ground { position: absolute; left: 0; bottom: 0; width: 100%; height: 42px; pointer-events: none; }
  .place { position: relative; z-index: 1; display: flex; flex-direction: column; align-items: center; gap: 4px;
           background: none; border: 0; padding: 0; color: inherit; cursor: pointer; font: inherit; }
  .lantern { position: relative; width: 46px; height: 46px; border-radius: 50%; display: grid; place-items: center;
             background: radial-gradient(circle at 50% 40%, #2a3358, #151a33);
             border: 1px solid rgba(255,255,255,.12); color: #6c7391;
             transition: color .4s, box-shadow .4s, background .4s; }
  .lantern ha-icon { --mdc-icon-size: 26px; }
  .place.on .lantern { color: #fff; border-color: color-mix(in srgb, var(--glow) 70%, white);
             background: radial-gradient(circle at 50% 45%, color-mix(in srgb, var(--glow) 55%, white), color-mix(in srgb, var(--glow) 35%, #151a33) 75%);
             box-shadow: 0 0 calc(10px + 14px * var(--lvl)) calc(2px + 4px * var(--lvl)) color-mix(in srgb, var(--glow) 75%, transparent); }
  .place.on .lantern ha-icon { filter: drop-shadow(0 0 3px rgba(0,0,0,.45)); }
  .place.on.fx-rainbow .lantern { animation: rainbow 5s linear infinite; }
  .place.on.fx-fire .lantern { animation: fire 1.3s ease-in-out infinite alternate; }
  .place.on.fx-flicker .lantern { animation: flicker 3.2s ease-in-out infinite; }
  @keyframes rainbow { to { filter: hue-rotate(360deg); } }
  @keyframes fire { 0% { filter: brightness(1); } 30% { filter: brightness(1.25); } 55% { filter: brightness(.85); } 100% { filter: brightness(1.15); } }
  @keyframes flicker { 50% { filter: brightness(1.12); } }
  .place .label { font-size: 11px; color: #d8dcef; text-shadow: 0 1px 2px #000; }
  .place.unavailable { opacity: .35; cursor: default; }
  .sails { position: absolute; right: -4px; top: -4px; width: 20px; height: 20px; border-radius: 50%;
           display: none; place-items: center; background: #0d1533; border: 1px solid rgba(255,255,255,.25); }
  .sails ha-icon { --mdc-icon-size: 14px; color: #e8b84a; }
  .sails.spin { display: grid; }
  .sails.spin ha-icon { animation: spin var(--spin, 4s) linear infinite; }
  @keyframes spin { to { transform: rotate(360deg); } }

  .section { position: relative; padding: 4px 14px 0; }
  .modes { display: flex; flex-wrap: wrap; gap: 6px; justify-content: center; }
  .chip { display: inline-flex; align-items: center; gap: 5px; padding: 7px 12px; border-radius: 999px;
          border: 1px solid rgba(255,255,255,.16); background: rgba(255,255,255,.06); color: inherit;
          font-family: inherit; font-size: 13px; font-weight: 500; line-height: 1; cursor: pointer;
          transition: background .25s, border-color .25s, box-shadow .25s; }
  .chip ha-icon { --mdc-icon-size: 16px; }
  .chip:hover { background: rgba(255,255,255,.12); }
  .chip.active { background: color-mix(in srgb, var(--accent, #c8102e) 32%, transparent);
                 border-color: var(--accent, #c8102e);
                 box-shadow: 0 0 12px color-mix(in srgb, var(--accent, #c8102e) 45%, transparent); }
  .chip.small { padding: 5px 10px; font-size: 12px; }

  .row { display: flex; align-items: center; gap: 10px; margin-top: 12px; }
  .row > ha-icon { --mdc-icon-size: 20px; color: #e8b84a; flex: none; }
  .row .name { flex: 1; font-size: 14px; }
  .row .value { min-width: 52px; text-align: right; font-variant-numeric: tabular-nums; font-size: 13px; color: #f3e6c4; }
  input[type=range] { -webkit-appearance: none; appearance: none; flex: 1; height: 10px; border-radius: 999px; margin: 0;
        background: repeating-linear-gradient(-45deg, #c8102e 0 7px, #fbf6ec 7px 14px);
        box-shadow: inset 0 0 0 1px rgba(0,0,0,.25); cursor: pointer; }
  input[type=range]::-webkit-slider-thumb { -webkit-appearance: none; width: 22px; height: 22px; border-radius: 50%;
        background: radial-gradient(circle at 35% 35%, #fff3c4, #e8b84a 55%, #a8761c); border: 2px solid #fff6dc;
        box-shadow: 0 0 8px rgba(232,184,74,.8); }
  input[type=range]::-moz-range-thumb { width: 20px; height: 20px; border-radius: 50%;
        background: radial-gradient(circle at 35% 35%, #fff3c4, #e8b84a 55%, #a8761c); border: 2px solid #fff6dc; }
  input[type=range]:disabled { opacity: .35; cursor: default; }
  input[type=time] { color-scheme: dark; background: rgba(255,255,255,.08); color: inherit; font: inherit;
        border: 1px solid rgba(255,255,255,.2); border-radius: 8px; padding: 5px 8px; }

  .tabs { display: flex; gap: 4px; margin: 14px 14px 0; padding: 4px; border-radius: 12px; background: rgba(0,0,0,.25); }
  .tab { flex: 1; display: flex; align-items: center; justify-content: center; gap: 4px; padding: 7px 4px;
         border: 0; border-radius: 9px; background: none; color: #c4c9df; cursor: pointer;
         font-family: inherit; font-size: 12px; font-weight: 500; line-height: 1; }
  .tab ha-icon { --mdc-icon-size: 16px; }
  .tab.active { background: linear-gradient(180deg, #c8102e, #8e0b21); color: #fff; box-shadow: 0 2px 8px rgba(200,16,46,.45); }
  .panel { display: none; padding: 2px 14px 0; }
  .panel.active { display: block; }
  .hint { margin-top: 10px; font-size: 12px; color: #aab0c8; line-height: 1.4; }

  .sw { position: relative; width: 44px; height: 24px; flex: none; border-radius: 999px; border: 0; cursor: pointer;
        background: #3b3f52; transition: background .25s; padding: 0; }
  .sw::after { content: ""; position: absolute; top: 3px; left: 3px; width: 18px; height: 18px; border-radius: 50%;
        background: #fbf6ec; transition: transform .25s; box-shadow: 0 1px 3px rgba(0,0,0,.4); }
  .sw[aria-checked="true"] { background: linear-gradient(90deg, #1f7a3a, #2fa452); }
  .sw[aria-checked="true"]::after { transform: translateX(20px); }
  .sw:disabled { opacity: .35; cursor: default; }
  .stepper { display: inline-flex; align-items: center; gap: 6px; }
  .stepper button { width: 28px; height: 28px; border-radius: 50%; border: 1px solid rgba(255,255,255,.25);
        background: rgba(255,255,255,.08); color: inherit; cursor: pointer; font-size: 16px; line-height: 1; }
  .modes.left { justify-content: flex-start; margin-top: 8px; }
  .offline { display: none; position: absolute; z-index: 3; left: 50%; top: 58px; transform: translateX(-50%);
        padding: 4px 12px; border-radius: 999px; background: #8e0b21; font-size: 12px; box-shadow: 0 2px 8px rgba(0,0,0,.5); }
  ha-card.is-offline .offline { display: block; }
  ha-card.is-offline .scene, ha-card.is-offline .section, ha-card.is-offline .panel { opacity: .45; }

  @media (prefers-reduced-motion: reduce) {
    .flake, .star, .bulb, .lantern, .sails ha-icon { animation: none !important; }
  }
`;

class ChristmasVillageCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._tab = "mill";
    this._built = false;
  }

  static getStubConfig() {
    return { prefix: "christmas_village" };
  }

  setConfig(config) {
    this._config = { prefix: "christmas_village", title: "Christmas Village", ...(config || {}) };
    this._ids = entityIds(this._config.prefix);
    if (this._built) {
      this.shadowRoot.querySelector("h1").textContent = this._config.title;
      this._update();
    }
  }

  set hass(hass) {
    this._hass = hass;
    if (!this._built) this._build();
    this._update();
  }

  getCardSize() {
    return 9;
  }

  getGridOptions() {
    return { columns: 12, rows: "auto", min_columns: 6 };
  }

  // ---------- Building ----------

  _build() {
    const rand = seeded(1225);
    const stars = Array.from({ length: 28 }, () =>
      `<span class="star" style="left:${(rand() * 100).toFixed(1)}%;top:${(rand() * 55).toFixed(1)}%;animation-delay:${(-rand() * 4).toFixed(2)}s"></span>`
    ).join("");
    const flakes = Array.from({ length: 26 }, () => {
      const size = 7 + rand() * 9;
      return `<span class="flake" style="left:${(rand() * 100).toFixed(1)}%;font-size:${size.toFixed(0)}px;` +
        `animation-duration:${(7 + rand() * 9).toFixed(1)}s;animation-delay:${(-rand() * 16).toFixed(1)}s;` +
        `--drift:${((rand() - 0.5) * 60).toFixed(0)}px;opacity:${(0.4 + rand() * 0.5).toFixed(2)}">❄</span>`;
    }).join("");

    // The garland: three swags, four bulbs each, alternating groups A and B
    // as the real string's LEDs do.
    const swags = 3;
    let path = "";
    let bulbs = "";
    let n = 0;
    for (let s = 0; s < swags; s++) {
      const x0 = (s / swags) * 100, x1 = ((s + 1) / swags) * 100, cx = (x0 + x1) / 2;
      const y0 = 8, cy = 46;
      path += `${s === 0 ? "M" : "L"}${x0},${y0} Q${cx},${cy} ${x1},${y0} `;
      for (const t of [0.17, 0.39, 0.61, 0.83]) {
        const x = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * cx + t * t * x1;
        const y = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * cy + t * t * y0;
        const colour = BULB_COLOURS[n % BULB_COLOURS.length];
        bulbs += `<span class="bulb ${n % 2 ? "b" : "a"}" style="left:${x.toFixed(2)}%;top:${((y / 54) * 100).toFixed(1)}%;` +
          `--c:${colour};--tw:${(1.6 + rand() * 2.2).toFixed(2)}s;--td:${(-rand() * 3).toFixed(2)}s"></span>`;
        n++;
      }
    }

    const places = PLACES.map((p) => `
      <button class="place" data-action="place" data-key="${p.key}" title="${p.label}">
        <span class="lantern"><ha-icon icon="${p.icon}"></ha-icon>
          ${p.key === "mill" ? '<span class="sails"><ha-icon icon="mdi:fan"></ha-icon></span>' : ""}</span>
        <span class="label">${p.label}</span>
      </button>`).join("");

    const modes = MODES.map((m) => `
      <button class="chip" data-action="mode" data-option="${m.name}" style="--accent:${m.accent}">
        <ha-icon icon="${m.icon}"></ha-icon>${m.name}</button>`).join("");

    const tabs = TABS.map((t) => `
      <button class="tab" data-action="tab" data-tab="${t.key}"><ha-icon icon="${t.icon}"></ha-icon>${t.label}</button>`).join("");

    const festoonFx = FESTOON_EFFECTS.map((f) => `
      <button class="chip small" data-action="festoon-fx" data-effect="${f.effect}" style="--accent:#e8b84a">${f.label}</button>`).join("");

    const schedModes = SCHEDULE_MODES.map((m) => `
      <button class="chip small" data-action="sched-mode" data-option="${m}" style="--accent:#3bd16f">${m}</button>`).join("");

    this.shadowRoot.innerHTML = `
      <style>${css}</style>
      <ha-card>
        <div class="sky">${stars}${flakes}</div>
        <div class="garland" data-action="festoon-toggle" title="Festoon lights">
          <svg viewBox="0 0 100 54" preserveAspectRatio="none"><path class="wire" d="${path}"/></svg>
          ${bulbs}
        </div>
        <header>
          <h1></h1>
          <div class="status">
            <span class="pill" data-ref="mode-pill"><ha-icon icon="mdi:star-four-points"></ha-icon><span></span></span>
            <span class="pill" data-ref="linked-pill"><ha-icon icon="mdi:link-variant"></ha-icon><span></span></span>
            <span class="pill" data-ref="cycle-pill" hidden><ha-icon icon="mdi:autorenew"></ha-icon><span></span></span>
            <span class="pill" data-ref="sched-pill" hidden><ha-icon icon="mdi:calendar-clock"></ha-icon><span></span></span>
          </div>
        </header>
        <div class="offline">The village hub is offline</div>
        <div class="scene">
          <svg class="ground" viewBox="0 0 100 42" preserveAspectRatio="none">
            <path d="M0,22 C12,10 22,26 36,16 C50,6 62,24 76,14 C86,8 94,16 100,12 L100,42 L0,42 Z" fill="#e9f1ff" opacity=".92"/>
            <path d="M0,30 C18,22 30,34 50,26 C70,18 84,32 100,24 L100,42 L0,42 Z" fill="#cfdcf4"/>
          </svg>
          ${places}
        </div>
        <div class="section">
          <div class="modes">${modes}</div>
          <div class="row">
            <ha-icon icon="mdi:brightness-6"></ha-icon>
            <input type="range" min="5" max="100" step="5" data-number="brightness" aria-label="Village brightness">
            <span class="value" data-ref="brightness-value"></span>
          </div>
          <div class="row" data-ref="bpm-row" hidden>
            <ha-icon icon="mdi:metronome"></ha-icon>
            <input type="range" min="60" max="180" step="1" data-number="bpm" aria-label="Disco BPM">
            <span class="value" data-ref="bpm-value"></span>
          </div>
        </div>
        <div class="tabs">${tabs}</div>

        <div class="panel" data-panel="mill">
          <div class="row"><ha-icon icon="mdi:fan"></ha-icon><span class="name">Sails turning</span>
            <button class="sw" role="switch" data-action="toggle" data-id="sails" aria-label="Mill sails"></button></div>
          <div class="row"><ha-icon icon="mdi:lightbulb-group"></ha-icon><span class="name">Mill lights</span>
            <button class="sw" role="switch" data-action="toggle" data-id="millLights" aria-label="Mill lights"></button></div>
          <div class="row"><ha-icon icon="mdi:speedometer"></ha-icon>
            <input type="range" min="1" max="9" step="0.5" data-number="sailSpeed" aria-label="Sail speed">
            <span class="value" data-ref="sailSpeed-value"></span></div>
        </div>

        <div class="panel" data-panel="festoon">
          <div class="row"><ha-icon icon="mdi:string-lights"></ha-icon><span class="name">Festoon lights</span>
            <button class="sw" role="switch" data-action="toggle" data-id="festoon" aria-label="Festoon lights"></button></div>
          <div class="row"><ha-icon icon="mdi:brightness-5"></ha-icon>
            <input type="range" min="1" max="100" step="1" data-light-brightness="festoon" aria-label="Festoon brightness">
            <span class="value" data-ref="festoon-value"></span></div>
          <div class="modes left">${festoonFx}</div>
        </div>

        <div class="panel" data-panel="cycle">
          <div class="row"><ha-icon icon="mdi:autorenew"></ha-icon><span class="name">Cycle through the modes</span>
            <button class="sw" role="switch" data-action="toggle" data-id="cycle" aria-label="Cycle modes"></button></div>
          <div class="row"><ha-icon icon="mdi:timer-outline"></ha-icon><span class="name">Change every</span>
            <span class="stepper"><button data-action="cycle-step" data-delta="-1" aria-label="Fewer minutes">−</button>
              <span class="value" data-ref="cycle-minutes"></span>
              <button data-action="cycle-step" data-delta="1" aria-label="More minutes">+</button></span></div>
          <div class="row"><ha-icon icon="mdi:music"></ha-icon><span class="name">Include Disco</span>
            <button class="sw" role="switch" data-action="toggle" data-id="cycleDisco" aria-label="Include Disco"></button></div>
          <div class="hint">While the village is lit it moves on to the next mode: Evening, Disco, Wave, Snowy Night, then round again. Off stays off.</div>
        </div>

        <div class="panel" data-panel="schedule">
          <div class="row"><ha-icon icon="mdi:calendar-clock"></ha-icon><span class="name">Daily schedule</span>
            <button class="sw" role="switch" data-action="toggle" data-id="schedule" aria-label="Daily schedule"></button></div>
          <div class="row"><ha-icon icon="mdi:weather-sunset-down"></ha-icon><span class="name">Lights on</span>
            <input type="time" data-time="scheduleOn" aria-label="Schedule on time"></div>
          <div class="row"><ha-icon icon="mdi:weather-night"></ha-icon><span class="name">Lights off</span>
            <input type="time" data-time="scheduleOff" aria-label="Schedule off time"></div>
          <div class="modes left">${schedModes}</div>
          <div class="hint" data-ref="sched-hint"></div>
        </div>
      </ha-card>`;

    this.shadowRoot.querySelector("h1").textContent = this._config.title;
    this.shadowRoot.addEventListener("click", (ev) => this._onClick(ev));
    this.shadowRoot.addEventListener("input", (ev) => this._onInput(ev));
    this.shadowRoot.addEventListener("change", (ev) => this._onChange(ev));
    this._built = true;
  }

  // ---------- Reading state ----------

  _state(key) {
    const id = typeof key === "function" ? key : this._ids[key];
    return this._hass && this._hass.states[id];
  }

  _isOn(id) {
    const s = this._hass && this._hass.states[id];
    return !!s && s.state === "on";
  }

  _available(id) {
    const s = this._hass && this._hass.states[id];
    return !!s && s.state !== "unavailable" && s.state !== "unknown";
  }

  _num(key, fallback) {
    const s = this._state(key);
    const v = s ? parseFloat(s.state) : NaN;
    return Number.isFinite(v) ? v : fallback;
  }

  _focused(el) {
    return this.shadowRoot.activeElement === el || el.matches(":active");
  }

  // ---------- Updating ----------

  _update() {
    if (!this._built || !this._hass) return;
    const root = this.shadowRoot;
    const ids = this._ids;
    const modeState = this._state("mode");
    const mode = modeState ? modeState.state : "unavailable";
    const offline = !modeState || mode === "unavailable" || mode === "unknown";
    root.querySelector("ha-card").classList.toggle("is-offline", offline);

    // Header pills.
    const modeInfo = MODES.find((m) => m.name === mode);
    const modePill = root.querySelector('[data-ref="mode-pill"]');
    modePill.querySelector("span").textContent = offline ? "Offline" : mode;
    modePill.style.borderColor = modeInfo ? modeInfo.accent : "";
    const linked = this._isOn(ids.linked);
    const linkedPill = root.querySelector('[data-ref="linked-pill"]');
    linkedPill.querySelector("span").textContent = linked ? "Mill linked" : "Mill not linked";
    linkedPill.classList.toggle("good", linked);
    linkedPill.classList.toggle("bad", !linked);
    const cycling = this._isOn(ids.cycle);
    const cyclePill = root.querySelector('[data-ref="cycle-pill"]');
    cyclePill.hidden = !cycling;
    cyclePill.querySelector("span").textContent = `Every ${this._num("cycleMinutes", 5)} min`;
    const scheduled = this._isOn(ids.schedule);
    const on = this._timeText("scheduleOn"), off = this._timeText("scheduleOff");
    const schedPill = root.querySelector('[data-ref="sched-pill"]');
    schedPill.hidden = !scheduled;
    schedPill.querySelector("span").textContent = `${on}–${off}`;

    // Mode chips.
    root.querySelectorAll('[data-action="mode"]').forEach((el) =>
      el.classList.toggle("active", el.dataset.option === mode));

    // Lanterns.
    PLACES.forEach((p) => {
      const el = root.querySelector(`.place[data-key="${p.key}"]`);
      const id = ids.place(p.key);
      const s = this._hass.states[id];
      const lit = !!s && s.state === "on";
      el.classList.toggle("on", lit);
      el.classList.toggle("unavailable", !this._available(id));
      el.classList.remove("fx-rainbow", "fx-fire", "fx-flicker");
      let glow = "#ffc46b", level = 1;
      if (lit && p.key !== "mill") {
        const a = s.attributes || {};
        if (Array.isArray(a.rgb_color)) glow = `rgb(${a.rgb_color.join(",")})`;
        if (a.color_mode === "white") glow = "#fff1d6";
        level = (a.brightness || 255) / 255;
        const fx = a.effect || "None";
        if (fx === "Disco" || fx === "Wave") el.classList.add("fx-rainbow");
        else if (fx === "Fire") el.classList.add("fx-fire");
        else if (fx === "Lamplight" || fx === "Candlelight") el.classList.add("fx-flicker");
      }
      el.style.setProperty("--glow", glow);
      el.style.setProperty("--lvl", level.toFixed(2));
      if (p.key === "mill") {
        const sails = el.querySelector(".sails");
        const turning = this._isOn(ids.sails);
        sails.classList.toggle("spin", turning);
        const rpm = Math.max(1, this._num("sailSpeed", 5));
        sails.style.setProperty("--spin", `${(20 / rpm).toFixed(2)}s`);
      }
    });

    // Garland, following the real string.
    const festoon = this._state("festoon");
    const garland = root.querySelector(".garland");
    const festoonOn = !!festoon && festoon.state === "on";
    const festoonFx = festoonOn ? (festoon.attributes.effect || "None") : "None";
    garland.className = `garland ${festoonOn ? "on" : "off"} fx-${festoonFx.replace(/\s+/g, "-")}`;
    const bpm = this._num("bpm", 120);
    garland.style.setProperty("--beat", `${(60 / bpm).toFixed(3)}s`);
    garland.style.opacity = festoonOn ? String(0.55 + 0.45 * ((festoon.attributes.brightness || 255) / 255)) : "1";

    // Sliders.
    this._setRange('[data-number="brightness"]', this._num("brightness", 100), (v) => `${v.toFixed(0)}%`,
      '[data-ref="brightness-value"]', ids.brightness);
    root.querySelector('[data-ref="bpm-row"]').hidden = mode !== "Disco";
    this._setRange('[data-number="bpm"]', bpm, (v) => `${v.toFixed(0)} bpm`, '[data-ref="bpm-value"]', ids.bpm);
    this._setRange('[data-number="sailSpeed"]', this._num("sailSpeed", 5), (v) => `${v} rpm`,
      '[data-ref="sailSpeed-value"]', ids.sailSpeed);
    const festoonLevel = festoonOn ? Math.round(((festoon.attributes.brightness || 0) / 255) * 100) : 0;
    this._setRange('[data-light-brightness="festoon"]', festoonLevel, (v) => (festoonOn ? `${v}%` : "Off"),
      '[data-ref="festoon-value"]', ids.festoon);

    // Switches.
    root.querySelectorAll('.sw[data-action="toggle"]').forEach((el) => {
      const id = ids[el.dataset.id];
      el.setAttribute("aria-checked", this._isOn(id) ? "true" : "false");
      el.disabled = !this._available(id);
    });

    // Tabs.
    root.querySelectorAll(".tab").forEach((el) => el.classList.toggle("active", el.dataset.tab === this._tab));
    root.querySelectorAll(".panel").forEach((el) => el.classList.toggle("active", el.dataset.panel === this._tab));

    // Festoon effects.
    root.querySelectorAll('[data-action="festoon-fx"]').forEach((el) =>
      el.classList.toggle("active", festoonOn && el.dataset.effect === festoonFx));

    // Cycle.
    root.querySelector('[data-ref="cycle-minutes"]').textContent = `${this._num("cycleMinutes", 5)} min`;

    // Schedule.
    root.querySelectorAll("input[data-time]").forEach((el) => {
      if (!this._focused(el)) el.value = this._timeText(el.dataset.time);
      el.disabled = !this._available(ids[el.dataset.time]);
    });
    const schedMode = this._state("scheduleMode");
    const schedModeName = schedMode ? schedMode.state : "";
    root.querySelectorAll('[data-action="sched-mode"]').forEach((el) =>
      el.classList.toggle("active", el.dataset.option === schedModeName));
    root.querySelector('[data-ref="sched-hint"]').textContent = scheduled
      ? `Every day the village lights up at ${on} in ${schedModeName === "Cycle" ? "cycling modes" : schedModeName} and goes dark at ${off}.`
      : "Turn on the daily schedule to light the village automatically.";
  }

  _setRange(selector, value, format, labelSelector, entityId) {
    const input = this.shadowRoot.querySelector(selector);
    if (!this._focused(input)) input.value = String(value);
    input.disabled = !this._available(entityId);
    this.shadowRoot.querySelector(labelSelector).textContent = format(parseFloat(input.value));
  }

  _timeText(key) {
    const s = this._state(key);
    if (!s || !/^\d{1,2}:\d{2}/.test(s.state)) return "--:--";
    return s.state.slice(0, 5);
  }

  // ---------- Acting ----------

  _call(domain, service, data) {
    return this._hass.callService(domain, service, data).catch((err) => {
      // eslint-disable-next-line no-console
      console.error("christmas-village-card:", err);
    });
  }

  _onClick(ev) {
    const el = ev.target.closest("[data-action]");
    if (!el || !this._hass) return;
    const ids = this._ids;
    switch (el.dataset.action) {
      case "mode":
        this._call("select", "select_option", { entity_id: ids.mode, option: el.dataset.option });
        break;
      case "place": {
        const id = ids.place(el.dataset.key);
        if (this._available(id)) this._call(id.split(".")[0], "toggle", { entity_id: id });
        break;
      }
      case "festoon-toggle":
        if (this._available(ids.festoon)) this._call("light", "toggle", { entity_id: ids.festoon });
        break;
      case "toggle": {
        const id = ids[el.dataset.id];
        if (this._available(id)) this._call(id.split(".")[0], "toggle", { entity_id: id });
        break;
      }
      case "tab":
        this._tab = el.dataset.tab;
        this._update();
        break;
      case "festoon-fx":
        this._call("light", "turn_on", { entity_id: ids.festoon, effect: el.dataset.effect });
        break;
      case "sched-mode":
        this._call("select", "select_option", { entity_id: ids.scheduleMode, option: el.dataset.option });
        break;
      case "cycle-step": {
        const next = Math.min(60, Math.max(1, this._num("cycleMinutes", 5) + Number(el.dataset.delta)));
        this._call("number", "set_value", { entity_id: ids.cycleMinutes, value: next });
        break;
      }
      default:
        break;
    }
  }

  _onInput(ev) {
    const el = ev.target;
    const ref = el.dataset.number ? `[data-ref="${el.dataset.number}-value"]`
      : el.dataset.lightBrightness ? '[data-ref="festoon-value"]' : null;
    if (!ref) return;
    const label = this.shadowRoot.querySelector(ref);
    const v = parseFloat(el.value);
    if (el.dataset.number === "brightness" || el.dataset.lightBrightness) label.textContent = `${v.toFixed(0)}%`;
    else if (el.dataset.number === "bpm") label.textContent = `${v.toFixed(0)} bpm`;
    else if (el.dataset.number === "sailSpeed") label.textContent = `${v} rpm`;
  }

  _onChange(ev) {
    const el = ev.target;
    const ids = this._ids;
    if (el.dataset.number) {
      this._call("number", "set_value", { entity_id: ids[el.dataset.number], value: parseFloat(el.value) });
      el.blur();
    } else if (el.dataset.lightBrightness) {
      this._call("light", "turn_on", { entity_id: ids.festoon, brightness_pct: parseFloat(el.value) });
      el.blur();
    } else if (el.dataset.time && /^\d{2}:\d{2}$/.test(el.value)) {
      this._call("time", "set_value", { entity_id: ids[el.dataset.time], time: `${el.value}:00` });
    }
  }
}

if (!customElements.get("christmas-village-card")) {
  customElements.define("christmas-village-card", ChristmasVillageCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: "christmas-village-card",
    name: "Christmas Village",
    description: "A festive card for the Christmas village hub: modes, places, festoon, mill, cycle and schedule.",
    preview: false,
  });
  // eslint-disable-next-line no-console
  console.info(`%c christmas-village-card ${CARD_VERSION} `, "background:#c8102e;color:#fff;border-radius:3px");
}
