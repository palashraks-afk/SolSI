// Annotated diagrams for the "How to use it" tutorials. One diagram per card step, same order as the card.
// Inline SVG: no downloads, so the pictures work offline once this file is cached. Each has a text alternative.
const INK = "#0F172A", SKIN = "#F2D3B3", SKIN_D = "#D9AE87", TEAL = "#0F766E", RED = "#DC2626", ORANGE = "#EA580C",
  GREEN = "#15803D", SOFT = "#E7F3F1", GREY = "#94A3B8", BLUE = "#2563EB";
const W = 320, H = 200;

const svg = (body, alt) => `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${alt}" xmlns="http://www.w3.org/2000/svg">
  <rect width="${W}" height="${H}" rx="14" fill="#F8FAFC"/>
  <defs><marker id="ah" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="${TEAL}"/></marker>
  <marker id="ahr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="${RED}"/></marker></defs>
  ${body}</svg>`;
const label = (x, y, t, c = INK, a = "start", s = 13) => `<text x="${x}" y="${y}" fill="${c}" font-family="Inter,system-ui,sans-serif" font-size="${s}" font-weight="700" text-anchor="${a}">${t}</text>`;
const arrow = (x1, y1, x2, y2, c = TEAL, w = 4) => `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="${c}" stroke-width="${w}" stroke-linecap="round" marker-end="url(#${c === RED ? "ahr" : "ah"})"/>`;
const cross = (x, y, r = 9) => `<path d="M${x - r} ${y - r}L${x + r} ${y + r}M${x + r} ${y - r}L${x - r} ${y + r}" stroke="${RED}" stroke-width="4" stroke-linecap="round"/>`;
const ground = y => `<path d="M16 ${y}H304" stroke="${GREY}" stroke-width="3" stroke-linecap="round"/>`;

// A phone on speaker.
const phone = (x, y) => `<g transform="translate(${x} ${y})"><rect x="0" y="0" width="46" height="80" rx="9" fill="${INK}"/><rect x="5" y="9" width="36" height="58" rx="4" fill="#fff"/>
  <text x="23" y="45" fill="${RED}" font-family="Inter,sans-serif" font-size="15" font-weight="800" text-anchor="middle">911</text>
  <path d="M56 26q10 14 0 28M66 18q18 22 0 44" stroke="${TEAL}" stroke-width="4" fill="none" stroke-linecap="round"/></g>`;
// An AED box.
const aedBox = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><rect x="0" y="0" width="70" height="56" rx="10" fill="${GREEN}"/>
  <path d="M35 12l-8 18h9l-4 16 14-22h-9l5-12z" fill="#fff"/><rect x="24" y="-8" width="22" height="10" rx="4" fill="none" stroke="${GREEN}" stroke-width="4"/></g>`;
// A person lying on their back, head to the left (side view).
const lying = (x, y) => `<g transform="translate(${x} ${y})"><circle cx="18" cy="-14" r="15" fill="${SKIN}" stroke="${SKIN_D}" stroke-width="2"/>
  <rect x="36" y="-28" width="96" height="28" rx="12" fill="#64748B"/><rect x="128" y="-22" width="92" height="20" rx="9" fill="#334155"/></g>`;
// Two stacked hands pressing down (side view).
const hands = (x, y) => `<g transform="translate(${x} ${y})"><rect x="-20" y="-14" width="40" height="16" rx="8" fill="${SKIN}" stroke="${SKIN_D}" stroke-width="2"/>
  <rect x="-16" y="-28" width="34" height="15" rx="7" fill="${SKIN}" stroke="${SKIN_D}" stroke-width="2"/><path d="M-6 -28L-14 -70M8 -28L2 -70" stroke="${SKIN_D}" stroke-width="12" stroke-linecap="round"/></g>`;
// A head in profile facing right, for nasal spray and breathing.
const head = (x, y) => `<g transform="translate(${x} ${y})"><path d="M-30 40q-12 -50 6 -78q22 -26 52 -6q14 10 12 30l10 14q2 4 -4 6l-6 1q2 14 -6 20q-10 4 -16 2l-2 14z" fill="${SKIN}" stroke="${SKIN_D}" stroke-width="2"/>
  <path d="M-26 -34q14 -18 40 -16q-26 -4 -38 18z" fill="#475569"/><circle cx="20" cy="-8" r="2.6" fill="${INK}"/></g>`;
// A thigh and lower leg, side view, knee at kx.
const leg = (x, y) => `<g transform="translate(${x} ${y})"><path d="M0 -26h150q22 2 24 24q-2 20 -24 22h-150z" fill="${SKIN}" stroke="${SKIN_D}" stroke-width="2"/>
  <path d="M170 -18h96q8 0 8 10v16q0 10 -8 10h-96z" fill="${SKIN}" stroke="${SKIN_D}" stroke-width="2"/></g>`;
// An auto-injector pen, horizontal, orange needle end on the right.
const pen = (x, y, { cap = true, rot = 0, s = 1 } = {}) => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})"><rect x="0" y="-12" width="120" height="24" rx="10" fill="#FDE68A" stroke="#B45309" stroke-width="2"/>
  <rect x="120" y="-11" width="30" height="22" rx="6" fill="${ORANGE}"/><rect x="24" y="-6" width="64" height="12" rx="3" fill="#fff" opacity=".8"/>
  ${cap ? `<rect x="112" y="-15" width="46" height="30" rx="8" fill="#fff" fill-opacity=".45" stroke="#64748B" stroke-width="2"/>` : ""}</g>`;
