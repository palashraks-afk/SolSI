import { shell } from "./shell.js";
import { DEVICES, FIRST_AID } from "./help-cards.js";
import { createCardView } from "./card-view.js";

shell("first-aid.html");

const list = document.getElementById("card-list");
const detail = document.getElementById("card-detail");
const situations = document.getElementById("situations");
const picker = document.getElementById("exact-models");
const models = document.getElementById("library-models");
const cardView = createCardView(document.getElementById("library-card"), "h2");

const labels = {
  aed: "Not breathing normally",
  seizure: "Seizure",
  choking: "Choking",
  bleed: "Heavy bleeding",
  stroke: "Signs of a stroke",
  naloxone: "Suspected opioid overdose",
  burn: "Burn",
  drowning: "Someone in the water",
  poison: "Poisoning",
  heat: "Heat emergency",
};

for (const [key, label] of Object.entries(labels)) {
  const link = document.createElement("a");
  link.className = "situation-link";
  link.href = "#" + key;
  link.textContent = label;
  const arrow = document.createElement("span");
  arrow.textContent = "→";
  arrow.setAttribute("aria-hidden", "true");
  link.append(arrow);
  situations.append(link);
}

function selectModel(selection) {
  for (const button of models.children) {
    button.setAttribute("aria-pressed", String(button === selection));
  }
}

for (const [key, card] of Object.entries(DEVICES)) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "btn ghost";
  button.textContent = card.title;
  button.setAttribute("aria-pressed", "false");
  const label = document.createElement("span");
  label.className = "model-label";
  label.textContent = card.model;
  button.append(label);
  button.addEventListener("click", () => {
    selectModel(button);
    cardView.show(key, card, true);
  });
  models.append(button);
}

const other = document.createElement("button");
other.type = "button";
other.className = "btn ghost";
other.textContent = "Different device or unsure";
other.setAttribute("aria-pressed", "false");
other.addEventListener("click", () => {
  selectModel(other);
  cardView.message("No exact match", "Read the instructions printed on the device. In an emergency, tell the dispatcher what the label says.");
});
models.append(other);

function openCard(moveFocus) {
  cardView.clear();
  selectModel(null);
  const key = location.hash.slice(1);
  const choosingDevice = key === "epinephrine";
  const choosingSituation = Object.hasOwn(FIRST_AID, key);
  list.hidden = choosingDevice || choosingSituation;
  detail.hidden = !list.hidden;
  picker.hidden = !choosingDevice;
  if (choosingDevice) document.getElementById("model-title").focus();
  if (choosingSituation) cardView.show(key, FIRST_AID[key], true);
  if (!list.hidden && moveFocus) document.getElementById("situation-heading").focus();
}

openCard(false);
window.addEventListener("hashchange", () => openCard(true));
window.addEventListener("pagehide", cardView.stopAudio);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) cardView.stopAudio();
});
