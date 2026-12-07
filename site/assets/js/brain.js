// The guide's "understanding". It runs on the device and only chooses which sourced card to open.
// It never writes medical advice. Two layers: fixed safety rules, then a small naive Bayes model.

export const TRAIN = {
  aed: ["he collapsed and is not breathing", "no pulse and unconscious adult", "she is unresponsive and gasping", "my husband just fell down and stopped breathing", "man not breathing at the station", "his heart stopped", "cardiac arrest", "person down not moving chest not rising", "only making snoring gasps and will not respond", "we need the defibrillator", "do i start cpr on him", "turned grey and no breathing", "she slumped over and will not answer", "adult collapsed while jogging"],
  naloxone: ["he overdosed on heroin", "took opioids and will not wake up", "fentanyl overdose", "needs narcan", "should i give naloxone", "pinpoint pupils slow breathing after drugs", "found with pills and needles very sleepy", "oxycodone too many and now unresponsive", "drug overdose lips turning blue", "she used something and is snoring and cannot be woken"],
  epinephrine: ["severe allergic reaction", "anaphylaxis", "throat closing after peanuts", "lips and tongue swelling up", "bee sting and trouble breathing", "needs an epipen", "hives all over and wheezing after food", "face swollen after shellfish", "allergic and cannot breathe well", "use the auto injector", "swelling after taking a new medicine and dizzy"],
  bleed: ["bleeding badly", "blood everywhere", "deep cut that will not stop bleeding", "gunshot wound", "stab wound", "put on a tourniquet", "artery spurting", "knife slipped and his hand is gushing", "large gash on the leg", "finger cut off", "wound soaking through towels"],
  stroke: ["face drooping on one side", "slurred speech suddenly", "one arm went weak", "possible stroke", "cannot speak properly all of a sudden", "numb on half of the body", "sudden confusion and trouble walking", "crooked smile and arm drifting", "sudden severe headache and cannot see"],
  choking: ["he is choking", "food stuck in throat cannot breathe", "choking on meat", "hands at throat cannot speak", "something blocking her airway", "heimlich", "swallowed wrong and cannot cough", "child choking on candy at school", "piece of apple lodged and turning blue"],
  seizure: ["having a seizure", "convulsions", "body jerking uncontrollably", "epileptic fit", "shaking on the floor and foaming", "eyes rolled back and twitching", "stiff and shaking will not stop", "she is fitting"],
  heat: ["heat stroke", "overheated in the sun", "very hot skin and confused after exercise outside", "heat exhaustion cramps and dizziness", "collapsed at practice on a hot day", "left in a hot car", "sweating heavily then stopped sweating in the heat", "high temperature after working outdoors in summer"],
  burn: ["burned my arm", "scalded by hot water", "touched a hot pan", "blisters from fire", "clothes caught fire", "oil splashed and burnt skin", "chemical burn", "hot coffee spilled on the child"],
  drowning: ["someone is drowning", "pulled from the water", "child in the pool not coming up", "swimmer cannot stay afloat", "fell into the river", "went under the water in the lake", "caught in a rip current", "found face down in the bathtub"],
  poison: ["swallowed poison", "drank bleach", "child ate cleaning pods", "took the wrong medicine by mistake", "inhaled toxic fumes", "carbon monoxide alarm and headache", "ate rat bait", "drank chemicals from a bottle", "toddler got into the medicine cabinet"],
  heart: ["chest pain", "heart attack", "tight squeezing feeling in the chest", "pain going into the jaw and left arm", "chest pressure and short of breath", "awake but chest hurts badly and sweaty", "feels like an elephant on my chest", "sudden chest discomfort and nausea"],
  cpr_child: ["child not breathing", "my kid is unresponsive and not breathing", "cpr for a 5 year old", "toddler stopped breathing", "little girl collapsed no breathing", "young boy no pulse", "elementary student not breathing", "how to resuscitate a child"],
  cpr_infant: ["baby not breathing", "infant stopped breathing", "newborn is limp and blue", "cpr on a baby", "my 6 month old is not responding", "tiny baby will not wake and no breaths", "infant resuscitation", "2 week old not breathing"],
  choking_infant: ["baby choking", "infant choking on food", "newborn cannot cry something stuck", "my 7 month old is choking", "baby turning blue after putting something in mouth", "infant gagging silently", "back blows for a baby", "little one under one year choking"],
  faint: ["she fainted", "passed out but breathing", "he blacked out and woke up", "feeling like i will faint", "unconscious but breathing normally", "collapsed briefly then came round", "dizzy and about to pass out", "will not wake but chest is moving"],
  bone: ["broken arm", "i think the leg is fractured", "bone poking through skin", "wrist is bent and swollen after falling", "snapped ankle", "heard a crack and cannot move it", "hurt hip after a fall and cannot stand", "dislocated or broken shoulder"],
  head: ["head injury", "hit her head", "banged his skull on the floor", "concussion", "fell and hit the back of the head and is dazed", "bleeding scalp after a blow to the head", "vomiting after bumping head", "knocked out by a ball to the head"],
  electric: ["electric shock", "being electrocuted", "touched a live wire", "got zapped by the outlet", "power line fell on him", "shocked while fixing the lamp", "lightning strike", "stuck to an electrical cable"],
  cold: ["hypothermia", "freezing and shivering and confused", "out in the cold too long", "fell into icy water and very cold", "found in the snow", "body temperature very low", "stopped shivering and sleepy from the cold", "wet and chilled on a winter night"],
  none: ["what is the weather", "tell me a story", "i am bored", "how do i get to the mall", "small scratch", "i have a cold and a cough", "math question", "play some music", "hello there", "thank you", "i do not know", "help me please", "something happened", "my car will not start", "i am tired", "what can you do", "sore throat today", "i lost my keys", "recipe for dinner", "it hurts a little"]
};

