import { shell } from "./shell.js";
import { ITEMS, icon } from "./icons.js";
import { CARDS, MORE } from "./cards.js";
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
  card.innerHTML = `<article class="steps" style="--c:${ITEMS[k]?.color || "#15181B"}">${note ? `<p class="small">${note}</p>` : ""}<a class="call" href="tel:911">Call 911</a>${c.poison ? `<a class="btn" href="tel:18002221222">Call Poison Help</a>` : ""}<h2>${c.title}</h2>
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
  card.scrollIntoView({behavior:"smooth", block:"start"});
}
if (CARDS[location.hash.slice(1)] || MORE[location.hash.slice(1)]) show(location.hash.slice(1));
for (const box of [picks, more]) box.addEventListener("click", e => { const b = e.target.closest("button"); if (b) show(b.dataset.k); });
document.getElementById("say").addEventListener("submit", e => {
  e.preventDefault();
  const read = understand(document.getElementById("words").value);
  if (read.sure) return show(read.top, "Matched from your words. Wrong card? Pick another above.");
  const found = read.choices;
  stop(); mark(found);
  card.innerHTML = `<article class="steps" style="--c:#15181B"><a class="call" href="tel:911">Call 911</a><h2>${found.length ? "More than one could fit." : "I can't tell from that."}</h2><p>${found.length ? "The matching cards are highlighted above. Pick one." : "Pick a card above, and tell the 911 dispatcher what you see."}</p></article>`;
});
