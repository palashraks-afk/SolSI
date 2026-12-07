import { shell } from "./shell.js";
import { matchCardNames } from "./match.js";
import { DEVICES, FIRST_AID, isApproved } from "./help-cards.js";
import { bindDictation } from "./help-speech.js";
import { createCardView } from "./card-view.js";

shell("index.html");

const $ = id => document.getElementById(id);
const report = $("report-title").querySelector("button");
const device = $("device-title").querySelector("button");
const note = $("observations");
const locationField = $("landmark");
const request = $("card-request");
const cardView = createCardView($("card-result"));
const picker = $("device-picker");
const modelGroup = $("models");
const choices = $("card-choices");
const library = $("practice-library");
const matchStatus = $("match-status");
const practiceToggle = $("toggle-practice");

let practice = false;
function resetCard() {
  cardView.clear();
  picker.hidden = true;
  for (const button of document.querySelectorAll("#card-choices button, #models button, #legacy-cards button")) {
    button.setAttribute("aria-pressed", "false");
  }
}

function choice(box, title, action, subtitle) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "btn ghost";
  button.textContent = title;
  button.setAttribute("aria-pressed", "false");
  if (subtitle) {
    const line = document.createElement("span");
    line.className = "model-label";
    line.textContent = subtitle;
    button.append(line);
  }
  button.addEventListener("click", () => {
    cancelSpeech();
    action(button);
  });
  box.append(button);
  return button;
}

function showCard(key, card, selection) {
  for (const button of document.querySelectorAll("#models button, #legacy-cards button")) {
    button.setAttribute("aria-pressed", String(button === selection));
  }
  cardView.show(key, card, practice);
}

function unknownDevice(selection) {
  resetCard();
  selection.setAttribute("aria-pressed", "true");
  cardView.message("No exact device match", "Check the name and instructions printed on the device. Tell the dispatcher what the label says and follow their instructions.");
}

function openPicker(moveFocus) {
  resetCard();
  familyChoice.setAttribute("aria-pressed", "true");
  picker.hidden = false;
  if (moveFocus) $("device-picker-title").focus();
}

const familyChoice = choice(choices, "EpiPen or EpiPen Jr", () => openPicker(true));
choice(choices, "Other device or unsure", unknownDevice);
for (const [key, card] of Object.entries(DEVICES)) {
  choice(modelGroup, card.title, button => showCard(key, card, button), card.model);
}
choice(modelGroup, "Different model, trainer, or unsure", button => {
  for (const model of modelGroup.children) model.setAttribute("aria-pressed", String(model === button));
  cardView.message("No exact device match", "Check the name and instructions printed on the device. Tell the dispatcher what the label says and follow their instructions.");
});
const firstAidChoices = new Map();
for (const [key, card] of Object.entries(FIRST_AID)) {
  firstAidChoices.set(key, choice($("legacy-cards"), card.title, button => showCard(key, card, button)));
}
const reviewedChoices = new Map();
for (const [key, card] of Object.entries(FIRST_AID)) {
  if (isApproved(card)) reviewedChoices.set(key, choice(choices, card.title, button => showCard(key, card, button)));
}

function findCard({ uncertain = false, moveFocus = false } = {}) {
  resetCard();
  if (uncertain) {
    matchStatus.textContent = "Check the transcript above or choose a card below.";
    return;
  }
  const matches = matchCardNames(request.value);
  if (matches.length === 1 && matches[0] === "epinephrine") {
    matchStatus.textContent = "One card family found. Choose the exact model.";
    openPicker(moveFocus);
    return;
  }
  const visible = practice ? firstAidChoices : reviewedChoices;
  if (matches.includes("epinephrine")) familyChoice.setAttribute("aria-pressed", "true");
  for (const key of matches) visible.get(key)?.setAttribute("aria-pressed", "true");
  if (practice && matches.some(key => firstAidChoices.has(key))) library.open = true;
  if (matches.length > 1) {
    matchStatus.textContent = "More than one card could match. Edit your request or choose a card manually.";
  } else if (visible.has(matches[0])) {
    matchStatus.textContent = "A card name matched. Select the highlighted choice to open it.";
  } else if (matches.length) {
    matchStatus.textContent = "That card is awaiting clinical review and is available in the practice demo.";
  } else {
    matchStatus.textContent = "No card name matched. Edit your request or use the choices below.";
  }
}

const stopNote = bindDictation({ button: $("speak-note"), field: note, status: $("note-voice-status"), append: true });
const stopRequest = bindDictation({
  button: $("speak-request"), field: request, status: $("request-voice-status"),
  onText: ({ uncertain }) => findCard({ uncertain }),
});

function cancelSpeech() {
  stopNote();
  stopRequest();
  for (const id of ["note-voice-status", "request-voice-status"]) {
    const status = $(id);
    if (status.textContent.startsWith("Listening")) status.textContent = "";
  }
  cardView.stopAudio();
}

function setPath(active) {
  cancelSpeech();
  for (const button of [report, device]) {
    const expanded = button === active;
    button.setAttribute("aria-expanded", String(expanded));
    $(button.getAttribute("aria-controls")).hidden = !expanded;
  }
}

function clearPrivateFields() {
  cancelSpeech();
  for (const field of [note, locationField, request]) field.value = "";
  for (const id of ["note-voice-status", "request-voice-status", "match-status"]) $(id).textContent = "";
  resetCard();
}

function setPractice(enabled) {
  clearPrivateFields();
  const bystander = document.querySelector('input[value="bystander"]');
  bystander.checked = true;
  bystander.dispatchEvent(new Event("change", { bubbles: true }));
  practice = enabled;
  document.body.classList.toggle("help-practice", practice);
  $("real-call").hidden = practice;
  $("practice-call").hidden = !practice;
  $("practice-scenario").hidden = !practice;
  $("simulated-response").textContent = "";
  library.hidden = !practice;
  library.open = false;
  practiceToggle.textContent = practice ? "Exit practice demo" : "Try the practice demo";
  $("help-title").textContent = practice ? "Practice demo" : "Help someone";
  setPath(null);
  $("help-title").focus();
}

for (const button of [report, device]) {
  button.addEventListener("click", () => setPath(button.getAttribute("aria-expanded") === "true" ? null : button));
}
document.querySelector("fieldset").addEventListener("change", event => {
  $("note-prompt").textContent = event.target.value === "self"
    ? "Describe what you feel in your own words. Leave unknown details blank."
    : "Describe what you see or hear in your own words. Leave unknown details blank.";
});
$("search-cards").addEventListener("click", () => {
  stopRequest();
  findCard({ moveFocus: true });
});
request.addEventListener("keydown", event => {
  if (event.key === "Enter" && !event.isComposing) {
    event.preventDefault();
    $("search-cards").click();
  }
});
request.addEventListener("input", () => {
  resetCard();
  matchStatus.textContent = "";
});
$("real-call").querySelector("a").addEventListener("click", cancelSpeech);
$("simulate-call").addEventListener("click", () => {
  $("simulated-response").textContent = "Practice dispatcher: Where are you, and what is happening? Read your note when you’re ready.";
  setPath(report);
  report.focus();
});
practiceToggle.addEventListener("click", () => setPractice(!practice));
document.addEventListener("visibilitychange", () => { if (document.hidden) cancelSpeech(); });
window.addEventListener("pagehide", clearPrivateFields);

// Historical Help anchors can open the chooser, with instructions behind the same review gate.
const oldCard = location.hash.slice(1);
if (oldCard === "epinephrine" || Object.hasOwn(FIRST_AID, oldCard)) {
  setPath(device);
  if (oldCard === "epinephrine") openPicker(false);
}
