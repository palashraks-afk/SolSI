import { shell, still, loop } from "./shell.js";
import { THREE, stage, lights, mat, paint, rounded } from "./gl.js";
shell("kit.html");

/* ---------- Effect 3: a dense pile of matte crosses and kit pieces with momentum ---------- */
const pileEl = document.getElementById("pile");
const p = stage(pileEl, {fov:32, z:26, shadows:true});
if (p){
  const {scene, camera, pointer} = p;
  const key = lights(scene, {key:2.8, fill:.8, shadows:true}); key.position.set(6,10,12);
  const accents = [0xE4432D, 0x21C58B, 0xF2B01E, 0x3C7BF0]; let a = 0;
  const white = mat(0xF1EEE6,.45), dark = mat(0x262C34,.5), accent = mat(accents[0],.38);
  const arm = rounded(1.9, .62, .5, .24), arm2 = rounded(.62, 1.9, .5, .24);
  const cross = m => { const g = new THREE.Group(); const x = new THREE.Mesh(arm,m), y = new THREE.Mesh(arm2,m); g.add(x,y); const z = new THREE.Mesh(new THREE.CapsuleGeometry(.3,1.25,6,16), m); z.rotation.x = Math.PI/2; g.add(z); return g; };
  const bodies = [];
  const n = innerWidth < 700 ? 34 : 70;
  for (let i = 0; i < n; i++){
    const m = i%3 === 0 ? accent : i%3 === 1 ? white : dark;
    const o = cross(m); o.traverse(c => { if (c.isMesh) c.castShadow = c.receiveShadow = true; });
    const k = .62 + (i%5)*.11; o.scale.setScalar(k);
    o.position.set((Math.random()-.5)*20, (Math.random()-.5)*12, (Math.random()-.5)*6);
    o.rotation.set(Math.random()*6, Math.random()*6, Math.random()*6);
    scene.add(o); bodies.push({o, v:new THREE.Vector3(), w:new THREE.Vector3(Math.random()-.5, Math.random()-.5, Math.random()-.5), r:.9*k});
  }
  const plane = new THREE.Plane(new THREE.Vector3(0,0,1), 0), ray = new THREE.Raycaster(), hit = new THREE.Vector3(), last = new THREE.Vector3(), d = new THREE.Vector3();
  pileEl.addEventListener("click", () => { a = (a+1)%accents.length; accent.color.set(accents[a]); bodies.forEach(b => b.v.addScaledVector(b.o.position.clone().normalize(), 9)); });
  p.run((t, dt) => {
    let over = false;
    if (Math.abs(pointer.x) <= 1){ ray.setFromCamera(pointer, camera); over = !!ray.ray.intersectPlane(plane, hit); }
    else if (!still && (t % 6) < 1.6){ hit.set(Math.sin(t*.9)*3, Math.cos(t*1.4)*2, 0); over = true; }
    const speed = Math.min(30, hit.distanceTo(last)/Math.max(dt,.001)); last.copy(hit);
    for (const b of bodies){
      b.v.addScaledVector(b.o.position, -4.2*dt);                 // pull to the middle
      if (over){ d.subVectors(b.o.position, hit); d.z *= .35; const l = d.length(); if (l < 3.1) b.v.addScaledVector(d.normalize(), (3.1-l)*(22 + speed*2.4)*dt); }
    }
    for (let i = 0; i < bodies.length; i++) for (let j = i+1; j < bodies.length; j++){
      const A = bodies[i], B = bodies[j]; d.subVectors(B.o.position, A.o.position); const min = A.r + B.r, l2 = d.lengthSq();
      if (l2 < min*min && l2 > 1e-6){ const l = Math.sqrt(l2), push = (min-l)/l*.5; A.o.position.addScaledVector(d,-push); B.o.position.addScaledVector(d,push); d.multiplyScalar(1/l); const rel = B.v.dot(d) - A.v.dot(d); if (rel < 0){ A.v.addScaledVector(d, rel*.55); B.v.addScaledVector(d, -rel*.55); } A.w.addScaledVector(d, .03); B.w.addScaledVector(d, -.03); }
    }
    for (const b of bodies){ b.v.multiplyScalar(Math.pow(.25, dt)); b.o.position.addScaledVector(b.v, dt); b.o.rotation.x += (b.w.x + b.v.y*.12)*dt; b.o.rotation.y += (b.w.y + b.v.x*.12)*dt; }
  });
}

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
  const faces = STATES.map(s => paint(768, 720, (c,w,h) => { c.fillStyle = "#F6F2E9"; c.beginPath(); c.roundRect(0,0,w,h,64); c.fill(); c.fillStyle = s.bg; c.beginPath(); c.moveTo(384,440); c.bezierCurveTo(130,270,190,80,384,200); c.bezierCurveTo(578,80,638,270,384,440); c.fill(); c.strokeStyle="#fff"; c.lineWidth=24; c.lineJoin="round"; c.beginPath(); c.moveTo(410,150); c.lineTo(340,265); c.lineTo(425,265); c.lineTo(355,385); c.stroke(); c.fillStyle="#15181B"; c.textAlign="center"; c.font="800 128px 'Bricolage Grotesque', sans-serif"; c.fillText("AED",384,566); c.font="600 40px 'IBM Plex Mono', monospace"; c.fillText(s.line,384,646); }));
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

/* ---------- Effect 9: cards bent around a tilted 3D cylinder ---------- */
const ITEMS = [["Defibrillator (AED)","Studied here","#E4432D"],["Naloxone","Opioid overdose","#3C7BF0"],["Epinephrine","Severe allergy","#F2B01E"],["Bleeding kit","Heavy bleeding","#15181B"],["Tourniquet","Limb bleeding","#0F7A55"],["Fire blanket","Small fires","#B92F1D"],["Cooling centre","Extreme heat","#2BA3C7"],["Shelter","Storms and smoke","#7D838A"],["Water point","Outages","#4A6FA5"]];
const ring = document.getElementById("ring"), cyl = document.getElementById("cyl");
const radius = 440, step = 360/ITEMS.length;
ring.innerHTML = ITEMS.map(([n,w,c],i) => `<article style="transform:rotateY(${i*step}deg) translateZ(${radius}px)"><b style="--c:${c}">${String(i+1).padStart(2,"0")}</b><div><h3>${n}</h3><p class="small" style="margin-top:8px">${w}</p></div></article>`).join("");
let rot = 0, vr = 9, grab = null;
cyl.addEventListener("pointerdown", e => { grab = e.clientX; cyl.setPointerCapture(e.pointerId); });
cyl.addEventListener("pointermove", e => { if (grab === null) return; const dx = e.clientX - grab; grab = e.clientX; rot += dx*.25; vr = dx*14; });
cyl.addEventListener("pointerup", () => grab = null);
loop(cyl, (t, dt) => {
  if (grab === null){ vr += (9 - vr)*Math.min(1, dt*1.4); rot += still ? 0 : vr*dt; }
  const k = Math.min(1, cyl.clientWidth/900);
  ring.style.transform = `scale(${.62 + .38*k}) translateZ(${-radius}px) rotateX(-8deg) rotateZ(-3deg) rotateY(${rot}deg)`;
});
