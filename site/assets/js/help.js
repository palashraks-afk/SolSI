import { shell } from "./shell.js";
import { ITEMS } from "./icons.js";
import { matchCardNames } from "./match.js";
import { DEVICES, FIRST_AID, canShowCard, isApproved } from "./help-cards.js";
import { bindDictation } from "./help-speech.js";

shell("index.html");

const $ = id => document.getElementById(id);
const report = $("report-title").querySelector("button");
const device = $("device-title").querySelector("button");
const note = $("observations");
const locationField = $("landmark");
const request = $("card-request");
const result = $("card-result");
const picker = $("device-picker");
const modelGroup = $("models");
const choices = $("card-choices");
const library = $("practice-library");
const matchStatus = $("match-status");
const practiceToggle = $("toggle-practice");

let practice = false;
let beat = null;
let audio = null;
let reading = null;

function stopAudio() {
  clearInterval(beat);
  beat = null;
  if (reading) {
    reading = null;
    window.speechSynthesis?.cancel();
  }
  const beatButton = $("practice-beat");
  if (beatButton) {
    beatButton.textContent = "Start 110 beat";
    $("practice-pulse").hidden = true;
  }
  const readButton = $("read-card");
  if (readButton) readButton.textContent = "Read aloud";
}

function resetCard() {
  stopAudio();
  result.replaceChildren();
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

function showMessage(title, description, moveFocus = true) {
  result.innerHTML = `<article class="steps" style="--c:#0F172A"><h3 tabindex="-1"></h3><p></p></article>`;
  const heading = result.querySelector("h3");
  heading.textContent = title;
  result.querySelector("p").textContent = description;
  if (moveFocus) heading.focus();
}

function readCard(card) {
  const speech = window.speechSynthesis;
  const status = $("read-status");
  if (reading) {
    stopAudio();
    return;
  }
  const voice = speech?.getVoices().find(candidate => candidate.localService && /^en\b/i.test(candidate.lang));
  if (!voice || !window.SpeechSynthesisUtterance) {
    status.textContent = "An on-device read-aloud voice is unavailable. The card text is above.";
    return;
  }
  stopAudio();
  status.textContent = "";
  const prefix = practice ? "Practice only. Awaiting clinical review where marked. " : "Follow the dispatcher’s instructions first. ";
  const utterance = new SpeechSynthesisUtterance(prefix + card.title + ". " + card.steps.join(" "));
  utterance.voice = voice;
  reading = utterance;
  $("read-card").textContent = "Stop reading";
  utterance.onend = utterance.onerror = () => {
    if (reading !== utterance) return;
    reading = null;
    $("read-card").textContent = "Read aloud";
  };
  speech.speak(utterance);
}

function toggleBeat(button, pulse) {
  if (beat) {
    stopAudio();
    return;
  }
  stopAudio();
  audio ??= new AudioContext();
  button.textContent = "Stop beat";
  pulse.hidden = false;
  beat = setInterval(() => {
    const oscillator = audio.createOscillator(), gain = audio.createGain();
    oscillator.frequency.value = 880;
    gain.gain.setValueAtTime(.25, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(.001, audio.currentTime + .08);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start();
    oscillator.stop(audio.currentTime + .09);
  }, 60000 / 110);
}

function showCard(key, card, selection) {
  stopAudio();
  for (const button of document.querySelectorAll("#models button, #legacy-cards button")) {
    button.setAttribute("aria-pressed", String(button === selection));
  }
  if (!canShowCard(card, practice)) {
    showMessage(card.title, "This card is awaiting clinical review and is available in the practice demo. In an emergency, follow the dispatcher and check the instructions printed on the device.");
    return;
  }

  const review = isApproved(card)
    ? `Clinically reviewed on ${card.review.date}.`
    : "Awaiting clinical review. Practice only.";
  const illustration = card.illustration ? `<figure class="device-figure">
    <span class="outer-thigh" aria-hidden="true"></span><figcaption>${card.illustration}</figcaption>
    </figure>` : "";
  const beatControls = practice && card.beat ? `<button type="button" class="btn" id="practice-beat">Start 110 beat</button>
    <span id="practice-pulse" class="pulse" hidden aria-hidden="true"></span>` : "";
  result.innerHTML = `<article class="steps" style="--c:${ITEMS[key]?.color ?? "#0F766E"}">
    <h3 tabindex="-1">${card.title}</h3>
    ${card.model ? `<p>${card.model}</p>` : ""}
    <p class="small">${review}</p>
    ${illustration}
    <ol>${card.steps.map(step => `<li>${step}</li>`).join("")}</ol>
    <div class="row"><button type="button" class="btn" id="read-card">Read aloud</button>${beatControls}</div>
    <p id="read-status" class="read-status" role="status"></p>
    <p class="small">Source ${card.sources.map(([name, url]) => `<a href="${url}">${name}</a>`).join(" · ")}</p>
    </article>`;
  $("read-card").addEventListener("click", () => readCard(card));
  $("practice-beat")?.addEventListener("click", event => toggleBeat(event.currentTarget, $("practice-pulse")));
  result.querySelector("h3").focus();
}

function unknownDevice(selection) {
  resetCard();
  selection.setAttribute("aria-pressed", "true");
  showMessage("No exact device match", "Check the name and instructions printed on the device. Tell the dispatcher what the label says and follow their instructions.");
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
  showMessage("No exact device match", "Check the name and instructions printed on the device. Tell the dispatcher what the label says and follow their instructions.");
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
  stopAudio();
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
  $("practice-guide").hidden = !practice;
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
