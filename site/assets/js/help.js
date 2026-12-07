import { shell, still } from "./shell.js";
import { ITEMS, icon } from "./icons.js";
import { triage } from "./triage.js";
import { CARDS, MORE, ALL_CARDS as ALL } from "./cards.js";
import { understand } from "./brain.js";
shell("index.html");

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
  const said = document.getElementById("words").value;
  // Safety rules first (triage.js): anything that needs the dispatcher says so and opens no card by itself.
  const result = triage(said);
  if (result.status === "possible") {
    return show(result.cards[0], "This first-aid card may fit your description. Follow the 911 dispatcher's instructions.");
  }
  // Only when the rules find nothing does the guide's on-device model (brain.js) suggest one of the sourced cards.
  const guess = result.status === "unclear" ? understand(said) : null;
  if (guess?.sure && ALL[guess.top]) return show(guess.top, "This first-aid card may fit your description. Wrong card? Pick another above. Follow the 911 dispatcher's instructions.");
  stop();
  mark(result.cards.length ? result.cards : guess?.choices ?? []);
  const messages = {
    empty: ["Describe what you see", "For example, tell the dispatcher whether the person is awake and breathing normally."],
    ambiguous: ["Several situations may fit", "Tell the dispatcher what you see. The related first-aid cards are highlighted."],
    dispatcher: ["Get emergency help now", "Call 911. Tell the dispatcher the person's age, whether they respond, and how they are breathing. Follow the dispatcher's instructions."],
    unclear: ["No clear first-aid match", "If someone is in immediate danger or may have a serious medical emergency, call 911 and describe what you see."],
  };
  const [title, detail] = messages[result.status];
  // For an emergency the rules hand to the dispatcher, offer the age-matched card as a link, never on its own.
  const hint = result.status === "dispatcher" ? understand(said) : null;
  const link = hint?.sure && ALL[hint.top] ? `<p style="margin-top:12px"><button class="btn ghost" type="button" data-open="${hint.top}">If the dispatcher asks you to help: ${ALL[hint.top].title}</button></p>` : "";
  card.innerHTML = `<article class="steps" style="--c:#0F172A"><a class="call" href="tel:911">Call 911</a><h2>${title}</h2><p>${detail}</p>${link}</article>`;
  card.querySelector("[data-open]")?.addEventListener("click", e => show(e.currentTarget.dataset.open));
  card.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "start" });
});
