// Help's structured, on-device handoff. Emergency actions are available before model loading.
import { isApproved } from "./help-cards.js";
import { triage } from "./triage.js";

export const ASSESSMENT_VERSION = 1;
const MAX_ASSESSMENT_LENGTH = 300;
const normalize = value => typeof value === "string" ? value.toLowerCase().replace(/[’‘]/g, "'").trim() : "";
const unresponsive = /\b(?:unresponsive|unconscious|can't (?:wake|be woken)|can(?:not| no longer) (?:wake|be woken)|won't wake|will not wake|not (?:waking|responding))\b/;
const abnormalBreathing = /\b(?:(?:not|no longer|stopped|isn't|wasn't|aren't) breathing|no breath(?:s|ing)?|only gasping|gasping for (?:air|breath)|chest (?:is )?not (?:rising|moving))\b/;
const strokeSigns = /\b(?:face droop(?:s|ing)?|(?:one side of (?:my|his|her|their|the) face|(?:my|his|her|their|the) face) (?:is )?droop(?:s|ing)?|slurred speech|slurring (?:my|his|her|their) words|one arm (?:is |went )?(?:weak|numb))\b/;
const opioid = /\b(?:opioids?|fentanyl|heroin|oxycodone|hydrocodone|morphine)\b/;
const overdoseSigns = /\b(?:slow(?:ed)? breathing|breathing (?:very )?slowly|barely breathing|pinpoint pupils|blue (?:lips|nails))\b/;
const redFlags = /\b(?:can't breathe|cannot breathe|difficulty breathing|trouble breathing|struggling to breathe|severe shortness of breath|(?:can't|cannot) feel (?:a|the|their|his|her) pulse|chest (?:pain|pressure|tightness)|blue lips|bleeding heavily|heavy bleeding|bleeding (?:won't|will not) stop|throat (?:is )?(?:closing|swelling)|tongue (?:is )?(?:swelling|swollen)|drowning|suspected overdose|anaphylaxis|severe allergic reaction)\b/;
const ageUncertain = /\b(?:baby|infant|newborn|child|kid|toddler|teen(?:ager)?|(?:[0-9]|1[0-7])[ -](?:years?[ -]old|year-old|yo)|\d+[ -](?:days?|weeks?|months?)[ -]old)\b/;
const uncertainContext = /\b(?:practice|fictional|hypothetical|training|yesterday|last (?:night|week|month|year)|history of|used to|what if|no signs?|no longer (?:gasping|unresponsive)|(?:no|not|without) (?:unresponsive(?:ness)?|unconscious(?:ness)?|gasping|slurring|slurred speech|face droop)|(?:no|not taking|without) (?:any )?(?:opioids?|fentanyl|heroin|oxycodone|hydrocodone|morphine))\b/;
const normalBreathing = /\bbreathing (?:normally|fine|again)\b/;

const CONDITIONS = {
  aed: { id: "cardiac-arrest", label: "Possible cardiac arrest", reason: "Collapse or unresponsiveness with abnormal breathing", equipment: "aed" },
  naloxone: { id: "opioid-overdose", label: "Possible opioid overdose", reason: "Opioids mentioned with concerning signs", equipment: "naloxone" },
  stroke: { id: "stroke", label: "Possible stroke", reason: "Face, arm, or speech changes", equipment: null },
};

// Add entries only once the condition, actions, applicability, and any paired tutorial are signed off.
const REVIEWED_GUIDANCE = Object.freeze({});
const PRACTICE_CARDS = { aed: "aed", naloxone: "naloxone", epinephrine: "epinephrine", bleed: "bleed", lifering: "drowning" };

export function equipmentLinks(category) {
  if (!Object.hasOwn(PRACTICE_CARDS, category)) return null;
  return {
    find: "find.html?item=" + category + "&near=1",
    practice: "first-aid.html#" + PRACTICE_CARDS[category],
  };
}

export function emergencyFirst(description, { speaker } = {}) {
  const text = normalize(description);
  const observed = triage(text);
  const urgent = abnormalBreathing.test(text) || unresponsive.test(text) ||
    redFlags.test(text) || strokeSigns.test(text) || (opioid.test(text) && overdoseSigns.test(text)) || observed.status === "dispatcher" ||
    observed.cards.some(card => ["aed", "choking", "drowning", "poison", "stroke"].includes(card));
  const bystander = speaker === "bystander";
  return {
    schemaVersion: ASSESSMENT_VERSION,
    urgency: urgent ? "emergency" : "undetermined",
    escalation: urgent ? "call-local-emergency-now" : "call-local-emergency-if-danger",
    immediateActionIds: urgent
      ? ["call-local-emergency", "follow-dispatcher", ...(bystander ? ["stay-with-person"] : [])]
      : ["seek-medical-help-if-concerned"],
    condition: null,
    assessmentStatus: text ? "uncertain" : "empty",
    equipment: null,
    tutorialId: null,
  };
}

function conditionFor(text, speaker) {
  if (text.length > MAX_ASSESSMENT_LENGTH || uncertainContext.test(text) ||
      normalBreathing.test(text.replace(new RegExp(abnormalBreathing.source, "g"), ""))) return null;
  const observed = triage(text);
  const stroke = strokeSigns.test(text) && !abnormalBreathing.test(text);
  const naloxone = speaker === "bystander" && opioid.test(text) &&
    (unresponsive.test(text) || overdoseSigns.test(text)) && !abnormalBreathing.test(text);
  const aed = speaker === "bystander" && (unresponsive.test(text) || /\bcollapsed\b/.test(text)) &&
    abnormalBreathing.test(text) && !opioid.test(text);
  const candidates = Object.entries({ aed, naloxone, stroke }).filter(([, matches]) => matches);
  if (candidates.length !== 1) return null;
  const [key] = candidates[0];
  if (key !== "stroke" && ageUncertain.test(text)) return null;
  return observed.cards.every(card => card === key) ? key : null;
}

function approvedEquipment(guidance, condition, text, context, tutorials) {
  const category = condition.equipment;
  if (!category || !guidance || !isApproved(guidance) || guidance.conditionId !== condition.id ||
      guidance.category !== category || guidance.ageBand !== "adult" || context.speaker !== "bystander" ||
      context.subjectAgeBand !== guidance.ageBand || ageUncertain.test(text)) return {};
  const { tutorialKey, tutorialVersion } = guidance;
  const tutorial = Object.hasOwn(tutorials, tutorialKey) ? tutorials[tutorialKey] : null;
  const tutorialMatches = tutorial && isApproved(tutorial) && tutorial.category === category &&
    tutorial.conditionId === condition.id && tutorial.ageBand === guidance.ageBand &&
    tutorial.version === tutorialVersion && tutorial.deviceLabel && tutorial.deviceLabel === context.deviceLabel;
  return {
    equipment: { category, lookup: "second-helper", guidanceId: condition.id + "@" + guidance.version },
    tutorialId: tutorialMatches ? tutorialKey + "@" + tutorial.version : null,
  };
}

export function createAssessor({
  loadModel = () => import("./brain.js"),
  guidance = REVIEWED_GUIDANCE,
  tutorials = {},
} = {}) {
  return async function assess(description, context = {}) {
    const text = normalize(description);
    const base = emergencyFirst(text, context);
    const candidate = conditionFor(text, context.speaker);
    if (!candidate || base.urgency !== "emergency") return base;
    let result;
    try {
      const model = await loadModel();
      result = model.understand(text);
    } catch {
      return { ...base, assessmentStatus: "unavailable" };
    }
    if (result?.sure !== true || result.top !== candidate) return base;
    const { equipment, ...condition } = CONDITIONS[candidate];
    return {
      ...base,
      condition,
      assessmentStatus: "possible",
      ...approvedEquipment(guidance[candidate], CONDITIONS[candidate], text, context, tutorials),
    };
  };
}

export const assess = createAssessor();
