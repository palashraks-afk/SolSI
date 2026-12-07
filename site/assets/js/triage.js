// Local text classification for choosing one of the existing sourced cards.
const NO_NORMAL_BREATHING = /\b(?:not|no longer|is not|isn't|aren't|wasn't|stopped)\s+(?:normal(?:ly)?\s+)?breath(?:e|ing)\b|\b(?:no breath(?:ing)?|no pulse|only gasping)\b/;
const NORMAL_BREATHING = /\b(?:breathing normally|breathing fine|breathing again)\b/;
const UNRESPONSIVE = /\b(?:unresponsive|unconscious|passed out|can't wake|cannot wake|won't wake|not waking|not responding)\b/;
const CRITICAL = /\b(?:chest pain|chest pressure|heart attack|blue lips|trouble breathing|struggling to breathe|can't breathe|cannot breathe|severe shortness of breath|heavy bleeding|won't stop bleeding)\b/;
const INFANT = /\b(?:infant|baby|newborn|under (?:one|1)|less than (?:one|1) year|\d+\s*[- ]\s*(?:month|week|day)s?\s*[- ]\s*old|\d+\s+months? old)\b/;
const CHILD = /\b(?:child|kid|toddler|boy|girl|teen(?:ager)?|(?:[1-9]|1[0-7])\s*[- ]\s*years?\s*[- ]\s*old)\b/;
const NEGATED = /\b(?:not|no|never|without|isn't|aren't|wasn't)\s+(?:a |any |signs? of )?$/;

const PATTERNS = {
  choking: [/\bchok(?:ing|ed|es)\b/, /\b(?:food|something|object) (?:is )?stuck in (?:his |her |their |the )?(?:throat|airway)\b/],
  naloxone: [/\b(?:opioid|fentanyl|heroin|naloxone|narcan)\b/, /\boverdose\b.*\b(?:opioid|fentanyl|heroin|painkillers?)\b/],
  epinephrine: [/\b(?:anaphylaxis|anaphylactic|severe allergic reaction|epipen|epi pen)\b/, /\b(?:throat|tongue)\b.{0,25}\b(?:closing|swelling|swollen)\b/, /\b(?:hives|allergy|bee sting|peanuts?)\b.{0,50}\b(?:breathing|swelling|wheezing)\b/],
  bleed: [/\b(?:heavy|severe|spurting|gushing|uncontrolled)\s+bleed(?:ing)?\b/, /\b(?:blood\s+(?:won't stop|is (?:spurting|gushing))|bleeding (?:a lot|won't stop)|bleed(?:ing)? heavily|deep (?:cut|gash)|cut badly|amputat\w*)\b/],
  stroke: [/\b(?:face droop(?:s|ing)?|droop(?:s|ing)? (?:on one side of the |of the )?face|slurred speech|slurring (?:their |his |her )?words|(?:one side|one arm).{0,18}(?:weak|numb)|suddenly can't speak)\b/, /\b(?:possible |suspected )?stroke\b/],
  seizure: [/\b(?:seizure|convuls(?:ion|ions|ing)|fitting)\b/],
  heat: [/\b(?:heat[ -]?stroke|heat exhaustion|heat emergency)\b/, /\b(?:overheat(?:ed|ing)?|very hot)\b.{0,45}\b(?:confused|passed out|faint(?:ed|ing)?)\b/],
  burn: [/\b(?:burn(?:s|ed|t)?|scald(?:s|ed|ing)?|on fire)\b/],
  drowning: [/\b(?:drown(?:ed|ing)?|(?:pulled|fell) (?:from|into|in) (?:the )?(?:water|pool|lake|river))\b/],
  poison: [/\b(?:poison(?:ing|ed)?|ingested|swallowed|drank)\b.{0,38}\b(?:bleach|chemicals?|cleaner|pesticide|poison|too many (?:pills|tablets))\b/, /\b(?:carbon monoxide|poisoning)\b/],
};

function hasCue(text, expression) {
  const cues = new RegExp(expression.source, "g");
  return [...text.matchAll(cues)].some(cue => !NEGATED.test(text.slice(Math.max(0, cue.index - 28), cue.index)));
}

export function triage(input) {
  const text = String(input).toLowerCase().replace(/[’‘]/g, "'").slice(0, 600).trim();
  if (!text) return { status: "empty", cards: [] };
  const withoutHeatStroke = text.replace(/\bheat[ -]?stroke\b/g, "heat emergency");
  const cards = Object.entries(PATTERNS).filter(([kind, cues]) =>
    cues.some(cue => hasCue(kind === "stroke" ? withoutHeatStroke : text, cue))).map(([kind]) => kind);
  const notBreathing = NO_NORMAL_BREATHING.test(text);
  const unresponsive = hasCue(text, UNRESPONSIVE);
  const urgent = notBreathing || unresponsive || hasCue(text, CRITICAL);
  if (INFANT.test(text) && (notBreathing || unresponsive || cards.includes("choking"))) {
    return { status: "dispatcher", cards: [] };
  }
  if (notBreathing) {
    if (CHILD.test(text)) return { status: "dispatcher", cards: [] };
    // Cause, age, and appropriate CPR technique may be unclear in mixed cases.
    if (cards.length || hasCue(text, NORMAL_BREATHING)) return { status: "dispatcher", cards };
    return { status: "possible", cards: ["aed"] };
  }
  if (cards.length > 1) return { status: "ambiguous", cards };
  if (cards.length === 1) return { status: "possible", cards };
  return { status: urgent ? "dispatcher" : "unclear", cards: [] };
}
