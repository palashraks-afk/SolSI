const CORE = {
  aed:{title:"Not breathing normally", steps:["Call 911 and put the phone on speaker. Send someone else for the defibrillator.","Lay the person on a firm, flat surface.","Push hard and fast in the centre of the chest: at least 2 inches deep, 100 to 120 pushes a minute.","Turn the defibrillator on and do what its voice says.","Keep going until help takes over."],
    sources:[["American Red Cross: hands-only CPR","https://www.redcross.org/get-help/how-to-prepare-for-emergencies/hands-only-cpr.html"]], beat:true},
  naloxone:{title:"Suspected opioid overdose", steps:["Call 911.","Put the nozzle in one nostril and press the plunger firmly.","No change after 2 to 3 minutes? Give another dose.","Watch breathing, not waking: some sedatives keep a person asleep. If they are not breathing normally, give rescue breaths or CPR.","Stay with them until help arrives."],
    sources:[["National Harm Reduction Coalition","https://harmreduction.org/issues/overdose-prevention/overview/overdose-basics/responding-to-opioid-overdose/"],["Review: sedatives that naloxone does not reverse","https://pubmed.ncbi.nlm.nih.gov/43085293/"]]},
  bleed:{title:"Heavy bleeding", steps:["Call 911.","Press hard on the wound with both hands, using a clean cloth if you have one. Do not let up.","Bleeding from an arm or leg that will not stop: put a tourniquet 2 to 3 inches above the wound, not on a joint, and tighten until bleeding stops.","Note the time. Do not loosen or remove it."],
    sources:[["Uniformed Services University: Stop the Bleed","https://stopthebleed.usuhs.edu/"],["American Red Cross: life-threatening bleeding","https://www.redcross.org/take-a-class/resources/learn-first-aid/bleeding-life-threatening-external"]]}
};
const NLM = (path, title) => [["MedlinePlus: " + title, "https://medlineplus.gov/" + path]];
const MORE = {
  stroke:{title:"Possible stroke", steps:["Check FAST. Face: does one side droop when they smile? Arms: does one drift down when both are raised? Speech: is it slurred or strange?","Any of these, or sudden numbness, confusion, trouble seeing, trouble walking or a sudden severe headache: call 911 right away.","Time matters. Tell the dispatcher what you saw."], sources:NLM("stroke.html","stroke")},
  choking:{title:"Choking (adult, or child over 1)", steps:["Ask: are you choking, can you speak? If they can speak or are coughing hard, do not step in.","If they cannot speak or breathe: give 5 back blows, then 5 abdominal thrusts. Repeat until it comes out or they pass out. Use chest thrusts if pregnant or obese.","If they pass out: call 911, lay them flat and start CPR. Look in the mouth for the object before breaths.","Anyone who choked should be checked by a doctor afterwards."], sources:NLM("ency/article/000049.htm","choking")},
  seizure:{title:"Seizure", steps:["Help them down somewhere safe, move hard or sharp things away and cushion the head.","Loosen tight clothing at the neck and turn them on their side.","Do not hold them down, and put nothing in their mouth.","Call 911 if it lasts more than 2 to 5 minutes, it is their first, another follows, it happens in water, or they do not return to normal.","Stay with them."], sources:NLM("ency/article/003200.htm","seizures")},
  heat:{title:"Heat emergency", steps:["Call 911 if they pass out, have a seizure, seem to be in shock or have a high fever.","Lay them down somewhere cool and raise their feet about 12 inches.","Cool the skin with water and a fan. Put cold packs on the neck, armpits and groin.","Only if fully alert and not vomiting: sips of a sports drink or cool water. No fever medicine."], sources:NLM("ency/article/000056.htm","heat emergencies")},
  burn:{title:"Burn", steps:["Call 911 for a serious burn, or one the size of the palm or larger. If unsure, treat it as serious.","Minor burn, skin not broken: cool water, not ice, for 5 to 30 minutes, then a dry clean cover.","Serious burn: do not pull off stuck clothing. Cover with a dry clean cloth. Do not soak it in cold water.","No butter, oil, ice or ointment on a serious burn."], sources:NLM("ency/article/000030.htm","burns")},
  drowning:{title:"Someone in the water", find:"lifering", steps:["Do not put yourself in danger. Call 911 if you cannot reach them safely.","Reach with a pole or branch, or throw something that floats on a rope.","Not breathing: start rescue breaths as soon as you can.","On land, if unresponsive with no pulse, start CPR. Get medical help even if they seem fine."], sources:NLM("ency/article/000046.htm","drowning")},
  poison:{title:"Poisoning", poison:true, steps:["Call 911, or Poison Help at 1-800-222-1222. Do not wait for symptoms.","Watch breathing. Start CPR if needed.","Do not make them vomit unless poison control says to.","While waiting, keep them on their left side. Remove poisoned clothing and rinse the skin.","Fumes: get to fresh air only if it is safe. No flames."], sources:NLM("ency/article/007579.htm","poisoning first aid")}
};
const PENDING = Object.freeze({ status: "pending-clinical-review" });
const EPIPEN_IFU = ["Viatris EpiPen and EpiPen Jr Instructions for Use, March 2026 (FDA label)",
  "https://www.accessdata.fda.gov/drugsatfda_docs/label/2026/019430s120lbl.pdf#page=20"];

const twistCapSteps = [
  "Read the device label. The orange tip contains the needle. Keep fingers and hands away from that tip.",
  "When preparing to use the device, twist off the clear safety cap at the orange end.",
  "For a young child, hold the leg still. Press the orange tip firmly against the middle of the outer thigh at a right angle until it clicks.",
  "Keep it in place for three seconds after the click, then remove it. The orange tip extends to cover the needle. Massage the site for ten seconds.",
];

export const DEVICES = {
  "epipen-twist": {
    title: "EpiPen · 0.3 mg",
    model: "Clear cap marked “TWIST TO REMOVE CAP”",
    sources: [EPIPEN_IFU],
    steps: twistCapSteps,
    illustration: "Middle of the outer thigh (upper leg)",
    version: "2026-03-twist-1",
    review: PENDING,
  },
  "epipen-jr-twist": {
    title: "EpiPen Jr · 0.15 mg",
    model: "Clear cap marked “TWIST TO REMOVE CAP”",
    sources: [EPIPEN_IFU],
    steps: twistCapSteps,
    illustration: "Middle of the outer thigh (upper leg)",
    version: "2026-03-twist-1",
    review: PENDING,
  },
};

export function isApproved(card) {
  const { review, version } = card;
  return Boolean(version && review?.status === "approved" && review.version === version &&
    review.reviewer?.trim() && review.qualification?.trim() && /^\d{4}-\d{2}-\d{2}$/.test(review.date));
}

export function canShowCard(card, practice) {
  return practice || isApproved(card);
}

// The integration build marks the existing first-aid cards as awaiting instructor review.
export const FIRST_AID = Object.fromEntries(
  Object.entries({ ...CORE, ...MORE }).map(([key, card]) => [key, { ...card, review: PENDING }]),
);
