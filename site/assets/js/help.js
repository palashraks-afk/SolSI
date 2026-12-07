import { shell } from "./shell.js";
import { FIRST_AID } from "./help-cards.js";
import { bindDictation } from "./help-speech.js";
import { icon } from "./icons.js";

const oldCard = location.hash.slice(1);
if (oldCard === "epinephrine") location.replace("devices.html#epinephrine");
else if (Object.hasOwn(FIRST_AID, oldCard)) location.replace("first-aid.html#" + oldCard);

shell("index.html");
const $ = id => document.getElementById(id);
const note = $("observations");
const address = $("landmark");
const voiceStatus = $("note-voice-status");
const journey = $("journey");
const stopNote = bindDictation({ button: $("speak-note"), field: note, status: voiceStatus, append: true });
const liveLink = $("live-911-link");
const host = location.hostname.toLowerCase();
const localHost = host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") ||
  host === "[::1]" || /^127\./.test(host);
const canDial = location.protocol === "https:" && !localHost;
let inPractice = false;
let answer = { breathing: null, pick: null };
let lastPlan = null;
const STORE = "fr-journey";
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const who = () => document.querySelector('input[name="who"]:checked')?.value ?? "bystander";

function updateCallButton() {
  const live = canDial && !inPractice;
  if (live) liveLink.setAttribute("href", "tel:911");
  else liveLink.removeAttribute("href");
  $("real-call").hidden = !live;
  $("practice-call").hidden = live;
  $("simulation-label").textContent = inPractice
    ? "Practice only. This button cannot dial."
    : "Demo mode. This button cannot dial.";
}

updateCallButton();

function stopVoice() {
  stopNote();
  if (voiceStatus.textContent.startsWith("Listening")) voiceStatus.textContent = "";
}

/* ---------- the journey: what it may be → do this now → equipment → where → how ---------- */

// The assessment is loaded separately so the page still gives useful next steps if it fails to load.
let planner = null;
// A failed load is forgotten, so the next "Get next steps" tries again once the connection is back.
// Browsers remember a failed module URL, so a retry uses a new one.
let tries = 0;
const loadPlanner = () => planner ??= import(tries++ ? `./journey.js?retry=${tries}` : "./journey.js").catch(() => { planner = null; return null; });
loadPlanner();

const FALLBACK = {
  level: "unclear", status: "unavailable", mayBe: [], cards: [], equipment: [], question: null,
  note: "The automatic check is unavailable right now.",
  doNow: ["If someone is not awake, not breathing normally, or you are worried, call 911 now.", "Stay with the person and follow the dispatcher."],
};

function query(extra = "") {
  return (inPractice ? "practice=1&" : "") + "from=help" + extra;
}

function equipmentCard(item, plan, self) {
  const lone = self
    ? "Ask someone nearby to bring it to you. Do not go looking for it yourself."
    : "If you are alone, stay with the person. Send a second person to fetch it.";
  return `<li class="kit-item">
    <div class="kit-head"><span class="kit-icon" aria-hidden="true">${icon(item.key, 28)}</span><h3>${esc(item.name)}</h3></div>
    ${item.exactLabel ? `<p class="kit-note">Check the exact name on the label. Steps differ between devices.</p>` : ""}
    <p class="kit-lone">${lone}</p>
    <div class="kit-actions">
      <a class="btn" href="tutorial.html?${query()}#${item.key}">How to use it</a>
      <a class="btn ghost" href="find.html?item=${item.key}&amp;near=1&amp;from=help">Find the nearest</a>
    </div>
    <p class="small">The map asks for your location after you open it. You can type a place instead.</p>
  </li>`;
}

// After a result, the form shrinks to one line so the next steps fit on a phone screen.
function compact(on) {
  const form = $("describe");
  form.classList.toggle("assessed", on);
  $("describe-summary").hidden = !on;
  $("summary-text").textContent = note.value.trim() || "Your earlier description";
}

