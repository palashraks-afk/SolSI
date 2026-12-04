import { shell, still, loop, load, MARK } from "./shell.js";
shell("index.html");

// Effect 8: clip-path reveal, once per visit.
if (!still && !sessionStorageGet("intro")){
  const el = document.createElement("div");
  el.className = "intro"; el.setAttribute("aria-hidden", "true");
  el.innerHTML = `<div>${MARK}Fastest Reach</div>`;
  document.body.append(el); setTimeout(() => el.remove(), 2700);
  try { sessionStorage.setItem("intro", "1"); } catch {}
}
function sessionStorageGet(k){ try { return sessionStorage.getItem(k); } catch { return null; } }

load("model").then(m => {
  document.getElementById("s-lab").textContent = m.labeled.toLocaleString("en-US");
  document.getElementById("s-lim").textContent = Math.round(100*m.limited/m.labeled) + "%";
}).catch(() => {});

// Effect 1: liquid cursor reveal. Day map underneath, night map uncovered by a fluid trail.
const box = document.getElementById("liquid"), canvas = box.querySelector("canvas"), ctx = canvas.getContext("2d");
const day = document.createElement("canvas"), night = document.createElement("canvas"), mask = document.createElement("canvas"), cut = document.createElement("canvas");
let W = 0, H = 0, dpr = 1, devices = [], trail = [], pointer = null, lastMove = -9;

load("area_zrh").then(a => {
  devices = a.devices; draw();
  const round = devices.filter(d => d.hours === "24/7").length, none = devices.filter(d => !d.hours).length;
  document.getElementById("tag").innerHTML = `<b>${a.title}: ${devices.length} mapped devices.</b><br>
    <span class="dot" style="background:var(--open)"></span>${round} listed 24/7
    &nbsp;<span class="dot" style="background:var(--unknown)"></span>${none} no hours
    &nbsp;<span class="dot" style="background:var(--shut)"></span>${devices.length - round - none} limited hours`;
}).catch(() => document.getElementById("tag").textContent = "Map records did not load. Run the site through a local server.");

function draw(){
  dpr = Math.min(2, devicePixelRatio || 1); W = box.clientWidth; H = box.clientHeight;
  for (const c of [canvas, day, night, mask, cut]){ c.width = W*dpr; c.height = H*dpr; }
  if (!devices.length) return;
  const lats = devices.map(d => d.lat).sort((a,b)=>a-b), lons = devices.map(d => d.lon).sort((a,b)=>a-b);
  const q = (v,f) => v[Math.floor(f*(v.length-1))];
  const [s,n,w,e] = [q(lats,.02), q(lats,.98), q(lons,.02), q(lons,.98)];
  const kx = Math.cos((s+n)/2*Math.PI/180), scale = Math.max((W-60)/((e-w)*kx), (H-60)/(n-s));
  const xy = d => [W/2 + (d.lon-(w+e)/2)*kx*scale, H/2 - (d.lat-(s+n)/2)*scale];
  for (const [c, dark] of [[day,false],[night,true]]){
    const g = c.getContext("2d"); g.setTransform(dpr,0,0,dpr,0,0);
    g.fillStyle = dark ? "#0E141C" : "#E9E3D4"; g.fillRect(0,0,W,H);
    g.strokeStyle = dark ? "#ffffff10" : "#15181b12"; g.lineWidth = 1;
    for (let x = 0; x < W; x += 46){ g.beginPath(); g.moveTo(x,0); g.lineTo(x,H); g.stroke(); }
    for (let y = 0; y < H; y += 46){ g.beginPath(); g.moveTo(0,y); g.lineTo(W,y); g.stroke(); }
    for (const d of devices){
      const [x,y] = xy(d), all = d.hours === "24/7", none = !d.hours;
      g.beginPath(); g.arc(x,y, dark ? (all ? 6.5 : 4) : 5.5, 0, 7);
      if (!dark){ g.fillStyle = all ? "#0F7A55" : none ? "#C98A0B" : "#7D838A"; g.fill(); }
      else if (all){ g.fillStyle = "#3FE0A1"; g.shadowColor = "#3FE0A1"; g.shadowBlur = 14; g.fill(); g.shadowBlur = 0; }
      else if (none){ g.strokeStyle = "#E8A317"; g.lineWidth = 1.5; g.stroke(); }
      else { g.strokeStyle = "#5A636E"; g.lineWidth = 1; g.stroke(); g.beginPath(); g.moveTo(x-3,y-3); g.lineTo(x+3,y+3); g.stroke(); }
    }
    g.fillStyle = dark ? "#F6F2E9" : "#15181B"; g.font = "600 12px 'IBM Plex Mono', monospace";
    g.fillText(dark ? "NIGHT: WHAT IS LISTED AS OPEN" : "DAY: EVERY MAPPED DEVICE", 18, 28);
  }
  render(0);
}
new ResizeObserver(draw).observe(box);
box.addEventListener("pointermove", e => { const r = box.getBoundingClientRect(); pointer = [e.clientX-r.left, e.clientY-r.top]; lastMove = performance.now()/1000; });

function render(t){
  if (!W || !devices.length) return;
  const idle = t - lastMove > 2.5;
  const p = idle ? [W*(.5 + .32*Math.sin(t*.55)), H*(.5 + .28*Math.sin(t*.83 + 1))] : pointer;
  const prev = trail.length ? trail[trail.length-1] : null;
  trail.push({x:p[0], y:p[1], born:t, v: prev ? Math.hypot(p[0]-prev.x, p[1]-prev.y) : 0});
  trail = trail.filter(q => t - q.born < 1.15);
  const m = mask.getContext("2d"); m.setTransform(dpr,0,0,dpr,0,0); m.clearRect(0,0,W,H);
  // Blurred circles plus a hard alpha threshold make the blobs merge like liquid.
  m.filter = "blur(18px)"; m.fillStyle = "#000";
  const R = Math.min(W,H)*.19;
  for (const q of trail){
    const age = (t - q.born)/1.15, wob = 1 + .16*Math.sin(q.born*13 + t*5);
    m.beginPath(); m.arc(q.x + Math.sin(q.born*9+t*3)*age*26, q.y + Math.cos(q.born*7+t*2)*age*26, Math.max(1, R*(1-age)*wob + Math.min(24, q.v*.5)), 0, 7); m.fill();
  }
  if (still){ m.beginPath(); m.arc(W*.62, H*.5, R*1.5, 0, 7); m.fill(); }
  m.filter = "none";
  const k = cut.getContext("2d"); k.setTransform(1,0,0,1,0,0); k.globalCompositeOperation = "copy"; k.drawImage(mask,0,0);
  for (let i = 0; i < 3; i++){ k.globalCompositeOperation = "source-over"; k.drawImage(cut,0,0); }
  k.globalCompositeOperation = "source-in"; k.drawImage(night,0,0);
  ctx.setTransform(1,0,0,1,0,0); ctx.drawImage(day,0,0); ctx.drawImage(cut,0,0);
}
loop(box, render);
