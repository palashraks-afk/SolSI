import { shell } from "./shell.js";
import { ITEMS, icon } from "./icons.js";
import { match } from "./match.js";
shell("help.html");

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
const card = document.getElementById("card"), picks = document.getElementById("picks");
picks.innerHTML = Object.keys(CARDS).map(k => `<button data-k="${k}" aria-pressed="false">${icon(k,54)}<b>${CARDS[k].title}</b><span>${ITEMS[k].name}</span></button>`).join("");
let beat = null, audio = null;
function stop(){ clearInterval(beat); beat = null; speechSynthesis?.cancel(); }
function show(k, note = ""){
  stop();
  for (const b of picks.children) b.setAttribute("aria-pressed", String(b.dataset.k === k));
  const c = CARDS[k];
  card.innerHTML = `<article class="steps" style="--c:${ITEMS[k].color}">${note ? `<p class="small">${note}</p>` : ""}<a class="call" href="tel:911">Call 911</a><h2>${c.title}</h2>
    <ol>${c.steps.map(s => `<li>${s}</li>`).join("")}</ol>
    <div class="row"><button class="btn" id="read">Read aloud</button>${c.beat ? `<button class="btn red" id="beat">Start 110 beat</button><span id="pulse" class="pulse" hidden></span>` : ""}<a class="btn ghost" href="find.html?item=${k}">Find one nearby</a></div>
    <p class="small">Sources: ${c.sources.map(([n,u]) => `<a href="${u}">${n}</a>`).join(" · ")}. Not yet reviewed by an instructor.</p></article>`;
  document.getElementById("read").onclick = () => { if (!window.speechSynthesis) return; speechSynthesis.cancel(); speechSynthesis.speak(new SpeechSynthesisUtterance("Call 911. " + c.steps.join(" "))); };
  const b = document.getElementById("beat");
  if (b) b.onclick = () => {
    if (beat){ clearInterval(beat); beat = null; b.textContent = "Start 110 beat"; document.getElementById("pulse").hidden = true; return; }
    audio ||= new AudioContext(); const p = document.getElementById("pulse"); p.hidden = false; b.textContent = "Stop beat";
    beat = setInterval(() => { const o = audio.createOscillator(), g = audio.createGain(); o.frequency.value = 880; g.gain.setValueAtTime(.25, audio.currentTime); g.gain.exponentialRampToValueAtTime(.001, audio.currentTime+.08); o.connect(g).connect(audio.destination); o.start(); o.stop(audio.currentTime+.09); p.animate([{transform:"scale(1.5)"},{transform:"scale(1)"}], {duration:250}); }, 60000/110);
  };
  card.scrollIntoView({behavior:"smooth", block:"nearest"});
}
if (CARDS[location.hash.slice(1)]) show(location.hash.slice(1));
picks.addEventListener("click", e => { const b = e.target.closest("button"); if (b) show(b.dataset.k); });
document.getElementById("say").addEventListener("submit", e => {
  e.preventDefault();
  const found = match(document.getElementById("words").value);
  if (found.length === 1) return show(found[0], "Matched from your words. Wrong card? Pick another above.");
  stop(); for (const b of picks.children) b.setAttribute("aria-pressed", String(found.includes(b.dataset.k)));
  card.innerHTML = `<article class="steps" style="--c:#15181B"><a class="call" href="tel:911">Call 911</a><h2>${found.length ? "More than one could fit." : "I can't tell from that."}</h2><p>${found.length ? "The matching cards are highlighted above. Pick one." : "Pick a card above, and tell the 911 dispatcher what you see."}</p></article>`;
});
