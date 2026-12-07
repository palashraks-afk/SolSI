import { shell } from "./shell.js";
import { icon } from "./icons.js";
import { match } from "./match.js";
import { bindDictation } from "./help-speech.js";
import { attachEquipmentViewer } from "./equipment-viewer.js";

shell("devices.html");

const catalog = {
  aed: {
    title: "AED (defibrillator)",
    intro: "A portable device that checks a heart rhythm and can give a shock when needed.",
    names: /\baed\b|defibrillator/i,
    practice: "aed",
  },
  naloxone: {
    title: "Naloxone nasal spray",
    intro: "A nasal spray used to reverse an opioid overdose. Narcan is one brand name.",
    names: /\bnarcan\b|\bnaloxone\b/i,
    practice: "naloxone",
  },
  epinephrine: {
    title: "Epinephrine auto-injector",
    intro: "A device that holds epinephrine for a severe allergic reaction. EpiPen and EpiPen Jr are two examples. Match the name and cap wording on the label for the practice card.",
    names: /\bepinephrine\b|\bepi[ -]?pen\b/i,
    practice: "epinephrine",
  },
  bleed: {
    title: "Bleeding-control kit",
    intro: "A kit for heavy bleeding. It may include gauze, dressings, and a tourniquet like the one shown here.",
    names: /\bbleeding[ -]control\b|\btourniquet\b/i,
    practice: "bleed",
  },
  firstaid: {
    title: "First-aid kit",
    intro: "A container for basic supplies such as bandages, gauze, and gloves. Contents vary by kit.",
    names: /\bfirst[ -]?aid\b/i,
  },
  extinguisher: {
    title: "Fire extinguisher",
    intro: "A handheld cylinder with a handle and a nozzle or hose. Its label identifies which types of fire it is designed for.",
    names: /\bextinguisher\b/i,
  },
  lifering: {
    title: "Life ring",
    intro: "A floating ring found near water. Some are attached to a rope or stored at a marked rescue station.",
    names: /\b(?:life|rescue)[ -]?ring\b|\bring buoy\b/i,
    practice: "drowning",
  },
  phone: {
    title: "Emergency phone",
    intro: "A fixed phone or call box for requesting help. It may be marked SOS or have a help button.",
    names: /\b(?:emergency|sos) (?:phone|call box)\b|\bcall box\b/i,
  },
};
const names = Object.fromEntries(Object.entries(catalog).map(([key, device]) => [key, device.names]));
const $ = id => document.getElementById(id);
const directory = $("device-directory");
const detail = $("device-detail");
const field = $("device-name");
const matches = $("device-matches");
const status = $("device-match-status");
const viewer = $("selected-viewer");
let endViewer;

function link(href, label, className = "") {
  return Object.assign(document.createElement("a"), { href, textContent: label, className });
}

for (const [key, device] of Object.entries(catalog)) {
  const tile = link("#" + key, "", "device-tile");
  const badge = document.createElement("span");
  badge.className = "device-icon";
  badge.innerHTML = icon(key, 27);
  tile.append(badge, document.createTextNode(device.title));
  $("device-tiles").append(tile);
}

function clearMatches() {
  matches.replaceChildren();
  matches.hidden = true;
  status.textContent = "";
}

function search({ uncertain = false } = {}) {
  clearMatches();
  if (uncertain) {
    status.textContent = "Check your words above, or choose a device below.";
    return;
  }
  const keys = match(field.value, names);
  if (!keys.length) {
    status.textContent = "No device name matched. Try another name or browse below.";
    return;
  }
  status.textContent = keys.length === 1 ? "Choose the match to see the device." :
    "More than one device matched. Choose the one you meant.";
  for (const key of keys) {
    const item = document.createElement("li");
    item.append(link("#" + key, catalog[key].title));
    matches.append(item);
  }
  matches.hidden = false;
}

const stopSpeech = bindDictation({
  button: $("speak-device"),
  field,
  status: $("device-voice-status"),
  onText: search,
});
$("find-device").addEventListener("click", () => {
  stopSpeech();
  search();
});
field.addEventListener("keydown", event => {
  if (event.key === "Enter" && !event.isComposing) {
    event.preventDefault();
    $("find-device").click();
  }
});
field.addEventListener("input", clearMatches);

function openDevice(focus) {
  stopSpeech();
  endViewer?.();
  endViewer = null;
  viewer.replaceChildren();
  const key = location.hash.slice(1);
  const device = Object.hasOwn(catalog, key) ? catalog[key] : null;
  detail.hidden = !device;
  directory.hidden = Boolean(device);
  if (!device) {
    if (focus) $("browse-devices").focus();
    return;
  }
  const heading = $("selected-device");
  heading.textContent = device.title;
  $("selected-description").textContent = device.intro;
  const actions = $("selected-links");
  actions.replaceChildren();
  if (device.practice) {
    const label = key === "epinephrine" ? "Choose the exact device" : "Open practice card";
    actions.append(link("first-aid.html#" + device.practice, label, "btn"));
  }
  actions.append(link("find.html?item=" + key, "Look up mapped locations", "btn ghost"));
  if (key !== "epinephrine") endViewer = attachEquipmentViewer(viewer, key === "lifering" ? "drowning" : key);
  if (focus) heading.focus();
}

openDevice(Boolean(location.hash));
window.addEventListener("hashchange", () => openDevice(true));
document.addEventListener("visibilitychange", () => { if (document.hidden) stopSpeech(); });
window.addEventListener("pagehide", () => {
  stopSpeech();
  field.value = "";
  $("device-voice-status").textContent = "";
  clearMatches();
});
