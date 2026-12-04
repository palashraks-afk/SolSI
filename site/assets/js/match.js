// Chooses WHICH fixed card to show. Deliberately simple, on the device, and cautious:
// zero or several matches means "ask", never "guess". Breathing trouble always includes CPR.
const RULES = {
  aed:/\b(not|isn'?t|stopped|no)\s+(breathing|breath)|cardiac|heart (attack|stopped)|no pulse|collapsed?|gasping|unresponsive|passed out/i,
  naloxone:/overdos|opioid|fentanyl|heroin|narcan|naloxone|pills?.*(not waking|asleep)|blue lips/i,
  epinephrine:/allerg|anaphyla|epi ?pen|bee sting|peanut|throat.*(clos|swell)|swell.*(throat|tongue|face)|hives.*breath/i,
  bleed:/bleed|blood|cut (badly|deep)|stab|gunshot|shot\b|amputat|gash|tourniquet/i
};
export function match(text){
  const t = String(text).slice(0, 300);
  return Object.keys(RULES).filter(k => RULES[k].test(t));
}
