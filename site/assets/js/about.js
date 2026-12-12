import { shell, still, progress, loop, load, MARK } from "./shell.js";
import "./pitch.js";
shell("about.html");

// About is text-first. The effects below run only if their section is shown again (remove its hidden
// attribute in about.html); Three.js is not downloaded while the particle cloud is hidden.

/* ---------- Effect 4: tens of thousands of particles forming the device, scattering at the cursor ---------- */
const el = document.getElementById("dust");
const { THREE, stage } = el.hidden ? {} : await import("./gl.js");
const s = el.hidden ? null : stage(el, {fov:38, z:12});
if (s){
  const {scene, camera, pointer} = s;
  const N = innerWidth < 700 ? 22000 : 60000;
  const home = new Float32Array(N*3), pos = new Float32Array(N*3), vel = new Float32Array(N*3), col = new Float32Array(N*3);
  const heart = (x,y) => { const X = x/1.05, Y = (y+.15)/1.05 ; const a = X*X + Y*Y - 1; return a*a*a - X*X*Y*Y*Y <= 0; };
  const bolt = (x,y) => { const pts = [[.22,.72],[-.34,-.02],[0,-.02],[-.2,-.66],[.36,.14],[.02,.14]]; let inside = false; for (let i=0,j=pts.length-1;i<pts.length;j=i++){ const [xi,yi]=pts[i],[xj,yj]=pts[j]; if ((yi>y)!==(yj>y) && x < (xj-xi)*(y-yi)/(yj-yi)+xi) inside=!inside; } return inside; };
  const white = new THREE.Color("#FAF7F2"), red = new THREE.Color("#DC2626"), grey = new THREE.Color("#8C95A0");
  let i = 0;
  const put = (x,y,z,c) => { home.set([x,y,z], i*3); col.set([c.r,c.g,c.b], i*3); i++; };
  while (i < N){
    const r = Math.random();
    if (r < .8){                                   // rounded AED body, mostly on its surface
      let x = (Math.random()*2-1)*2.6, y = (Math.random()*2-1)*2.3, z = (Math.random()*2-1)*.8;
      const k = Math.floor(Math.random()*3); if (k === 0) z = Math.sign(z)*.8; else if (k === 1 && Math.random()<.5) x = Math.sign(x)*2.6; else if (k === 2 && Math.random()<.5) y = Math.sign(y)*2.3;
      if (Math.pow(Math.abs(x)/2.6,6) + Math.pow(Math.abs(y)/2.3,6) > 1) continue;
      let c = red; if (z > .55 && heart(x/1.5, y/1.4)) c = bolt(x/1.5, y/1.4) ? red : white;
      put(x, y - .35, z, c);
    } else if (r < .92){                           // handle
      const a = Math.random()*Math.PI, b = Math.random()*Math.PI*2, R = 1.15, t = .27;
      put(Math.cos(a)*(R + t*Math.cos(b)), 1.95 + Math.sin(a)*(R + t*Math.cos(b)), t*Math.sin(b), grey);
    } else {                                       // floor disc
      const a = Math.random()*Math.PI*2, d = 3 + Math.random()*1.6; put(Math.cos(a)*d, -3.25 + Math.random()*.05, Math.sin(a)*d*.5, grey);
    }
  }
  pos.set(home);
  if (!still) for (let k = 0; k < N*3; k++) pos[k] = home[k] + (Math.random()-.5)*1.6;
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(pos,3)); geo.setAttribute("color", new THREE.BufferAttribute(col,3));
  const cloud = new THREE.Points(geo, new THREE.PointsMaterial({size:.036, vertexColors:true, transparent:true, opacity:.92})); scene.add(cloud);
  scene.background = new THREE.Color("#0F172A");
  const plane = new THREE.Plane(new THREE.Vector3(0,0,1), -.5), ray = new THREE.Raycaster(), hit = new THREE.Vector3(), local = new THREE.Vector3();
  s.onSize = (w,h) => { camera.position.z = w/h < .9 ? 19 : 12; };
  s.run((t, dt) => {
    cloud.rotation.y = still ? -.35 : Math.sin(t*.35)*.45; cloud.updateMatrixWorld();
    let active = false;
    if (Math.abs(pointer.x) <= 1){ ray.setFromCamera(pointer, camera); active = !!ray.ray.intersectPlane(plane, hit); }
    else if (!still && (t % 8) > 6.4){ hit.set(Math.sin(t*1.9)*2.4, Math.cos(t*1.3)*1.6, .5); active = true; }
    if (active){ local.copy(hit); cloud.worldToLocal(local); }
    const drag = Math.pow(.02, dt);
    for (let k = 0; k < N*3; k += 3){
      if (active){
        const dx = pos[k]-local.x, dy = pos[k+1]-local.y, d2 = dx*dx + dy*dy;
        if (d2 < 1.4){ const f = (1.4-d2)*34*dt; vel[k] += dx*f + (Math.random()-.5)*f*2; vel[k+1] += dy*f + (Math.random()-.5)*f*2; vel[k+2] += (Math.random()-.3)*f*3; }
      }
      for (let a = 0; a < 3; a++){ vel[k+a] = (vel[k+a] + (home[k+a]-pos[k+a])*11*dt)*drag; pos[k+a] += vel[k+a]*dt; }
    }
    geo.attributes.position.needsUpdate = true;
  });
}

