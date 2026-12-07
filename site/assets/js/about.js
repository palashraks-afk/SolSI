import { shell, still, load } from "./shell.js";
import { kinetic, countUp } from "./fx.js";
import "./pitch.js";
shell("about.html");
kinetic(document.querySelector(".hero h1"));

/* Particles: dots in a heart morph into the world, every dot a real mapped defibrillator. */
const box = document.getElementById("world"), canvas = box.querySelector("canvas"), g = canvas.getContext("2d");
const sample = await load("world/sample").catch(() => null);
if (sample && g){
  const total = document.getElementById("total");
  total.textContent = sample.total.toLocaleString("en-US");
  countUp(total);
  document.getElementById("worldnote").textContent = `defibrillators on OpenStreetMap, downloaded for this project. ${sample.listed.toLocaleString("en-US")} say when they can be reached. ${sample.silent.toLocaleString("en-US")} do not. Each dot is one real record (a sample of ${sample.points.length.toLocaleString("en-US")}); red ones list 24/7.`;
  const heart = i => { const a = i*2.399963, r = Math.sqrt((i % 997)/997); const t = a % (Math.PI*2); return [16*Math.sin(t)**3*r/17, (13*Math.cos(t) - 5*Math.cos(2*t) - 2*Math.cos(3*t) - Math.cos(4*t))*r/17]; };
  let W = 0, H = 0, from = [], to = [];
  function size(){
    const dpr = Math.min(2, devicePixelRatio || 1);
    W = box.clientWidth; H = box.clientHeight; canvas.width = W*dpr; canvas.height = H*dpr; g.setTransform(dpr,0,0,dpr,0,0);
    const s = Math.min(W/360, (H*.78)/140);
    from = sample.points.map((_, i) => { const [x,y] = heart(i); return [W/2 + x*H*.3, H*.4 - y*H*.3]; });
    to = sample.points.map(([lat,lon]) => [W/2 + lon*s, H*.42 - (lat - 14)*s]);
  }
  let p = still ? 1 : 0, on = false, started = 0;
  function paint(now){
    if (!still && on) p = Math.min(1, (now - started)/2600);
    g.clearRect(0,0,W,H);
    for (let i = 0; i < sample.points.length; i++){
      const k = Math.min(1, Math.max(0, p*1.6 - (i % 600)/1000)), e = k < .5 ? 4*k*k*k : 1 - Math.pow(-2*k + 2, 3)/2;
      g.fillStyle = sample.points[i][2] ? "#FF4A24" : "#F1EFEACC";
      g.fillRect(from[i][0] + (to[i][0]-from[i][0])*e, from[i][1] + (to[i][1]-from[i][1])*e, 1.6, 1.6);
    }
    if (!still && p < 1 && on) requestAnimationFrame(paint);
  }
  size(); paint(0);
  addEventListener("resize", () => { size(); paint(performance.now()); });
  new IntersectionObserver(([e]) => { if (e.isIntersecting && !on){ on = true; started = performance.now(); requestAnimationFrame(paint); } }, {threshold:.45}).observe(box);
}
for (const el of document.querySelectorAll(".stat strong")) setTimeout(() => countUp(el), 400);
