import { shell, load, still, loop } from "./shell.js";
import { ALL_CARDS } from "./cards.js";
import { understand, words } from "./brain.js";
import { ACTIONS, clock, hhmm, report } from "./session.js";
import { toast } from "./reel.js";
shell("guide.html");
document.querySelector("footer").style.display = "none";

const $ = id => document.getElementById(id), feed = $("feed"), chips = $("chips");
let s, queue = Promise.resolve(), timers = [], beat = null, audio = null, speaking = false, listening = null, voiceOn = false, run = 0;
const blank = () => ({started:null, key:null, step:0, said:[], log:[], asked:false});

/* ---------- talking ---------- */
const wait = ms => new Promise(r => setTimeout(r, still ? 0 : ms));
function bubble(who, html){
  const b = document.createElement("div"); b.className = "bubble " + who; b.innerHTML = html; feed.append(b);
  feed.scrollTo({top:feed.scrollHeight, behavior:still ? "auto" : "smooth"});
  return b;
}
const esc = t => String(t).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
function say(text, extra = ""){
  const mine = run;
  queue = queue.then(async () => {
    if (mine !== run) return;
    const dots = bubble("guide typing", "<i></i><i></i><i></i>");
    await wait(Math.min(650, 220 + text.length*3));
    dots.remove();
    if (mine !== run) return;
    bubble("guide", `<p>${esc(text)}</p>${extra}`);
    speak(text);
  });
  return queue;
}
function speak(text){
  if (!voiceOn || !window.speechSynthesis) return;
  const u = new SpeechSynthesisUtterance(text);
  u.onstart = () => speaking = true; u.onend = u.onerror = () => speaking = false;
  speechSynthesis.cancel(); speechSynthesis.speak(u);
}
function offer(list){
  chips.innerHTML = "";
  list.forEach(([label, fn, kind], i) => {
    const b = document.createElement("button"); b.type = "button"; b.className = "chip " + (kind || ""); b.textContent = label; b.style.setProperty("--i", i);
    b.onclick = () => { bubble("you", `<p>${esc(label)}</p>`); fn(); };
    chips.append(b);
  });
}