const clock = (x, y, t) => `<g transform="translate(${x} ${y})"><circle r="24" fill="#fff" stroke="${INK}" stroke-width="3"/><path d="M0 -14V0L10 6" stroke="${INK}" stroke-width="3" fill="none" stroke-linecap="round"/>
  ${label(0, 44, t, INK, "middle", 13)}</g>`;
const swimmer = (x, y) => `<g transform="translate(${x} ${y})"><circle cx="0" cy="-12" r="11" fill="${SKIN}" stroke="${SKIN_D}" stroke-width="2"/><path d="M-10 -26l-8 -16M10 -26l8 -16" stroke="${SKIN_D}" stroke-width="6" stroke-linecap="round"/></g>`;
const water = y => `<path d="M150 ${y}q12 -8 24 0t24 0t24 0t24 0t24 0t24 0t24 0V${H - 14}H150z" fill="#BFDBFE"/>`;
const stander = (x, y) => `<g transform="translate(${x} ${y})"><circle cx="0" cy="-74" r="12" fill="${SKIN}" stroke="${SKIN_D}" stroke-width="2"/><rect x="-12" y="-60" width="24" height="38" rx="9" fill="${TEAL}"/>
  <path d="M-6 -22l-4 22M6 -22l4 22" stroke="#334155" stroke-width="8" stroke-linecap="round"/></g>`;

// Side view of chest compressions: the person on their back, the helper's straight arms over the centre of the chest.
const cpr = () => `${ground(176)}${lying(40, 176)}${hands(104, 148)}<circle cx="104" cy="150" r="5" fill="${RED}"/>`;

const callArt = (extra, alt) => svg(`${phone(40, 56)}${extra}`, alt);

