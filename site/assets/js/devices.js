import { shell } from "./shell.js";
import { icon } from "./icons.js";
import { findEquipment } from "./aliases.js";
import { bindDictation } from "./help-speech.js";
import { attachEquipmentViewer } from "./equipment-viewer.js";
import { connectStory } from "./story-scroll.js";

shell("devices.html");

const catalog = {
  aed: {
    title: "AED (defibrillator)",
    intro: "A portable device that checks a heart rhythm and can give a shock when needed.",
    practice: "aed",
  },
  naloxone: {
    title: "Naloxone nasal spray",
    intro: "A nasal spray used to reverse an opioid overdose. Narcan is one brand name.",
    practice: "naloxone",
  },
  epinephrine: {
    title: "Epinephrine auto-injector",
    intro: "A device that holds epinephrine for a severe allergic reaction. EpiPen and EpiPen Jr are two examples. Match the name and cap wording on the label for the practice card.",
    practice: "epinephrine",
  },
  bleed: {
    title: "Bleeding-control kit",
    intro: "A kit for heavy bleeding. It may include gauze, dressings, and a tourniquet like the one shown here.",
    practice: "bleed",
  },
  firstaid: {
    title: "First-aid kit",
    intro: "A container for basic supplies such as bandages, gauze, and gloves. Contents vary by kit.",
  },
  extinguisher: {
    title: "Fire extinguisher",
    intro: "A handheld cylinder with a handle and a nozzle or hose. Its label identifies which types of fire it is designed for.",
  },
  lifering: {
    title: "Life ring",
    intro: "A floating ring found near water. Some are attached to a rope or stored at a marked rescue station.",
    practice: "drowning",
  },
  phone: {
    title: "Emergency phone",
    intro: "A fixed phone or call box for requesting help. It may be marked SOS or have a help button.",
  },
};
const KEYS = Object.keys(catalog);
const TUTORIALS = new Set(["aed", "naloxone", "epinephrine", "bleed", "lifering"]);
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

// typing: suggestions update as you type and stay quiet when nothing matches yet.
function search({ uncertain = false, typing = false } = {}) {
  clearMatches();
  if (uncertain) {
    status.textContent = "Check your words above, or choose a device below.";
    return;
  }
  const found = findEquipment(field.value, KEYS);
  if (!found.length) {
    if (!typing) status.textContent = "No device name matched. Try another name, such as Narcan, EpiPen or defibrillator, or browse below.";
    return;
  }
  status.textContent = typing ? `${found.length} ${found.length === 1 ? "match" : "matches"} below.`
    : found.length === 1 ? "Choose the match to see the device." : "More than one device matched. Choose the one you meant.";
  for (const { key, name } of found) {
    const item = document.createElement("li");
    const a = link("#" + key, catalog[key].title);
    // Say which name matched when it is not in the title, for example "Narcan".
    if (!catalog[key].title.toLowerCase().includes(name.toLowerCase())) a.append(Object.assign(document.createElement("span"), { className: "small", textContent: ` (${name})` }));
    item.append(a);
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
field.addEventListener("input", () => (field.value.trim().length >= 2 ? search({ typing: true }) : clearMatches()));

function attachModelStory(key) {
  viewer.innerHTML = `<div class="scroll-story model-story">
    <div class="story-stage model-story-stage"></div>
    <ol class="story-chapters">
      <li data-story-step><button type="button">Front view</button><p>Look at the face of the equipment and the markings shown on the model.</p></li>
      <li data-story-step><button type="button">Side view</button><p>Rotate to see the shape and depth from the side.</p></li>
      <li data-story-step><button type="button">Top view</button><p>Look down at the model to see its overall shape.</p></li>
    </ol>
  </div>`;
  const story = viewer.firstElementChild, stage = story.firstElementChild;
  let stopStory = () => {};
  const poses = [[0, .06], [1.35, .12], [.45, 1.15]];
  const stopViewer = attachEquipmentViewer(stage, key, false, setPose => {
    stopStory = connectStory(story, index => setPose(...poses[index]));
  });
  if (!stage.querySelector("canvas")) story.querySelector(".story-chapters").hidden = true;
  return () => {
    stopStory();
    stopViewer();
  };
}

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
  if (TUTORIALS.has(key)) actions.append(link("tutorial.html?practice=1&from=devices#" + key, "How to use it (practice)", "btn ghost"));
  actions.append(link("find.html?item=" + key, "Look up mapped locations", "btn ghost"));
  if (key !== "epinephrine") endViewer = attachModelStory(key === "lifering" ? "drowning" : key);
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