function render(plan, { focus = true } = {}) {
  lastPlan = plan;
  if (!plan || plan.level === "empty") { journey.hidden = true; journey.replaceChildren(); compact(false); return; }
  compact(true);
  const self = who() === "self";
  const names = plan.mayBe.map(m => m.name);
  const title = names.length ? names.join(" or ")
    : plan.status === "dispatcher" ? "This could be life-threatening"
    : plan.status === "unavailable" ? "Automatic check unavailable" : "Not enough to tell";
  const why = plan.mayBe.filter(m => m.cue).map(m => `“${esc(m.cue)}”`);
  const items = self ? plan.equipment.filter(e => e.key !== "aed") : plan.equipment;
  const cardLines = plan.cards.map(c => {
    if (c.device) return "";
    const card = FIRST_AID[c.key];
    if (c.approved && !inPractice) return `<li class="card-first">${esc(card.steps.slice(0, 2).join(" "))} <a href="first-aid.html#${c.key}">All steps</a></li>`;
    if (inPractice) return `<li class="card-first practice-only"><a href="first-aid.html#${c.key}">Open the practice card: ${esc(c.title)}</a></li>`;
    return `<li class="card-pending">Step-by-step card for this is awaiting clinical review, so it is in the practice demo only.</li>`;
  }).join("");
  journey.className = `journey level-${plan.level}`;
  journey.innerHTML = `
    <div class="jr-block jr-may">
      <p class="jr-label">What it may be</p>
      <h2 id="may-title" tabindex="-1">${esc(title)}</h2>
      ${why.length ? `<p class="jr-why">Because you mentioned ${why.join(" and ")}.</p>` : ""}
      ${plan.note ? `<p class="jr-note">${esc(plan.note)}</p>` : ""}
      ${plan.question ? `<div class="jr-question" role="group" aria-labelledby="jr-q"><p id="jr-q">${esc(plan.question.text)}</p><div class="help-choices">
        ${plan.question.options.map(o => `<button type="button" class="btn ghost" data-q="${plan.question.id}" data-v="${o.value}">${esc(o.label)}</button>`).join("")}</div></div>` : ""}
      <p class="jr-hedge">${plan.status === "unavailable" ? "Use the steps below." : "Automatic check by keyword matching on this device. It is not a diagnosis and can be wrong."}</p>
    </div>
    <div class="jr-block jr-now">
      <p class="jr-label">Do this now</p>
      <ol>${plan.doNow.map(l => `<li>${esc(l)}</li>`).join("")}${cardLines}</ol>
    </div>
    <div class="jr-block jr-kit">
      <p class="jr-label">Equipment you may need</p>
      ${items.length ? `<ul class="kit-list">${items.map(i => equipmentCard(i, plan, self)).join("")}</ul>`
        : `<p>${plan.status === "dispatcher" || plan.status === "unavailable" ? "The dispatcher will tell you what to use." : "Nothing is needed to start. Stay with them and follow the dispatcher."}</p>
           <p class="small"><a href="find.html?item=aed&amp;near=1&amp;from=help">Find equipment nearby</a> · <a href="tutorial.html?${query()}">How to use equipment</a></p>`}
    </div>
    <button type="button" class="btn ghost jr-restart" id="start-over">Describe something else</button>`;
  journey.hidden = false;
  for (const b of journey.querySelectorAll("[data-q]")) b.addEventListener("click", () => {
    if (b.dataset.q === "breathing") answer.breathing = b.dataset.v; else answer.pick = b.dataset.v;
    assess();
  });
  $("start-over").addEventListener("click", () => { clearPrivateFields(); note.focus(); });
  // Only the outcome is kept for this tab, so coming back from the map or a tutorial restores it. Never the words.
  try { sessionStorage.setItem(STORE, JSON.stringify({ ...plan, mayBe: plan.mayBe.map(m => ({ ...m, cue: "" })), who: who(), practice: inPractice })); } catch {}
  if (focus) $("may-title").focus();
}

