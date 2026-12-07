import { shell, still } from "./shell.js";
import { tilt, kinetic } from "./fx.js";
import { THREE, stage, lights, mat, paint, rounded } from "./gl.js";
import { ITEMS, icon } from "./icons.js";
shell("kit.html");
kinetic(document.querySelector("h1"));

/* Foil cards: tilt toward the pointer with a light sweep. */
const foils = document.getElementById("foils");
foils.innerHTML = Object.entries(ITEMS).map(([k,v]) => `<a class="foil" href="index.html#${k}" style="--c:${v.color}"><span class="mono">${v.short.toUpperCase()}</span>${icon(k,120,"#fff")}<div><h3>${v.name}</h3><p>${v.use}</p></div></a>`).join("");
for (const card of foils.children) tilt(card);

/* ---------- Effect 6: the device spins and changes its face mid-turn ---------- */
const STATES = [
  {name:"Open", bg:"#0F7A55", body:0xE4432D, line:"LISTED 24/7", text:"The record says it is available around the clock. Still not a promise: cabinets break and records age."},
  {name:"Unknown", bg:"#C98A0B", body:0x15181B, line:"NO HOURS LISTED", text:"About this one the map is silent. Our model offers an estimate and says that it is an estimate."},
  {name:"Locked", bg:"#4A525C", body:0x8D949C, line:"LIMITED HOURS", text:"The record gives hours that do not cover the whole day. At night we treat it as out of reach."}
];
const flipEl = document.getElementById("flip");
const f = stage(flipEl, {fov:30, z:11, shadows:true});
const title = document.getElementById("fliptitle"), text = document.getElementById("fliptext");
let want = 0;
const say = i => { title.textContent = STATES[i].name; text.textContent = STATES[i].text; };
say(0);
if (f){
  const {scene, pointer} = f; lights(scene, {key:2.6, fill:1.2, shadows:true});
  const unit = new THREE.Group(); scene.add(unit);
  const shell3 = mat(STATES[0].body, .33, .1);
  const box = new THREE.Mesh(rounded(3.3, 3.1, 1.15, .55), shell3); box.castShadow = true;
  const handle = new THREE.Mesh(new THREE.TorusGeometry(.78,.19,16,40,Math.PI), mat(0x15181B,.4)); handle.position.y = 1.55;
  const faces = STATES.map(s => paint(768, 720, (c,w,h) => { c.fillStyle = "#F6F2E9"; c.beginPath(); c.roundRect(0,0,w,h,64); c.fill(); c.fillStyle = s.bg; c.beginPath(); c.moveTo(384,440); c.bezierCurveTo(130,270,190,80,384,200); c.bezierCurveTo(578,80,638,270,384,440); c.fill(); c.strokeStyle="#fff"; c.lineWidth=24; c.lineJoin="round"; c.beginPath(); c.moveTo(410,150); c.lineTo(340,265); c.lineTo(425,265); c.lineTo(355,385); c.stroke(); c.fillStyle="#15181B"; c.textAlign="center"; c.font="800 128px 'Archivo', sans-serif"; c.fillText("AED",384,566); c.font="600 40px 'IBM Plex Mono', monospace"; c.fillText(s.line,384,646); }));
  const front = new THREE.MeshStandardMaterial({map:faces[0], transparent:true, roughness:.5});
  const label = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 2.53), front); label.position.z = .66;
  const back = label.clone(); back.position.z = -.66; back.rotation.y = Math.PI;
  const latch = new THREE.Mesh(rounded(.9,.24,.2,.08), mat(0xF6F2E9)); latch.position.set(0,-1.5,.6);
  unit.add(box, handle, label, back, latch);
  const confetti = [...Array(26)].map((_,i) => { const m = new THREE.Mesh(i%2 ? new THREE.TorusGeometry(.18,.07,10,24) : rounded(.34,.12,.1,.05), mat(i%3 ? 0xF6F2E9 : 0x15181B)); m.position.set((Math.random()-.5)*11, (Math.random()-.5)*8, -2 - Math.random()*4); scene.add(m); return m; });
  document.fonts?.ready.then(() => faces.forEach(t => t.needsUpdate = true));
  f.onSize = (w,h) => { f.camera.position.z = Math.max(12.5, 12.5/(w/h)*.95); };
  let angle = 0, goal = 0, current = 0;
  f.run((t, dt) => {
    angle += (goal - angle)*Math.min(1, dt*4.2);
    if (current !== want && Math.abs(goal - angle) < Math.PI){ current = want; front.map = faces[current]; shell3.color.set(STATES[current].body); flipEl.style.background = STATES[current].bg; }
    unit.rotation.y = angle + (Math.abs(pointer.x) <= 1 ? pointer.x*.45 : Math.sin(t*.8)*.28);
    unit.rotation.x = (Math.abs(pointer.y) <= 1 ? -pointer.y*.22 : .05); unit.rotation.z = Math.sin(t*.6)*.06; unit.position.y = Math.sin(t*1.4)*.14;
    confetti.forEach((m,i) => { m.rotation.x += dt*(.4+i%3*.2); m.rotation.z += dt*.3; m.position.y += Math.sin(t+i)*.003; });
  });
  window.__spin = () => { goal += Math.PI*2; };
}
document.getElementById("states").addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return;
  for (const x of b.parentElement.children) x.setAttribute("aria-pressed", String(x === b));
  want = +b.dataset.v; say(want); window.__spin?.();
});
