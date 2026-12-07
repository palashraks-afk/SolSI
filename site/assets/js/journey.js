// The Help journey: what it may be → do this now → equipment you may need.
// Pure logic, no DOM. It only selects fixed strings and card keys; it never writes clinical text of its own.
// The decision comes from triage.js (local keyword matching on this device; no model call, no network).
import { triage } from "./triage.js";
import { FIRST_AID, isApproved } from "./help-cards.js";

/** Plain names for what triage can suggest. "May be", never a diagnosis. */
export const NAMES = {
  aed: "Not breathing normally",
  choking: "Choking",
  naloxone: "Possible opioid overdose",
  epinephrine: "Possible severe allergic reaction",
  bleed: "Heavy bleeding",
  stroke: "Possible stroke",
  seizure: "Seizure",
  heat: "Heat emergency",
  burn: "Burn",
  drowning: "Someone in or pulled from the water",
  poison: "Possible poisoning",
};

/** Situations where calling first is always right, whoever is describing. */
const CALL_NOW = new Set(["aed", "choking", "naloxone", "epinephrine", "bleed", "stroke", "drowning", "poison"]);

/** Equipment that helps with a situation. Keys are Find item keys. */
export const EQUIPMENT = {
  aed: { key: "aed", name: "AED (defibrillator)", short: "AED" },
  naloxone: { key: "naloxone", name: "Naloxone (Narcan)", short: "naloxone" },
  epinephrine: { key: "epinephrine", name: "Epinephrine auto-injector (for example EpiPen)", short: "epinephrine auto-injector" },
  bleed: { key: "bleed", name: "Bleeding-control kit with a tourniquet", short: "bleeding-control kit" },
  drowning: { key: "lifering", name: "Life ring or something that floats", short: "life ring" },
};