export const ART = {
  aed: [
    callArt(`${aedBox(196, 82, 1.2)}${arrow(150, 150, 190, 150)}${label(178, 182, "Someone else fetches it", TEAL, "middle")}`, "A phone on speaker showing 911, and an AED being fetched by a second person."),
    svg(`${ground(150)}${lying(46, 150)}${label(160, 60, "Firm, flat surface", TEAL, "middle")}${arrow(160, 70, 160, 120)}`, "A person lying flat on their back on the ground."),
    svg(`${cpr()}${arrow(186, 30, 186, 84, RED)}
      ${label(200, 46, "At least 2 in deep", INK)}${label(200, 66, "100–120 a minute", INK)}${label(200, 86, "Centre of chest", RED)}`, "Two stacked hands pushing straight down on the centre of the chest, at least 2 inches deep, 100 to 120 times a minute."),
    svg(`${aedBox(30, 66, 1.5)}<circle cx="82" cy="150" r="9" fill="#fff" stroke="${INK}" stroke-width="3"/>${label(82, 182, "On", INK, "middle")}
      <path d="M150 54h140a12 12 0 0 1 12 12v40a12 12 0 0 1-12 12h-96l-22 18v-18h-22a12 12 0 0 1-12-12v-40a12 12 0 0 1 12-12z" fill="#fff" stroke="${TEAL}" stroke-width="3"/>
      ${label(226, 84, "“Apply pads", INK, "middle")}${label(226, 104, "to bare chest”", INK, "middle")}`, "An AED with its On button, speaking its next instruction aloud."),
    svg(`${cpr()}<path d="M226 40a30 30 0 1 1-6 40" stroke="${TEAL}" stroke-width="5" fill="none" stroke-linecap="round" marker-end="url(#ah)"/>
      ${label(240, 122, "Until help", TEAL, "middle")}${label(240, 140, "takes over", TEAL, "middle")}`, "Hands continuing chest compressions, with a looping arrow meaning keep going."),
  ],
  naloxone: [
    callArt(label(200, 100, "Call 911 first", RED, "middle", 16), "A phone on speaker showing 911."),
    svg(`${head(100, 104)}<rect x="138" y="106" width="10" height="34" rx="4" fill="#fff" stroke="${BLUE}" stroke-width="3"/><rect x="128" y="140" width="30" height="12" rx="4" fill="${BLUE}"/>
      ${arrow(143, 188, 143, 158)}${label(176, 176, "Press firmly", TEAL)}${label(176, 84, "Nozzle in", INK)}${label(176, 102, "one nostril", INK)}${arrow(172, 96, 152, 108)}`, "A nasal spray nozzle placed in one nostril, with a thumb pressing the plunger."),
    svg(`${clock(90, 90, "2–3 min")}<g transform="translate(220 96)"><rect x="-6" y="-40" width="12" height="40" rx="4" fill="#fff" stroke="${BLUE}" stroke-width="3"/><rect x="-14" y="0" width="28" height="12" rx="4" fill="${BLUE}"/></g>
      ${label(220, 150, "Second dose", INK, "middle")}${label(220, 168, "if no change", INK, "middle")}`, "A clock showing 2 to 3 minutes, then a second spray if there is no change."),
    svg(`${ground(150)}${lying(46, 150)}<path d="M120 102q10 -16 20 0t20 0t20 0" stroke="${TEAL}" stroke-width="4" fill="none" stroke-linecap="round"/>
      ${label(150, 64, "Watch breathing, not waking", TEAL, "middle")}`, "A person lying down, with lines above the chest showing you should watch their breathing."),
    svg(`${ground(156)}${lying(30, 156)}${stander(270, 156)}${label(150, 54, "Stay until help arrives", TEAL, "middle")}`, "A helper staying beside the person lying on the ground."),
  ],
  bleed: [
    callArt(label(200, 100, "Call 911 first", RED, "middle", 16), "A phone on speaker showing 911."),
    svg(`${leg(20, 128)}<circle cx="96" cy="126" r="9" fill="${RED}"/>${hands(96, 112)}${arrow(160, 34, 120, 70)}${label(168, 34, "Press hard, both hands", INK)}
      ${label(168, 54, "Do not let up", RED)}`, "Two hands pressing hard on a wound on the thigh."),
    svg(`${leg(20, 128)}<circle cx="120" cy="126" r="8" fill="${RED}"/><rect x="62" y="98" width="14" height="58" rx="5" fill="${INK}"/>
      <path d="M78 76h40" stroke="${TEAL}" stroke-width="3"/><path d="M78 70v12M118 70v12" stroke="${TEAL}" stroke-width="3"/>${label(98, 64, "2–3 in above", TEAL, "middle")}
      ${cross(192, 128)}${label(192, 180, "Not on a joint", RED, "middle")}`, "A tourniquet tightened 2 to 3 inches above the wound, not over the knee."),
    svg(`${leg(20, 140)}<rect x="62" y="110" width="14" height="58" rx="5" fill="${INK}"/><rect x="40" y="40" width="70" height="36" rx="6" fill="#fff" stroke="${INK}" stroke-width="3"/>
      ${label(75, 64, "T 14:05", INK, "middle", 15)}${arrow(75, 78, 70, 106)}${label(210, 66, "Note the time", INK, "middle")}${label(210, 86, "Do not loosen it", RED, "middle")}`, "The time written next to the tourniquet, which stays tight."),
  ],
  lifering: [
    svg(`${water(110)}${stander(60, 150)}${swimmer(250, 140)}${phone(100, 60)}${cross(150, 150)}${label(60, 186, "Stay on land", TEAL, "middle")}`, "A helper staying on land and calling for help, not going into the water."),
    svg(`${water(110)}${stander(56, 150)}<path d="M70 80q80 -60 166 46" stroke="#92400E" stroke-width="3" fill="none" stroke-dasharray="6 5"/>
      <circle cx="238" cy="128" r="16" fill="none" stroke="${RED}" stroke-width="9"/>${swimmer(268, 142)}${label(150, 40, "Reach or throw", TEAL, "middle")}`, "A helper on land throwing a floating ring on a rope to a person in the water."),
    svg(`${head(118, 112)}<path d="M176 88q24 -8 46 4" stroke="${TEAL}" stroke-width="4" fill="none" stroke-linecap="round" marker-start="url(#ah)"/>
      ${label(236, 70, "Breaths", TEAL, "middle")}`, "A head tilted back with arrows showing rescue breaths."),
    svg(`${cpr()}${label(230, 60, "On land:", INK, "middle")}${label(230, 80, "CPR if needed", INK, "middle")}`, "Hands giving chest compressions once the person is out of the water."),
  ],
  epinephrine: [
    svg(`${pen(50, 92)}<path d="M98 76v32M116 76v32M134 78v28" stroke="${SKIN_D}" stroke-width="10" stroke-linecap="round"/>${label(116, 140, "Hold the middle", TEAL, "middle")}
      ${label(230, 52, "Needle end", ORANGE, "middle")}${arrow(222, 58, 200, 80)}${cross(186, 132)}${label(230, 160, "Fingers away", RED, "middle")}`, "An auto-injector with the orange needle end marked, held by the middle with fingers away from the orange tip."),
    svg(`${pen(30, 100, { cap: false })}<rect x="222" y="85" width="46" height="30" rx="8" fill="#fff" fill-opacity=".45" stroke="#64748B" stroke-width="2"/>
      <path d="M245 62a24 24 0 1 1-18 8" stroke="${TEAL}" stroke-width="4" fill="none" marker-end="url(#ah)"/>${label(245, 146, "Twist off the clear cap", TEAL, "middle")}${label(245, 164, "at the orange end", TEAL, "middle")}`, "The clear safety cap being twisted off the end opposite the orange tip."),
    svg(`${leg(10, 150)}${pen(92, 34, { cap: false, rot: 90, s: .6 })}<path d="M104 124v-12h12" stroke="${TEAL}" stroke-width="3" fill="none"/>${label(92, 194, "click", TEAL, "middle")}${label(150, 40, "Middle of outer thigh", INK)}
      ${label(150, 60, "Right angle, until it clicks", TEAL)}`, "The orange tip pressed straight against the middle of the outer thigh at a right angle."),
    svg(`${leg(10, 150)}${clock(60, 64, "3 s")}<path d="M150 112a18 10 0 1 1-2 -1" stroke="${TEAL}" stroke-width="4" fill="none" marker-end="url(#ah)"/>
      ${label(230, 70, "Hold 3 seconds", INK, "middle")}${label(230, 90, "then massage 10 s", INK, "middle")}`, "Hold for 3 seconds after the click, then massage the spot for 10 seconds."),
  ],
};

/** Card key → tutorial art key. */
export const ART_FOR = { aed: "aed", naloxone: "naloxone", bleed: "bleed", drowning: "lifering", lifering: "lifering", "epipen-twist": "epinephrine", "epipen-jr-twist": "epinephrine" };