/* ---------- the conversation ---------- */
const note = what => { s.started ||= Date.now(); s.log.push({at:Date.now(), what}); drawLog(); };
function start(){
  run++; queue = Promise.resolve(); s = blank(); feed.innerHTML = ""; stopBeat(); timers = []; $("timers").innerHTML = ""; $("actions").innerHTML = ""; speechSynthesis?.cancel();
  $("now").innerHTML = `<p class="eyebrow">Now</p><p class="lede">The step to do next appears here, large.</p>`;
  $("why").innerHTML = `<p class="small">Nothing yet.</p>`; drawLog();
  say("I'm here. If anyone is in danger, call 911 first. What is happening?");
  offer([["Someone is not breathing", () => open("aed")], ["Chest pain", () => open("heart")], ["Heavy bleeding", () => open("bleed")], ["Choking", () => ageFirst()], ["Something else", () => list()]]);
}
function ageFirst(){
  say("How old is the person choking?");
  offer([["Under 1 year", () => open("choking_infant")], ["1 year or older", () => open("choking")]]);
}
function list(){
  say("Pick the closest one.");
  offer(Object.entries(ALL_CARDS).map(([k,c]) => [c.title, () => open(k)]));
}
function hear(text){
  text = text.trim().slice(0, 300);
  if (!text) return;
  bubble("you", `<p>${esc(text)}</p>`);
  const t = words(text).join(" ");
  if (s.key){
    if (/^(next|done|ok|okay|yes done|what next|and then|then what)\b/.test(t)) return move(1);
    if (/^(back|previous|go back)\b/.test(t)) return move(-1);
    if (/^(repeat|again|say that again|what)$/.test(t)) return move(0);
    if (/\b(not|stopped|no) (longer )?breathing\b/.test(t) && !/^(aed|cpr)/.test(s.key)) return switchTo(text);
    if (/^(can|could|should|do|does|is|am|may|what if|how)\b/.test(t)) return answer(t);
  }
  s.said.push(text); note("Helper said: " + text);
  switchTo(text);
}
function switchTo(text){
  const read = understand(text);
  explain(read);
  if (read.sure){ say(`This sounds like: ${ALL_CARDS[read.top].title}.`); return open(read.top, true); }
  if (read.choices.length){
    say(read.rule ? "This could be more than one thing. Which fits?" : "I want to be sure. Which is closest?");
    return offer([...read.choices.map(k => [ALL_CARDS[k].title, () => open(k)]), ["None of these", () => list()]]);
  }
  say("I can't tell from that. Is the person awake and breathing normally?");
  offer([["Not breathing normally", () => open("aed")], ["Breathing, but not awake", () => open("faint")], ["Awake", () => list()]]);
}
function open(k, kept){
  stopBeat();
  if (!kept && !s.started) s.started = Date.now();
  s.key = k; s.step = 0; note("Opened card: " + ALL_CARDS[k].title);
  const c = ALL_CARDS[k];
  say(`${c.title}. ${c.steps.length} steps. Call 911 now if you have not.`, `<p class="small">Source: ${c.sources.map(([n,u]) => `<a href="${u}">${n}</a>`).join(" · ")}</p>`);
  drawActions();
  move(0);
}
function move(by){
  const c = ALL_CARDS[s.key]; s.step = Math.min(c.steps.length-1, Math.max(0, s.step + by));
  const text = c.steps[s.step], last = s.step === c.steps.length-1;
  const now = $("now");
  now.innerHTML = `<p class="eyebrow">Step ${s.step+1} of ${c.steps.length}</p><div class="bar">${c.steps.map((_,i) => `<i class="${i <= s.step ? "on" : ""}"></i>`).join("")}</div><p class="stepbig">${esc(text)}</p>
    <div class="row"><button class="btn ghost" type="button" data-by="-1" ${s.step ? "" : "disabled"}>Back</button><button class="btn ghost" type="button" data-by="0">Repeat</button><button class="btn red" type="button" data-by="1" ${last ? "disabled" : ""}>Done, next</button></div>
    ${c.not ? `<ul class="nots">${c.not.map(n => `<li>${esc(n)}</li>`).join("")}</ul>` : ""}`;
  say(text);
  offer([...(last ? [] : [["Next step", () => move(1), "primary"]]), ["Repeat", () => move(0)], ...(c.not ? [["What should I not do?", () => say(c.not.join(" "))]] : []), ["Something changed", () => { s.key = null; say("Tell me what changed."); offer([["They stopped breathing", () => open("aed")], ["Show all emergencies", () => list()]]); }]]);
}
/** Questions are answered only by quoting the open card. */
function answer(t){
  const c = ALL_CARDS[s.key], skip = new Set("can could should do does is am may what if how i we they them him her he she it the a an to give put use be my their with on of".split(" "));
  const want = t.split(" ").filter(w => !skip.has(w)).map(w => w.slice(0, 5));
  const best = [...(c.not || []), ...c.steps].map(line => [line, want.filter(w => words(line).some(x => x.startsWith(w))).length]).sort((a,b) => b[1]-a[1])[0];
  note("Helper asked: " + t);
  say(best && best[1] ? `The card says: ${best[0]}` : "This card does not answer that, and I won't guess. Ask the 911 dispatcher.");
}

