import { shell } from "./shell.js";
import { FIRST_AID } from "./help-cards.js";
import { bindDictation } from "./help-speech.js";
import { icon } from "./icons.js";
import { assess, emergencyFirst, equipmentLinks } from "./assessment.js";
import { handoverNote, journeyPlan, PRACTICE_SCENARIOS } from "./journey.js";

const oldCard = location.hash.slice(1);
if (oldCard === "epinephrine") location.replace("devices.html#epinephrine");
else if (Object.hasOwn(FIRST_AID, oldCard)) location.replace("first-aid.html#" + oldCard);

shell("index.html");
const $ = id => document.getElementById(id);
const note = $("observations");
const address = $("landmark");
const voiceStatus = $("note-voice-status");
const journey = $("journey");
const liveLink = $("live-911-link");
const canDial = liveLink.hasAttribute("href");
const PRACTICE_RETURN = "fr-practice-example-v1";
let inPractice = false;
let lastPlan = null;
let breathing;
let revision = 0;

const esc = value => String(value).replace(/[&<>"']/g, ch =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);
const who = () => document.querySelector('input[name="who"]:checked').value;
const stopNote = bindDictation({ button: $("speak-note"), field: note, status: voiceStatus,
  append: true, onText: noteChanged });

function updateCallButton() {
  const live = canDial && !inPractice;
  if (live) liveLink.setAttribute("href", "tel:911");
  else liveLink.removeAttribute("href");
  $("real-call").hidden = !live;
  $("practice-call").hidden = live;
  $("simulation-label").textContent = inPractice ? "Practice only. This button cannot dial." : "Demo mode. This button cannot dial.";
}

function stopVoice() {
  stopNote();
  if (voiceStatus.textContent.startsWith("Listening")) voiceStatus.textContent = "";
}

function equipmentCard(item, sample) {
  const links = equipmentLinks(item.key);
  const tutorial = new URLSearchParams({ from: "help" });
  if (inPractice) tutorial.set("practice", "1");
  if (item.tutorialId) tutorial.set("approved", item.tutorialId);
  const find = links.find + "&" + tutorial.toString();
  return `<li class="kit-item">
    <div class="kit-head"><span class="kit-icon" aria-hidden="true">${icon(item.key, 28)}</span><h3>${esc(item.name)}</h3></div>
    ${item.exactLabel ? '<p class="kit-note">Match the name and cap wording on the label.</p>' : ""}
    <p class="kit-lone">${sample ? "Fictional example. Use the directory for practice." : "Stay with the person. A second helper can use the directory."}</p>
    <div class="kit-actions">
      <a class="btn" href="tutorial.html?${esc(tutorial)}#${item.key}">How to use it</a>
      <a class="btn ghost" href="${esc(find)}">Find nearby listings</a>
      ${sample && item.key === "aed" ? '<a class="btn ghost" href="replay.html">Compare AED routes</a>' : ""}
    </div>
    <p class="small">Choose a starting point or use your location on the map page.</p>
  </li>`;
}

function compact(on) {
  $("describe").classList.toggle("assessed", on);
  $("describe-summary").hidden = !on;
  $("summary-text").textContent = note.value.trim() || "Practice example";
}

function render(plan, { focus = true } = {}) {
  lastPlan = plan;
  if (!plan || plan.level === "empty") {
    journey.hidden = true;
    journey.replaceChildren();
    compact(false);
    return;
  }
  compact(true);
  const title = plan.condition?.label ?? (
    plan.status === "checking" ? "Checking on this device" :
    plan.status === "unavailable" ? "Automatic check unavailable" :
    plan.level === "call" ? "This could be life-threatening" : "There isn’t enough information to tell"
  );
  const equipmentNote = plan.level === "call" ? "The dispatcher can tell you what to use." :
    "Follow the dispatcher if you call. You can also browse the directory or practice cards.";
  journey.className = `journey level-${plan.level}`;
  journey.innerHTML = `
    <div class="jr-block jr-now" tabindex="-1" role="group" aria-labelledby="jr-now-label">
      <p class="jr-label" id="jr-now-label">Do this now</p>
      <ol>${plan.doNow.map(line => `<li>${esc(line)}</li>`).join("")}</ol>
    </div>
    <div class="jr-block jr-may">
      <p class="jr-label">What it may be</p>
      <h2 id="may-title" tabindex="-1">${esc(title)}</h2>
      ${plan.condition ? `<p class="jr-why">${esc(plan.condition.reason)}.</p>` : ""}
      ${plan.question ? `<div class="jr-question" role="group" aria-labelledby="jr-q"><p id="jr-q">${esc(plan.question.text)}</p>
        <div class="help-choices">${plan.question.options.map(option =>
          `<button type="button" class="btn ghost" data-breathing="${option.value}">${esc(option.label)}</button>`).join("")}</div></div>` : ""}
      <p class="jr-hedge">The on-device check can miss or misread symptoms. Follow emergency guidance when someone may be in danger.</p>
    </div>
    <div class="jr-block jr-kit">
      <p class="jr-label">Equipment</p>
      ${plan.equipment ? `<ul class="kit-list">${equipmentCard(plan.equipment, plan.practiceExample)}</ul>`
        : `<p>${equipmentNote}</p><p class="small"><a href="find.html">Browse equipment</a> · <a href="tutorial.html?practice=1">Explore practice tutorials</a></p>`}
    </div>
    <button type="button" class="btn ghost jr-restart" id="start-over">Describe something else</button>`;
  journey.hidden = false;
  for (const button of journey.querySelectorAll("[data-breathing]")) {
    button.addEventListener("click", () => { breathing = button.dataset.breathing; runAssessment(); });
  }
  $("start-over").addEventListener("click", () => { clearPrivateFields(); note.focus(); });
  if (focus) (plan.level === "call" ? journey.querySelector(".jr-now") : $("may-title")).focus();
}

async function runAssessment(practiceItem) {
  stopVoice();
  const description = note.value;
  const speaker = who();
  const ticket = ++revision;
  updatePreview();
  if (!description.trim()) {
    voiceStatus.textContent = "Describe what’s happening first. You can call for help with the field blank.";
    note.focus();
    return;
  }
  const context = { speaker };
  const options = { who: speaker, breathing, practiceItem: inPractice ? practiceItem : null };
  render(journeyPlan(emergencyFirst(description, context), { ...options, waiting: true, practiceItem: null }), { focus: false });
  const result = await assess(description, context);
  if (ticket !== revision || description !== note.value) return;
  render(journeyPlan(result, options));
}

function updatePreview() {
  const text = handoverNote(note.value, address.value);
  $("note-preview").textContent = text;
  $("note-preview").hidden = !text;
}

function noteChanged() {
  revision += 1;
  breathing = undefined;
  render(null);
  updatePreview();
  updateReturn();
}

function updateReturn(category) {
  try {
    if (category) sessionStorage.setItem(PRACTICE_RETURN, category);
    else sessionStorage.removeItem(PRACTICE_RETURN);
    sessionStorage.removeItem("fr-journey");
  } catch {}
}

function clearPrivateFields() {
  stopVoice();
  note.value = "";
  address.value = "";
  voiceStatus.textContent = "";
  $("note-status").textContent = "";
  noteChanged();
}

const practiceTitles = { aed: "Fictional AED scenario", naloxone: "Fictional overdose scenario", epinephrine: "Fictional allergy scenario" };
const practiceButtons = document.querySelectorAll("[data-sample]");

function indicatePracticeSample(key) {
  $("scenario-title").textContent = practiceTitles[key] ?? "Fictional scenarios";
  $("scenario-description").textContent = PRACTICE_SCENARIOS[key] ?? "Choose an example or describe your own fictional situation.";
  for (const button of practiceButtons) button.setAttribute("aria-pressed", String(button.dataset.sample === key));
}

function setPractice(enabled) {
  clearPrivateFields();
  inPractice = enabled;
  document.body.classList.toggle("help-practice", enabled);
  updateCallButton();
  $("practice-scenario").hidden = !enabled;
  indicatePracticeSample();
  $("simulated-response").textContent = "";
  $("toggle-practice").hidden = enabled;
  $("exit-practice").hidden = !enabled;
  $("help-title").textContent = enabled ? "Practice demo" : "Describe what’s happening";
  $("report-title").textContent = enabled ? "Practice dispatcher note" : "What to tell 911";
  $("call-first").textContent = enabled ? "Try a fictional situation." : "If someone could be in danger, call first. Follow the dispatcher.";
  $("help-title").focus();
}

function showSample(key) {
  if (!inPractice || !Object.hasOwn(PRACTICE_SCENARIOS, key)) return;
  note.value = PRACTICE_SCENARIOS[key];
  indicatePracticeSample(key);
  document.querySelector('input[name="who"][value="bystander"]').checked = true;
  $("note-prompt").textContent = "Use your own words for what you see or hear.";
  breathing = undefined;
  updateReturn(key);
  runAssessment(key);
}

updateCallButton();
liveLink.addEventListener("click", stopVoice);
$("simulate-call").addEventListener("click", () => {
  $("simulated-response").textContent = inPractice
    ? "Practice dispatcher: Where are you, and what is happening?"
    : "Simulated call. No call was placed.";
  stopVoice();
  $("report-title").focus();
});
$("describe").addEventListener("submit", event => { event.preventDefault(); breathing = undefined; updateReturn(); runAssessment(); });
note.addEventListener("keydown", event => {
  if (event.key === "Enter" && !event.shiftKey && !event.isComposing) { event.preventDefault(); $("describe").requestSubmit(); }
});
note.addEventListener("input", noteChanged);
address.addEventListener("input", updatePreview);
for (const radio of document.querySelectorAll('input[name="who"]')) radio.addEventListener("change", () => {
  const hadResult = Boolean(lastPlan);
  $("note-prompt").textContent = who() === "self" ? "Describe what you feel in your own words." : "Use your own words for what you see or hear.";
  noteChanged();
  if (hadResult && note.value.trim()) runAssessment();
});
$("copy-note").addEventListener("click", async () => {
  const text = handoverNote(note.value, address.value);
  if (!text) { $("note-status").textContent = "The note is empty. Describe what is happening above."; return; }
  try { await navigator.clipboard.writeText(text); $("note-status").textContent = "Copied."; }
  catch {
    const range = document.createRange();
    range.selectNodeContents($("note-preview"));
    window.getSelection().removeAllRanges();
    window.getSelection().addRange(range);
    $("note-status").textContent = "Selected. Copy it with your device’s copy command.";
  }
});
$("edit-description").addEventListener("click", () => { noteChanged(); note.focus(); });
$("clear-note").addEventListener("click", () => { clearPrivateFields(); $("note-status").textContent = "Cleared."; note.focus(); });
$("toggle-practice").addEventListener("click", () => setPractice(true));
$("exit-practice").addEventListener("click", () => {
  setPractice(false);
  updateReturn();
  const url = new URL(location.href);
  if (url.searchParams.get("practice") === "1") {
    url.searchParams.delete("practice");
    url.searchParams.delete("sample");
    history.replaceState(history.state, "", url);
  }
});
for (const button of practiceButtons) {
  button.addEventListener("click", () => showSample(button.dataset.sample));
}
document.addEventListener("visibilitychange", () => { if (document.hidden) stopVoice(); });
window.addEventListener("pagehide", () => {
  stopVoice();
  revision += 1;
  note.value = "";
  address.value = "";
  updatePreview();
  render(null);
});

const params = new URLSearchParams(location.search);
const requestedSample = params.get("sample");
if (params.get("practice") === "1" && Object.hasOwn(PRACTICE_SCENARIOS, requestedSample)) {
  setPractice(true);
  showSample(requestedSample);
} else try {
  sessionStorage.removeItem("fr-journey");
  if (location.hash === "#journey") {
    const sample = sessionStorage.getItem(PRACTICE_RETURN);
    if (Object.hasOwn(PRACTICE_SCENARIOS, sample)) { setPractice(true); showSample(sample); }
  } else updateReturn();
} catch {}