const STOP = new Set("a an the is are am was i my me he she his her him they them we you it its to of on in at and or but with for from this that there so just now do does did can be been being have has had will would what how".split(" "));
export function words(text){
  return String(text).toLowerCase().replace(/[’']/g, "").replace(/\bcant\b/g, "cannot").replace(/\bwont\b/g, "will not").replace(/\b(isnt|arent|doesnt|wasnt)\b/g, "not")
    .split(/[^a-z0-9]+/).filter(Boolean);
}
function features(text){
  const w = words(text), kept = w.filter(x => !STOP.has(x)), f = [...kept];
  for (let i = 0; i + 1 < w.length; i++) f.push(w[i] + "_" + w[i+1]);
  for (const x of kept) if (x.length > 4) for (let i = 0; i + 4 <= x.length; i++) f.push("#" + x.slice(i, i+4));
  return f;
}
export function train(data){
  const counts = {}, totals = {}, vocab = new Set();
  for (const [k, phrases] of Object.entries(data)){
    counts[k] = new Map(); totals[k] = 0;
    for (const p of phrases) for (const f of features(p)){ counts[k].set(f, (counts[k].get(f) || 0) + 1); totals[k]++; vocab.add(f); }
  }
  return {counts, totals, size:vocab.size, vocab};
}
export function predict(model, text){
  const f = features(text).filter(x => model.vocab.has(x));
  if (!f.length) return [["none", 1]];
  const a = .15, scores = Object.keys(model.counts).map(k => [k, f.reduce((s, x) => s + Math.log(((model.counts[k].get(x) || 0) + a) / (model.totals[k] + a*model.size)), 0)]);
  // Naive Bayes is far too sure of itself, so scores are softened by the number of features.
  const t = Math.sqrt(f.length) * .9, top = Math.max(...scores.map(s => s[1]));
  const exp = scores.map(([k, s]) => [k, Math.exp((s - top) / t)]), sum = exp.reduce((s, e) => s + e[1], 0);
  return exp.map(([k, v]) => [k, v / sum]).sort((x, y) => y[1] - x[1]);
}
const MODEL = train(TRAIN);

const NOT_BREATHING = /\b(not|isnt|is not|stopped|no|without)\s+(\w+\s+)?(breathing|breaths?)\b|chest (is )?not (moving|rising)|only gasping/;
const INFANT = /\b(baby|infant|newborn)\b|\b\d+\s*(week|month)s?\s*old\b|under (one|1) year/;
const CHILD = /\b(child|kid|toddler|little (boy|girl)|(first|second|third|fourth|fifth) grade)\b|\b(boy|girl)\b.*\b(about )?([1-9]|1[01])\b|\b([1-9]|1[01]|one|two|three|four|five|six|seven|eight|nine|ten)\s*(years?|yr)\s*old\b/;
const OPIOID = /overdos|\bod\b|\bodd\b|opioid|fentanyl|heroin|narcan|naloxone/;

// Plain cue words for each card. A card is only opened without asking when a cue and the model agree.
export const CUES = {
  aed:/(not|stopped|no) breathing|no pulse|cardiac|heart stopped|unresponsive|collapsed|gasping|defibrillator/,
  naloxone:/overdos|opioid|fentanyl|heroin|narcan|naloxone|oxycodone/,
  epinephrine:/allerg|anaphyla|epi ?pen|auto injector|(throat|tongue|lips|face).*(swell|swollen|clos)|(swell|swollen).*(throat|tongue|lips|face)|hives/,
  bleed:/bleed|blood|tourniquet|gunshot|stab|gash|amputat|deep cut/,
  stroke:/(?<!heat )stroke|droop|slurr|one side/,
  choking:/chok|heimlich|stuck in (his |her |my )?(throat|airway|windpipe)/,
  seizure:/seiz|convuls|epilep|fit(ting)?|jerking/,
  heat:/heat ?(stroke|exhaustion)|overheat|hot car|from the heat/,
  burn:/burn(s|ed|t)?|scald|blister|on fire/,
  drowning:/drown|(pulled|fell|went).*(water|pool|lake|river)|rip current/,
  poison:/poison|bleach|antifreeze|fumes|carbon monoxide|(drank|swallowed|ate).*(cleaner|chemical|pills|bait|pods)/,
  heart:/chest (pain|pressure|hurts|tight|discomfort)|(pain|pressure|tight\w*) in (\w+ )?chest|heart attack/,
  cpr_child:/cpr.*(child|kid)|resuscitate a child/,
  cpr_infant:/cpr.*(baby|infant)|infant resuscitation/,
  choking_infant:/(baby|infant|newborn).*(chok|gagg)|(chok|gagg)\w*.*(baby|infant)/,
  faint:/faint|blacked? out|passed out|pass out|unconscious but breathing/,
  bone:/broke|broken|fractur|bone|snapped|dislocat/,
  head:/head injury|(hit|banged|bumped|blow to).*(head|skull)|concussion/,
  electric:/electri|electrocut|live (wire|cable)|zapped|got shocked|lightning/,
  cold:/hypotherm|freezing|frostbite|icy water|in the snow|fell through (the )?ice/
};
export const cues = text => { const t = words(text).join(" "); return Object.keys(CUES).filter(k => CUES[k].test(t)); };

/** Reads what was said. sure=true means open the card; otherwise offer `choices` and ask. */
export function understand(text){
  const raw = String(text).slice(0, 300), t = words(raw).join(" ");
  const ranked = predict(MODEL, raw);
  const why = words(raw).filter(w => !STOP.has(w) && MODEL.vocab.has(w)).slice(0, 5);
  const answer = (top, choices, sure, rule) => ({top, choices:[...new Set(choices)].filter(c => c !== "none").slice(0, 3), sure, rule, why, ranked:ranked.slice(0, 3)});
  const age = INFANT.test(t) ? "infant" : CHILD.test(t) ? "child" : "adult";
  if (NOT_BREATHING.test(t)){
    const cpr = age === "infant" ? "cpr_infant" : age === "child" ? "cpr_child" : "aed";
    if (OPIOID.test(t)) return answer("naloxone", ["naloxone", cpr], false, "not breathing and drugs mentioned");
    if (/chok/.test(t)) return answer(age === "infant" ? "choking_infant" : "choking", [age === "infant" ? "choking_infant" : "choking", cpr], false, "not breathing and choking");
    return answer(cpr, [cpr], true, "not breathing");
  }
  if (age === "infant" && /chok|gagg/.test(t)) return answer("choking_infant", ["choking_infant"], true, "baby choking");
  const hit = cues(raw);
  const [[first, p1]] = ranked;
  const order = hit.slice().sort((x, y) => (ranked.findIndex(r => r[0] === x)) - (ranked.findIndex(r => r[0] === y)));
  // Open directly only with a single cue that the model also rates among its top three.
  if (order.length === 1 && ranked.slice(0, 3).some(r => r[0] === order[0] && r[1] > .04)) return answer(order[0], order, true);
  if (order.length) return answer(order[0], [...order, first], false);
  if (first === "none" || p1 < .18) return answer("none", ranked.filter(r => r[1] > .12).map(r => r[0]), false);
  return answer(first, ranked.filter(r => r[1] > .1).map(r => r[0]), false);
}