/* ---------- Effect 10: a swarm of cursors builds the finder screen as you scroll ---------- */
const board = document.getElementById("board"), section = document.getElementById("build");
if (!section.hidden) {
const model = await load("model").catch(() => null);
const acc = model?.rows ? (model.rows[1].balanced_accuracy*100).toFixed(1) + "%" : "–";
const rows = model?.labelled ? model.labelled.toLocaleString("en-US") : "–";
// owner, colour, x, y, width, height (percent of the board), style, contents
const PARTS = [
  ["Data","#2456C9",0,0,100,13,"bar",`${MARK}<b>Lifegrid</b><span>Find</span><span>Steps</span><span>Field check</span>`],
  ["Route","#15803D",34,16,66,84,"mapbox",`<svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice"><path d="M0 70H400M0 190H400M90 0V300M260 0V300" stroke="#fff" stroke-width="12" fill="none"/><path d="M200 150L120 120" stroke="#DC2626" stroke-width="6"/><path d="M200 150L300 215" stroke="#2456C9" stroke-width="6" stroke-dasharray="3 12" stroke-linecap="round"/><circle cx="200" cy="150" r="13" fill="#0F172A"/><circle cx="120" cy="120" r="10" fill="#C98A0B"/><circle cx="300" cy="215" r="10" fill="#15803D"/><circle cx="170" cy="230" r="8" fill="#7D838A"/><circle cx="320" cy="70" r="8" fill="#7D838A"/></svg>`],
  ["Model","#DC2626",0,16,32,24,"tile",`<small>records learned from</small><b>${rows}</b>`],
  ["Check","#8A4FBF",0,43,32,24,"tile",`<small>model on unseen places</small><b>${acc}</b>`],
  ["Data","#2456C9",0,70,32,13,"pill",`<i style="background:#C98A0B"></i>Helper 1: near, no hours`],
  ["Route","#15803D",0,86,32,14,"pill",`<i style="background:#15803D"></i>Helper 2: listed 24/7`]
];
const els = PARTS.map(([, , x,y,w,h,cls,html]) => { const d = document.createElement("div"); d.className = "part " + cls; d.style.cssText = `left:${x}%;top:${y}%;width:${w}%;height:${h}%`; d.innerHTML = html; board.append(d); return d; });
const JOBS = [["Data","#2456C9"],["Model","#DC2626"],["Route","#15803D"],["Check","#8A4FBF"]];
const cursors = JOBS.map(([name,c]) => { const d = document.createElement("div"); d.className = "cursor"; d.innerHTML = `<svg viewBox="0 0 22 22"><path d="M2 2l7 18 3-7 7-3z" fill="${c}" stroke="#fff" stroke-width="1.5"/></svg><span style="background:${c}">${name}</span>`; board.append(d); return {d, name, x:50, y:110}; });
loop(section, (t, dt) => {
  const p = still ? 1 : Math.min(1, progress(section)*1.1 + .03), at = p*PARTS.length;
  els.forEach((d,i) => { const k = Math.min(1, Math.max(0, (at - i)*1.25)), e = 1 - Math.pow(1-k,3); d.style.opacity = Math.min(1,k*3); d.style.clipPath = `inset(0 ${(1-e)*100}% ${(1-e)*100}% 0 round 14px)`; d.classList.toggle("drawing", k > 0 && k < 1); });
  cursors.forEach((c,j) => {
    const i = Math.min(PARTS.length-1, Math.floor(at)), part = PARTS[i], mine = part[0] === c.name, e = 1 - Math.pow(1-Math.min(1,Math.max(0,(at-i)*1.25)),3);
    const tx = mine ? part[2] + part[4]*e : 14 + j*22 + Math.sin(t*(.9+j*.23)+j*2)*9;
    const ty = mine ? part[3] + part[5]*e : 45 + Math.cos(t*(1.1+j*.17)+j)*30;
    const k = Math.min(1, dt*(mine ? 12 : 3)); c.x += (tx - c.x)*k; c.y += (ty - c.y)*k;
    c.d.style.left = Math.min(90, Math.max(1, c.x))+"%"; c.d.style.top = Math.min(93, Math.max(1, c.y))+"%"; c.d.style.display = still || p > .99 ? "none" : "";
  });
});
}
