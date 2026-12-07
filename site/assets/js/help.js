import { shell, still } from "./shell.js";
import { ITEMS, icon } from "./icons.js";
import { triage } from "./triage.js";
shell("index.html");

const CARDS = {
  aed:{title:"Not breathing normally", steps:["Call 911 and put the phone on speaker. Send someone else for the defibrillator.","Lay the person on a firm, flat surface.","Push hard and fast in the centre of the chest: at least 2 inches deep, 100 to 120 pushes a minute.","Turn the defibrillator on and do what its voice says.","Keep going until help takes over."],
    sources:[["American Red Cross: hands-only CPR","https://www.redcross.org/get-help/how-to-prepare-for-emergencies/hands-only-cpr.html"]], beat:true},
  naloxone:{title:"Suspected opioid overdose", steps:["Call 911.","Put the nozzle in one nostril and press the plunger firmly.","No change after 2 to 3 minutes? Give another dose.","Watch breathing, not waking: some sedatives keep a person asleep. If they are not breathing normally, give rescue breaths or CPR.","Stay with them until help arrives."],
    sources:[["National Harm Reduction Coalition","https://harmreduction.org/issues/overdose-prevention/overview/overdose-basics/responding-to-opioid-overdose/"],["Review: sedatives that naloxone does not reverse","https://pubmed.ncbi.nlm.nih.gov/43085293/"]]},
  epinephrine:{title:"Severe allergic reaction", steps:["Use the auto-injector into the middle of the outer thigh. It can go through clothing.","Hold it as long as the label on that device says.","Call 911, even if they seem better.","A second dose may be given from 5 minutes after the first if symptoms do not improve. Follow the person's action plan and the label."],
    sources:[["FARE emergency care plan","https://www.foodallergy.org/media/935/download"],["Example FDA label (DailyMed)","https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=e13f05f1-7d21-49bb-b8d5-24bf9301c3d7"]]},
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
const card = document.getElementById("card"), picks = document.getElementById("picks"), more = document.getElementById("more");
more.innerHTML = Object.keys(MORE).map(k => `<button data-k="${k}" aria-pressed="false">${MORE[k].title}</button>`).join("");
const mark = keys => { for (const b of [...picks.children, ...more.children]) b.setAttribute("aria-pressed", String(keys.includes(b.dataset.k))); };
picks.innerHTML = Object.keys(CARDS).map(k => `<button data-k="${k}" aria-pressed="false">${icon(k,54)}<b>${CARDS[k].title}</b><span>${ITEMS[k].name}</span></button>`).join("");
let beat = null, audio = null;
function stop(){ clearInterval(beat); beat = null; speechSynthesis?.cancel(); }
function show(k, note = ""){
  stop();
  mark([k]);
  const c = CARDS[k] || MORE[k], find = CARDS[k] ? k : c.find;
  card.innerHTML = `<article class="steps" style="--c:${ITEMS[k]?.color || "#0F172A"}">${note ? `<p class="small">${note}</p>` : ""}<a class="call" href="tel:911">Call 911</a>${c.poison ? `<a class="btn" href="tel:18002221222">Call Poison Help</a>` : ""}<h2>${c.title}</h2>
    <ol>${c.steps.map(s => `<li>${s}</li>`).join("")}</ol>
    <div class="row"><button class="btn" id="read">Read aloud</button>${c.beat ? `<button class="btn red" id="beat">Start 110 beat</button><span id="pulse" class="pulse" hidden></span>` : ""}${find ? `<a class="btn ghost" href="find.html?item=${find}">Find one nearby</a>` : ""}</div>
    <p class="small">Sources: ${c.sources.map(([n,u]) => `<a href="${u}">${n}</a>`).join(" · ")}. Not yet reviewed by an instructor.</p></article>`;
  document.getElementById("read").onclick = () => { if (!window.speechSynthesis) return; speechSynthesis.cancel(); speechSynthesis.speak(new SpeechSynthesisUtterance("Call 911. " + c.steps.join(" "))); };
  const b = document.getElementById("beat");
  if (b) b.onclick = () => {
    if (beat){ clearInterval(beat); beat = null; b.textContent = "Start 110 beat"; document.getElementById("pulse").hidden = true; return; }
    audio ||= new AudioContext(); const p = document.getElementById("pulse"); p.hidden = false; b.textContent = "Stop beat";
    beat = setInterval(() => { const o = audio.createOscillator(), g = audio.createGain(); o.frequency.value = 880; g.gain.setValueAtTime(.25, audio.currentTime); g.gain.exponentialRampToValueAtTime(.001, audio.currentTime+.08); o.connect(g).connect(audio.destination); o.start(); o.stop(audio.currentTime+.09); p.animate([{transform:"scale(1.5)"},{transform:"scale(1)"}], {duration:250}); }, 60000/110);
  };
  card.scrollIntoView({behavior: still ? "auto" : "smooth", block:"start"});
}
const initialCard = location.hash.slice(1);
if (Object.hasOwn(CARDS, initialCard) || Object.hasOwn(MORE, initialCard)) show(initialCard);
for (const box of [picks, more]) box.addEventListener("click", e => { const b = e.target.closest("button"); if (b) show(b.dataset.k); });
document.getElementById("say").addEventListener("submit", event => {
  event.preventDefault();
  const result = triage(document.getElementById("words").value);
  if (result.status === "possible") {
    return show(result.cards[0], "This first-aid card may fit your description. Follow the 911 dispatcher's instructions.");
  }
  stop();
  mark(result.cards);
  const messages = {
    empty: ["Describe what you see", "For example, tell the dispatcher whether the person is awake and breathing normally."],
    ambiguous: ["Several situations may fit", "Tell the dispatcher what you see. The related first-aid cards are highlighted."],
    dispatcher: ["Get emergency help now", "Call 911. Tell the dispatcher the person's age, whether they respond, and how they are breathing. Follow the dispatcher's instructions."],
    unclear: ["No clear first-aid match", "If someone is in immediate danger or may have a serious medical emergency, call 911 and describe what you see."],
  };
  const [title, detail] = messages[result.status];
  card.innerHTML = `<article class="steps" style="--c:#0F172A"><a class="call" href="tel:911">Call 911</a><h2>${title}</h2><p>${detail}</p></article>`;
  card.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "start" });
});
