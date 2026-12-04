import { shell, still, progress, loop, load } from "./shell.js";
import { THREE, stage } from "./gl.js";
shell("about.html");

/* ---------- Effect 4: tens of thousands of particles forming the device, scattering at the cursor ---------- */
const el = document.getElementById("dust"), s = stage(el, {fov:38, z:12});
if (s){
  const {scene, camera, pointer} = s;
  const N = innerWidth < 700 ? 22000 : 60000;
  const home = new Float32Array(N*3), pos = new Float32Array(N*3), vel = new Float32Array(N*3), col = new Float32Array(N*3);
  const heart = (x,y) => { const X = x/1.05, Y = (y+.15)/1.05 ; const a = X*X + Y*Y - 1; return a*a*a - X*X*Y*Y*Y <= 0; };
  const bolt = (x,y) => { const pts = [[.22,.72],[-.34,-.02],[0,-.02],[-.2,-.66],[.36,.14],[.02,.14]]; let inside = false; for (let i=0,j=pts.length-1;i<pts.length;j=i++){ const [xi,yi]=pts[i],[xj,yj]=pts[j]; if ((yi>y)!==(yj>y) && x < (xj-xi)*(y-yi)/(yj-yi)+xi) inside=!inside; } return inside; };
  const white = new THREE.Color("#F6F2E9"), red = new THREE.Color("#E4432D"), grey = new THREE.Color("#8C95A0");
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
  scene.background = new THREE.Color("#15181B");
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

/* ---------- Effect 10: a swarm of cursors assembles the pipeline as you scroll ---------- */
const board = document.getElementById("board"), section = document.getElementById("build");
const model = await load("model").catch(() => null);
const count = model ? model.labeled.toLocaleString("en-US") : "Public";
const NODES = [
  ["Data", "#2456C9", 18, 24, "Map records", `${count} devices with stated hours, from OpenStreetMap.`],
  ["Model", "#E4432D", 50, 24, "Access estimate", "Guesses 24/7 or limited from tags and words. Hours are stripped from the text."],
  ["Route", "#0F7A55", 82, 24, "Search order", "Up to three stops per helper, scored by expected time."],
  ["Check", "#8A4FBF", 18, 70, "Unseen places", "Whole map cells are held out."],
  ["Data", "#2456C9", 50, 70, "Field check", "Next: your team verifies real devices with permission."],
  ["Check", "#8A4FBF", 82, 70, "Honest report", "Wins, misses and assumptions are shown together."]
];
const nodes = NODES.map(([, , x, y, title, body]) => { const d = document.createElement("div"); d.className = "node"; d.style.left = x+"%"; d.style.top = y+"%"; d.innerHTML = `<h3>${title}</h3><p>${body}</p>`; board.append(d); return d; });
const wires = document.createElementNS("http://www.w3.org/2000/svg","svg");
wires.setAttribute("viewBox","0 0 100 100"); wires.setAttribute("preserveAspectRatio","none"); wires.style.cssText = "position:absolute;inset:0;width:100%;height:100%";
wires.innerHTML = `<path d="M18 24H82V70H18" fill="none" stroke="#15181B" stroke-width="2" vector-effect="non-scaling-stroke" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1"/>`;
board.prepend(wires);
const JOBS = [["Data","#2456C9"],["Model","#E4432D"],["Route","#0F7A55"],["Check","#8A4FBF"]];
const cursors = JOBS.map(([name,c]) => { const d = document.createElement("div"); d.className = "cursor"; d.innerHTML = `<svg viewBox="0 0 22 22"><path d="M2 2l7 18 3-7 7-3z" fill="${c}" stroke="#fff" stroke-width="1.5"/></svg><span style="background:${c}">${name}</span>`; board.append(d); return {d, name, x:50, y:110}; });
loop(section, (t, dt) => {
  const p = still ? 1 : Math.min(1, progress(section)*1.08 + .04), at = p*NODES.length;
  nodes.forEach((d,i) => { const k = Math.min(1, Math.max(0, (at - i - .35)*2.2)); d.style.opacity = k; d.style.transform = `translateY(${(1-k)*26}px) scale(${.9 + .1*k})`; });
  wires.firstChild.setAttribute("stroke-dashoffset", String(1 - p));
  cursors.forEach((c,j) => {
    const i = Math.min(NODES.length-1, Math.floor(at)), mine = NODES[i][0] === c.name;
    const tx = mine ? NODES[i][2] + 7 : 12 + j*24 + Math.sin(t*(.7+j*.2)+j*2)*7;
    const ty = mine ? NODES[i][3] + 6 : 47 + Math.cos(t*(.9+j*.15)+j)*12 + (j%2 ? 40 : -4);
    c.x += (tx - c.x)*Math.min(1, dt*5); c.y += (ty - c.y)*Math.min(1, dt*5);
    c.d.style.left = Math.min(88, Math.max(2, c.x))+"%"; c.d.style.top = Math.min(92, Math.max(2, c.y))+"%"; c.d.style.display = still ? "none" : "";
  });
});