/* ---------- timers, actions, metronome ---------- */
function drawActions(){
  const box = $("actions"), c = ALL_CARDS[s.key];
  box.innerHTML = "";
  const add = (label, fn, kind = "ghost") => { const b = document.createElement("button"); b.type = "button"; b.className = "btn " + kind; b.textContent = label; b.onclick = () => fn(b); box.append(b); };
  add("911 called", b => { note("911 called"); b.disabled = true; b.textContent = "911 call noted"; });
  for (const a of ACTIONS[s.key] || []) add(a.label, () => {
    note(a.label); toast(`Noted at ${hhmm(Date.now())}`);
    if (a.stops) timers = [];
    else if (a.wait || a.count) timers.push({label:a.label, start:Date.now(), wait:a.wait, then:a.then, told:false});
    drawTimers();
  });
  if (c.beat) add("Start 110 beat", toggleBeat, "");
  if (s.key === "poison") box.insertAdjacentHTML("beforeend", `<a class="btn" href="tel:18002221222">Call Poison Help</a>`);
  const find = {aed:"aed", cpr_child:"aed", cpr_infant:"aed", naloxone:"naloxone", epinephrine:"epinephrine", bleed:"bleed", drowning:"lifering"}[s.key];
  if (find) box.insertAdjacentHTML("beforeend", `<a class="btn ghost" href="find.html?item=${find}" target="_blank" rel="noopener">Find one nearby</a>`);
}
function drawTimers(){
  const box = $("timers");
  box.innerHTML = timers.map(t => {
    const gone = (Date.now() - t.start)/1000, left = t.wait ? Math.max(0, t.wait - gone) : gone, share = t.wait ? 1 - left/t.wait : (gone % 60)/60;
    return `<div class="timer${t.wait && !left ? " due" : ""}" style="--p:${share}"><span class="face">${clock(t.wait ? Math.ceil(left) : gone)}</span><span><b>${esc(t.label)}</b><small>${t.wait ? (left ? "counting down" : esc(t.then)) : "time since"}</small></span></div>`;
  }).join("");
}
setInterval(() => {
  if (!timers.length) return;
  for (const t of timers) if (t.wait && !t.told && Date.now() - t.start >= t.wait*1000){ t.told = true; say(t.then); navigator.vibrate?.([300,120,300]); }
  drawTimers();
}, 500);
function stopBeat(){ clearInterval(beat); beat = null; }
function toggleBeat(button){
  if (beat){ stopBeat(); button.textContent = "Start 110 beat"; return; }
  audio ||= new AudioContext(); button.textContent = "Stop beat"; note("110 beat started");
  beat = setInterval(() => { const o = audio.createOscillator(), g = audio.createGain(); o.frequency.value = 880; g.gain.setValueAtTime(.25, audio.currentTime); g.gain.exponentialRampToValueAtTime(.001, audio.currentTime+.08); o.connect(g).connect(audio.destination); o.start(); o.stop(audio.currentTime+.09); button.animate([{transform:"scale(1.07)"},{transform:"scale(1)"}], {duration:250}); }, 60000/110);
}

/* ---------- panels ---------- */
function explain(read){
  const name = k => k === "none" ? "Nothing I know" : ALL_CARDS[k].title;
  $("why").innerHTML = `<p class="small">${read.rule ? `Safety rule used: ${esc(read.rule)}.` : "No safety rule applied."} Words it recognised: ${read.why.map(esc).join(", ") || "none"}.</p>
    ${read.ranked.map(([k,p]) => `<div class="rank"><span>${name(k)}</span><div><i style="--v:${p}"></i></div></div>`).join("")}
    <p class="small">Bars are the model's relative scores, not the chance of a diagnosis. ${read.sure ? "It opened the card directly." : "It was not sure, so it asked."}</p>`;
}
function drawLog(){
  $("log").innerHTML = s.log.length ? s.log.map(e => `<li><time>${hhmm(e.at)}</time>${esc(e.what)}</li>`).join("") : `<li class="small">Nothing recorded yet.</li>`;
}
const notes = () => report({started:s.started, card:s.key && ALL_CARDS[s.key].title, said:s.said, log:s.log, step:s.key ? s.step+1 : 0, steps:s.key ? ALL_CARDS[s.key].steps.length : 0});
$("copy").onclick = async () => { try { await navigator.clipboard.writeText(notes()); toast("Notes copied"); } catch { toast("Copy was blocked. Select the timeline by hand."); } };
$("reset").onclick = start;
$("now").addEventListener("click", e => { const b = e.target.closest("button[data-by]"); if (b) move(+b.dataset.by); });
$("ask").addEventListener("submit", e => { e.preventDefault(); const v = $("words").value; $("words").value = ""; hear(v); });
$("voice").onclick = () => {
  voiceOn = !voiceOn; $("voice").textContent = voiceOn ? "Voice on" : "Voice off"; $("voice").setAttribute("aria-pressed", String(voiceOn));
  if (voiceOn && s.key) speak(ALL_CARDS[s.key].steps[s.step]); else speechSynthesis?.cancel();
};

