// Chooses WHICH fixed card to show. Deliberately simple, on the device, and cautious:
// zero or several matches means "ask", never "guess". Breathing trouble always includes CPR.
const RULES = {
  aed:/\b(not|isn'?t|stopped|no)\s+(breathing|breath)|cardiac|heart (attack|stopped)|no pulse|collapsed?|gasping|unresponsive|passed out/i,
  naloxone:/overdos|opioid|fentanyl|heroin|narcan|naloxone|pills?.*(not waking|asleep)|blue lips/i,
  epinephrine:/allerg|anaphyla|epi ?pen|bee sting|peanut|throat.*(clos|swell)|swell.*(throat|tongue|face)|hives.*breath/i,
  bleed:/bleed|blood|cut (badly|deep)|stab|gunshot|shot\b|amputat|gash|tourniquet/i,
  stroke:/(?<!heat ?)(?<!heat-)stroke\b|face.*droop|droop.*face|slurr|one side.*(weak|numb)/i,
  choking:/chok/i,
  seizure:/seiz|convuls|\bfitting\b/i,
  heat:/heat ?-?stroke|heat exhaustion|overheat/i,
  burn:/\bburn(s|ed|t)?\b|scald|on fire/i,
  drowning:/drown|(pulled|fell) (from|into|in) (the )?(water|pool|lake|river)/i,
  poison:/poison|swallowed|bleach|drank (a |some )?(chemical|cleaner)/i
};
export function match(text, rules = RULES){
  const t = String(text).slice(0, 300);
  return Object.keys(rules).filter(k => rules[k].test(t));
}

// The Help device search uses explicit names. Observation text never enters this matcher.
const CARD_NAMES = {
  epinephrine: /\bepi[ -]?pen\b/i,
  aed: /\baed\b|defibrillator|\bcpr\b/i,
  naloxone: /\bnarcan\b|\bnaloxone\b|\bopioid overdose\b/i,
  bleed: /\btourniquet\b|\bheavy bleeding\b/i,
  stroke: /(?<!heat ?)(?<!heat-)\bstroke\b/i,
  choking: /\bchoking\b/i,
  seizure: /\bseizure\b/i,
  heat: /\bheat ?-?stroke\b|\bheat emergency\b/i,
  burn: /\bburn\b/i,
  drowning: /\bdrowning\b|\blife ?ring\b/i,
  poison: /\bpoisoning\b|\bpoison help\b/i,
};

export function matchCardNames(text) {
  return match(text, CARD_NAMES);
}
