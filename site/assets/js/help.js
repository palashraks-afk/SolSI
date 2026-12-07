import { shell } from "./shell.js";
import { FIRST_AID } from "./help-cards.js";
import { bindDictation } from "./help-speech.js";

const oldCard = location.hash.slice(1);
if (oldCard === "epinephrine") location.replace("devices.html#epinephrine");
else if (Object.hasOwn(FIRST_AID, oldCard)) location.replace("first-aid.html#" + oldCard);

shell("index.html");
const $ = id => document.getElementById(id);
const note = $("observations");
const address = $("landmark");
const voiceStatus = $("note-voice-status");
const stopNote = bindDictation({ button: $("speak-note"), field: note, status: voiceStatus, append: true });

function stopVoice() {
  stopNote();
  if (voiceStatus.textContent.startsWith("Listening")) voiceStatus.textContent = "";
}

function clearPrivateFields() {
  stopVoice();
  note.value = "";
  address.value = "";
  voiceStatus.textContent = "";
}

function setPractice(enabled) {
  clearPrivateFields();
  $("real-call").hidden = enabled;
  $("practice-call").hidden = !enabled;
  $("practice-scenario").hidden = !enabled;
  $("simulated-response").textContent = "";
  $("toggle-practice").hidden = enabled;
  $("exit-practice").hidden = !enabled;
  $("help-title").textContent = enabled ? "Practice demo" : "Emergency help";
  $("report-title").textContent = enabled ? "Practice dispatcher note" : "What to tell 911";
  $("call-first").textContent = enabled ? "Try a fictional emergency." : "Call first. Follow the dispatcher.";
  $("help-title").focus();
}

$("real-call").querySelector("a").addEventListener("click", stopVoice);
$("simulate-call").addEventListener("click", () => {
  $("simulated-response").textContent = "Practice dispatcher: Where are you, and what is happening? Read your note when you’re ready.";
  stopVoice();
  $("report-title").focus();
});
$("toggle-practice").addEventListener("click", () => setPractice(true));
$("exit-practice").addEventListener("click", () => setPractice(false));
document.addEventListener("visibilitychange", () => { if (document.hidden) stopVoice(); });
window.addEventListener("pagehide", clearPrivateFields);
