import { load } from "./shell.js";
import { liquid } from "./liquid.js";
import { ITEMS, icon } from "./icons.js";

load("model").then(m => {
  document.getElementById("s-lab").textContent = m.labelled.toLocaleString("en-US");
  document.getElementById("s-acc").textContent = (m.rows[1].balanced_accuracy*100).toFixed(1) + "%";
  document.getElementById("s-acc-note").textContent = `balanced accuracy for our model on ${m.confirmation.toLocaleString("en-US")} records outside the five development cities, against ${(m.rows[0].balanced_accuracy*100).toFixed(1)}% for a simple rule${m.h1.passed ? "" : ". Too close to call"}`;
}).catch(() => {});

// Effect 1: liquid cursor reveal. Day map underneath, night map inside the droplet.
const box = document.getElementById("liquid");
let devices = [];
function scene(g, W, H, dark){
  g.fillStyle = dark ? "#0E141C" : "#E9E3D4"; g.fillRect(0,0,W,H);
  g.strokeStyle = dark ? "#ffffff0e" : "#0f172a10"; g.lineWidth = 1;
  for (let x = .5; x < W; x += 44){ g.beginPath(); g.moveTo(x,0); g.lineTo(x,H); g.stroke(); }
  for (let y = .5; y < H; y += 44){ g.beginPath(); g.moveTo(0,y); g.lineTo(W,y); g.stroke(); }
  if (!devices.length) return;
  const lats = devices.map(d => d.lat).sort((a,b)=>a-b), lons = devices.map(d => d.lon).sort((a,b)=>a-b), q = (v,f) => v[Math.floor(f*(v.length-1))];
  const [s,n,w,e] = [q(lats,.04), q(lats,.96), q(lons,.04), q(lons,.96)], kx = Math.cos((s+n)/2*Math.PI/180), scale = Math.max((W-40)/((e-w)*kx), (H-40)/(n-s));
  const xy = d => [W/2 + (d.lon-(w+e)/2)*kx*scale, H/2 - (d.lat-(s+n)/2)*scale];
  for (const d of devices){
    const [x,y] = xy(d), all = d.hours === "24/7", none = !d.hours;
    g.beginPath(); g.arc(x,y, dark ? (all ? 7 : 4.5) : 5.5, 0, 7);
    if (!dark){ g.fillStyle = all ? "#15803D" : none ? "#C98A0B" : "#7D838A"; g.fill(); g.strokeStyle = "#FAF7F2"; g.lineWidth = 1.5; g.stroke(); }
    else if (all){ g.fillStyle = "#3FE0A1"; g.shadowColor = "#3FE0A1"; g.shadowBlur = 16; g.fill(); g.shadowBlur = 0; }
    else if (none){ g.strokeStyle = "#E8A317"; g.lineWidth = 1.8; g.stroke(); }
    else { g.strokeStyle = "#65707C"; g.lineWidth = 1.3; g.beginPath(); g.moveTo(x-4,y-4); g.lineTo(x+4,y+4); g.moveTo(x+4,y-4); g.lineTo(x-4,y+4); g.stroke(); }
  }
  g.fillStyle = dark ? "#FAF7F2" : "#0F172A"; g.font = "600 12px 'IBM Plex Mono', monospace";
  g.fillText(dark ? "AT NIGHT: GREEN IS LISTED OPEN" : "EVERY MAPPED DEVICE", 18, 28);
}
// Hidden while About is text-first: then no WebGL and no Zurich download.
if (!box.hidden) {
const start = liquid(box, box.querySelector("canvas"), scene);
load("area_zrh").then(a => {
  devices = a.devices; start();
  const round = devices.filter(d => d.hours === "24/7").length, none = devices.filter(d => !d.hours).length;
  document.getElementById("tag").innerHTML = `<b>Zurich: ${devices.length} mapped defibrillators</b><br>
    <span class="dot" style="background:var(--open)"></span>${round} listed 24/7
    &nbsp;<span class="dot" style="background:var(--unknown)"></span>${none} no hours
    &nbsp;<span class="dot" style="background:var(--shut)"></span>${devices.length - round - none} limited`;
}).catch(() => document.getElementById("tag").textContent = "Map records did not load. Run the site through a local server.");
}

document.getElementById("strip").innerHTML = Object.entries(ITEMS).map(([k,v]) => `<a class="item" href="index.html#${k}" style="--c:${v.color}">${icon(k,72)}<h3>${v.name}</h3><p>${v.use}</p></a>`).join("");