/* ---------- listening ---------- */
const Rec = window.SpeechRecognition || window.webkitSpeechRecognition, mic = $("mic");
if (!Rec){ mic.disabled = true; $("micnote").textContent = "This browser cannot listen. Type instead. Typing stays on this device."; }
mic.onclick = () => {
  if (listening){ listening.stop(); return; }
  speechSynthesis?.cancel();
  listening = new Rec(); listening.lang = "en-US"; listening.interimResults = true;
  listening.onresult = e => { const r = e.results[e.results.length-1]; $("words").value = r[0].transcript; if (r.isFinal){ $("words").value = ""; hear(r[0].transcript); } };
  listening.onerror = e => toast(e.error === "not-allowed" ? "Microphone not allowed. You can type." : "Did not catch that. Try again or type.");
  listening.onend = () => { listening = null; mic.setAttribute("aria-pressed", "false"); };
  mic.setAttribute("aria-pressed", "true"); listening.start();
};

/* ---------- the orb: calm when idle, ripples when listening or speaking ---------- */
const orb = $("orb"), g = orb.getContext("2d");
let energy = 0;
loop(orb, (t, dt) => {
  const goal = listening ? 1 : speaking || feed.querySelector(".typing") ? .65 : .18;
  energy += (goal - energy)*Math.min(1, dt*6);
  const label = listening ? "Listening." : speaking ? "Speaking." : s?.key ? "Following: " + ALL_CARDS[s.key].title : "Ready. Say or type what is happening.";
  if ($("state").textContent !== label) $("state").textContent = label;
  g.clearRect(0,0,144,144);
  [["#0F7A55",.35,4.2,57],["#C98A0B",.6,2.1,52],["#E4432D",1,0,45]].forEach(([color, alpha, phase, size]) => {
    g.beginPath(); g.fillStyle = color; g.globalAlpha = alpha;
    for (let i = 0; i <= 72; i++){
      const a = i/72*Math.PI*2, r = size + Math.sin(a*3 + t*2.2 + phase)*10*energy + Math.sin(a*5 - t*3.1 + phase)*6*energy;
      const x = 72 + Math.cos(a)*r, y = 72 + Math.sin(a)*r; i ? g.lineTo(x,y) : g.moveTo(x,y);
    }
    g.fill();
  });
  g.globalAlpha = 1; g.fillStyle = "#fff";
  g.fill(new Path2D("M78 42 52 76h16l-6 26 30-37H75z"));
});

load("guide").then(r => {
  $("tested").textContent = `Tested once on ${r.n} phrases saved before the model was built: ${r.guide.right} right outright, ${r.guide.asked_with} asked and offered the right card, ${r.guide.asked_without} asked without it, ${r.guide.wrong} opened a wrong card. Keyword rules alone: ${r.rules.right} right and ${r.rules.wrong} wrong. The same SI tool wrote the test and training phrases, so real use will likely be worse.`;
}).catch(() => {});
start();
const q = new URLSearchParams(location.search).get("say");
if (q) hear(q);
