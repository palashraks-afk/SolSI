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
export function match(text){
  const t = String(text).slice(0, 300);
  return Object.keys(RULES).filter(k => RULES[k].test(t));
}