async function assess() {
  stopVoice();
  const text = note.value;
  updatePreview();
  if (!text.trim()) {
    voiceStatus.textContent = "Type or say what is happening first. You can call 911 without it.";
    note.focus();
    return;
  }
  const mod = await loadPlanner();
  let plan;
  try { plan = mod ? mod.journeyPlan(text, { who: who(), ...answer }) : FALLBACK; }
  catch { plan = FALLBACK; }
  render(plan);
}

/* ---------- the dispatcher note ---------- */

function noteText() {
  const lines = [];
  if (note.value.trim()) lines.push("What's happening: " + note.value.trim());
  if (address.value.trim()) lines.push("Where: " + address.value.trim());
  return lines.join("\n");
}
function updatePreview() {
  const text = noteText();
  $("note-preview").textContent = text;
  $("note-preview").hidden = !text;
}

function clearPrivateFields() {
  stopVoice();
  note.value = "";
  address.value = "";
  voiceStatus.textContent = "";
  $("note-status").textContent = "";
  answer = { breathing: null, pick: null };
  updatePreview();
  render(null);
  try { sessionStorage.removeItem(STORE); } catch {}
}

function setPractice(enabled) {
  clearPrivateFields();
  inPractice = enabled;
  document.body.classList.toggle("help-practice", enabled);
  updateCallButton();
  $("practice-scenario").hidden = !enabled;
  $("simulated-response").textContent = "";
  $("toggle-practice").hidden = enabled;
  $("exit-practice").hidden = !enabled;
  $("help-title").textContent = enabled ? "Practice demo" : "Describe what’s happening";
  $("report-title").textContent = enabled ? "Practice dispatcher note" : "What to tell 911";
  $("call-first").textContent = enabled ? "Try a fictional emergency. Nothing here dials." : "If someone could be in danger, call first. Follow the dispatcher.";
  $("help-title").focus();
}

liveLink.addEventListener("click", stopVoice);
$("simulate-call").addEventListener("click", () => {
  $("simulated-response").textContent = inPractice
    ? "Practice dispatcher: Where are you, and what is happening?"
    : "Simulated call. No call was placed.";
  stopVoice();
  $("report-title").focus();
});
$("describe").addEventListener("submit", e => { e.preventDefault(); answer = { breathing: null, pick: null }; assess(); });
note.addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); $("describe").requestSubmit(); } });
note.addEventListener("input", updatePreview);
address.addEventListener("input", updatePreview);
for (const r of document.querySelectorAll('input[name="who"]')) r.addEventListener("change", () => {
  $("note-prompt").textContent = who() === "self" ? "Describe what you feel in your own words." : "Use your own words for what you see or hear.";
  if (lastPlan && note.value.trim()) assess();
});
$("copy-note").addEventListener("click", async () => {
  const text = noteText();
  if (!text) { $("note-status").textContent = "The note is empty. Describe what is happening above."; return; }
  try { await navigator.clipboard.writeText(text); $("note-status").textContent = "Copied."; }
  catch {
    const range = document.createRange(); range.selectNodeContents($("note-preview"));
    getSelection().removeAllRanges(); getSelection().addRange(range);
    $("note-status").textContent = "Selected. Copy it with your device's copy command.";
  }
});
$("edit-description").addEventListener("click", () => { compact(false); note.focus(); });
$("clear-note").addEventListener("click", () => { clearPrivateFields(); $("note-status").textContent = "Cleared."; note.focus(); });
$("toggle-practice").addEventListener("click", () => setPractice(true));
$("exit-practice").addEventListener("click", () => setPractice(false));
document.addEventListener("visibilitychange", () => { if (document.hidden) stopVoice(); });
window.addEventListener("pagehide", () => { stopVoice(); note.value = ""; address.value = ""; updatePreview(); });

// Returning from the map or a tutorial: show the same next steps again (the words themselves were not kept).
if (location.hash === "#journey") {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORE) ?? "null");
    if (saved) {
      if (saved.practice) setPractice(true);
      const radio = document.querySelector(`input[name="who"][value="${saved.who}"]`);
      if (radio) radio.checked = true;
      render(saved, { focus: false });
      journey.scrollIntoView({ block: "start" });
      $("may-title").focus({ preventScroll: true });
    }
  } catch {}
}
