// View data for Help. The assessment supplies the decision and reviewed content IDs.
export const EQUIPMENT = {
  aed: { key: "aed", name: "AED (defibrillator)" },
  naloxone: { key: "naloxone", name: "Naloxone nasal spray" },
  epinephrine: { key: "epinephrine", name: "Epinephrine auto-injector", exactLabel: true },
  bleed: { key: "bleed", name: "Bleeding-control kit" },
  lifering: { key: "lifering", name: "Life ring" },
};

export const PRACTICE_SCENARIOS = {
  aed: "An adult is unresponsive and not breathing",
  naloxone: "An adult took opioids and will not wake up",
  epinephrine: "A fictional patient has swelling after eating a snack. The device says EpiPen Jr and TWIST TO REMOVE CAP.",
};

export const ACTION_TEXT = {
  "call-local-emergency": "Call your local emergency number now. In the U.S., call 911.",
  "follow-dispatcher": "Follow the dispatcher’s instructions.",
  "stay-with-person": "Stay with the person.",
  "seek-medical-help-if-concerned": "If anyone may be in immediate danger, call your local emergency number. Seek medical help if you’re concerned.",
};

export function journeyPlan(assessment, { who = "bystander", breathing, waiting = false, practiceItem } = {}) {
  const self = who === "self";
  const { assessmentStatus, condition } = assessment;
  const canAsk = !self && assessment.urgency !== "emergency" && assessmentStatus === "uncertain";
  const urgentAnswer = canAsk && ["no", "unsure"].includes(breathing);
  const urgent = assessment.urgency === "emergency" || urgentAnswer;
  const actionIds = urgentAnswer
    ? ["call-local-emergency", "follow-dispatcher", "stay-with-person"]
    : assessment.immediateActionIds;
  const practiceExample = Object.hasOwn(PRACTICE_SCENARIOS, practiceItem);
  const category = practiceExample ? practiceItem : assessment.equipment?.category;
  return {
    level: assessmentStatus === "empty" ? "empty" : urgent ? "call" : "unclear",
    status: waiting ? "checking" : assessmentStatus,
    condition,
    equipment: Object.hasOwn(EQUIPMENT, category) ? { ...EQUIPMENT[category], tutorialId: assessment.tutorialId } : null,
    doNow: actionIds.map(id => ACTION_TEXT[id]).filter(Boolean),
    question: canAsk && !breathing && !waiting ? {
      text: "Is the person awake and breathing normally?",
      options: [{ value: "yes", label: "Yes" }, { value: "no", label: "No" }, { value: "unsure", label: "Not sure" }],
    } : null,
    practiceExample,
  };
}

export function handoverNote(text, place) {
  const lines = [];
  if (String(text).trim()) lines.push("What's happening: " + String(text).trim());
  if (String(place).trim()) lines.push("Where: " + String(place).trim());
  return lines.join("\n");
}