// Highlighting only: shows the person which of their own words prompted the suggestion. It does not affect the decision.
const CUE_WORDS = {
  aed: /not breathing(?: normally)?|stopped breathing|no longer breathing|isn'?t breathing|only gasping|no pulse|unresponsive|unconscious|passed out|collapsed/,
  choking: /chok\w*|stuck in (?:his |her |their |the )?(?:throat|airway)/,
  naloxone: /opioid\w*|fentanyl|heroin|overdos\w*|narcan|naloxone/,
  epinephrine: /anaphyla\w*|allergic reaction|throat (?:is )?(?:closing|swelling|swollen)|tongue (?:is )?swelling|hives|bee sting|peanuts?|epi ?pen/,
  bleed: /bleed\w*(?: a lot| heavily| won'?t stop)?|blood\w*|deep (?:cut|gash)|spurting|gushing/,
  stroke: /droop\w*(?: face)?|face droop\w*|slurr\w*(?: speech| words)?|one (?:side|arm)[^.]{0,18}(?:weak|numb)|stroke/,
  seizure: /seizure|convuls\w*|fitting/,
  heat: /heat[ -]?stroke|heat exhaustion|overheat\w*|very hot/,
  burn: /burn\w*|scald\w*|on fire/,
  drowning: /drown\w*|(?:pulled|fell) (?:from|into|in) (?:the )?(?:water|pool|lake|river)/,
  poison: /poison\w*|bleach|chemical\w*|cleaner|pesticide|carbon monoxide|too many (?:pills|tablets)/,
};

export function cue(text, key) {
  if (!CUE_WORDS[key]) return "";
  const found = [...String(text).toLowerCase().replace(/[’‘]/g, "'").matchAll(new RegExp(CUE_WORDS[key].source, "g"))].map(m => m[0]);
  return [...new Set(found)].slice(0, 2).join("” and “");
}

const CALL = "Call 911 now. Put the phone on speaker and follow the dispatcher.";
const CALL_IF = "Call 911 if it could be serious, or if you are not sure.";
const STAY = "Stay with the person. Do not leave them alone.";
const SELF_CALL = "Call 911 now and tell them what you feel. Stay on the line.";

/**
 * Builds the journey from a description.
 * opts.who: "bystander" (helping someone) or "self" (it is me).
 * opts.breathing: answer to the follow-up question, "yes" | "no" | "unsure".
 * opts.pick: a card key the person chose when more than one fitted.
 * Returns { level, status, mayBe[], doNow[], equipment[], cards[], question, note }.
 */
export function journeyPlan(text, { who = "bystander", breathing = null, pick = null } = {}) {
  const self = who === "self";
  let result = triage(text);
  // Follow-up answer for an unclear description from a bystander.
  if (result.status === "unclear" && !self && (breathing === "no" || breathing === "unsure")) {
    result = { status: "dispatcher", cards: breathing === "no" ? ["aed"] : [], asked: true };
  }
  if (result.status === "ambiguous" && pick && result.cards.includes(pick)) result = { status: "possible", cards: [pick], picked: true };
  const { status } = result;
  const cards = result.cards ?? [];
  const plan = { status, level: "empty", mayBe: [], doNow: [], equipment: [], cards: [], question: null, note: "" };
  if (status === "empty") return plan;

  const urgent = status === "dispatcher" || cards.some(k => CALL_NOW.has(k));
  plan.level = status === "unclear" ? "unclear" : urgent ? "call" : "check";

  // What it may be.
  if (cards.length) {
    plan.mayBe = cards.map(key => ({ key, name: NAMES[key] ?? key, cue: result.asked ? "" : cue(text, key) }));
  }
  if (status === "dispatcher") {
    plan.note = cards.length
      ? "More than one serious sign was described. The dispatcher can tell what matters most."
      : result.asked ? "You said the person may not be breathing normally." : "The description includes signs that need a dispatcher's guidance right away.";
  } else if (status === "ambiguous") {
    plan.note = "More than one thing could be happening.";
    plan.question = { id: "pick", text: "Which fits best?", options: cards.map(key => ({ value: key, label: NAMES[key] ?? key })) };
  } else if (status === "unclear") {
    plan.note = "There isn't enough in the description to suggest a cause.";
    if (!self) plan.question = { id: "breathing", text: "Is the person awake and breathing normally?", options: [
      { value: "yes", label: "Yes" }, { value: "no", label: "No" }, { value: "unsure", label: "Not sure" }] };
  }

  // Do this now. Dispatcher-first wording only, unless a card has been clinically reviewed.
  if (self) plan.doNow.push(urgent || status === "unclear" ? SELF_CALL : CALL_IF);
  else plan.doNow.push(urgent ? CALL : status === "unclear" ? "If they are not awake, not breathing normally, or you are worried, call 911 now." : CALL_IF);
  if (!self) plan.doNow.push(STAY);
  if (status === "unclear" && breathing === "yes") plan.doNow.push("Watch their breathing and stay with them until help arrives or they recover.");

  // Reviewed cards can add their own steps; unreviewed ones stay in practice.
  for (const key of status === "possible" ? cards : []) {
    const card = FIRST_AID[key];
    plan.cards.push({ key, title: card?.title ?? NAMES[key], approved: Boolean(card && isApproved(card)), device: key === "epinephrine" });
  }

  // Equipment you may need.
  const seen = new Set();
  for (const key of cards) {
    const item = EQUIPMENT[key];
    if (!item || seen.has(item.key)) continue;
    seen.add(item.key);
    plan.equipment.push({ ...item, situation: key, exactLabel: key === "epinephrine" });
  }
  if (status === "dispatcher" && !cards.length && !result.asked) plan.note += " The dispatcher will tell you what to use.";
  return plan;
}

/** The note a person reads to the dispatcher: their own words, then the place, nothing invented. */
export function handoverNote(text, place) {
  const lines = [];
  if (String(text).trim()) lines.push("What's happening: " + String(text).trim());
  if (String(place).trim()) lines.push("Where: " + String(place).trim());
  return lines.join("\n");
}
