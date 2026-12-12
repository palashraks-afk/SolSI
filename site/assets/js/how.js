import { shell, progress, still } from "./shell.js";
import { THREE, stage, lights, mat, paint, rounded } from "./gl.js";
shell("how.html");

/* ---------- Effect 2: the page tilts into a 3D street ---------- */
const fly = document.getElementById("fly"), cap = document.getElementById("cap"), bar = document.getElementById("bar");
const CAPS = [
  ["Someone collapses.","One person calls 911 and stays. Another is free to fetch."],
  ["The nearest device is close.","The record has no opening hours. Today's habit: run to it anyway."],
  ["The door is locked.","The helper has spent the run and still has nothing."],
  ["Plan for doubt instead.","Weigh each walk against the chance of getting the device."],
  ["Two helpers, two doors.","One tries the near unknown. One goes to the listed 24/7 cabinet."]
];
let shown = -1;
const s = stage(document.getElementById("flystage"), {fov:52, shadows:true});
if (s){
  const {scene, camera} = s;
  scene.fog = new THREE.Fog(0xDCE3E0, 34, 95); scene.background = new THREE.Color(0xDCE3E0);
  const sun = lights(scene, {shadows:true}); sun.position.set(14, 26, 8);
  const c = sun.shadow.camera; c.left = c.bottom = -40; c.right = c.top = 40; c.far = 90;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(240, 300), mat(0xD3CCBB, .95)); ground.rotation.x = -Math.PI/2; ground.position.z = -80; ground.receiveShadow = true; scene.add(ground);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(9, 220), mat(0x2A3036, .9)); road.rotation.x = -Math.PI/2; road.position.set(0,.02,-80); road.receiveShadow = true; scene.add(road);
  for (let i = 0; i < 60; i++){ const d = new THREE.Mesh(new THREE.PlaneGeometry(.25, 1.6), new THREE.MeshBasicMaterial({color:0xFAF7F2})); d.rotation.x = -Math.PI/2; d.position.set(0,.04,22-i*3.4); scene.add(d); }
  // buildings with painted windows
  let seed = 4; const rnd = () => (seed = (seed*16807) % 2147483647) / 2147483647;
  const wins = ["#CFC5B0","#BFB6A2","#E3D9C4","#A9B3B1"].map(col => paint(128, 256, (g,w,h) => { g.fillStyle = col; g.fillRect(0,0,w,h); g.fillStyle = "#31404d"; for (let y = 18; y < h-30; y += 34) for (let x = 14; x < w-20; x += 28) g.fillRect(x,y,16,20); }));
  for (const side of [-1,1]) for (let z = 16; z > -110; z -= 7.4){
    const w = 4 + rnd()*3, h = 3 + rnd()*8, d = 5 + rnd()*1.6;
    const b = new THREE.Mesh(new THREE.BoxGeometry(w,h,d), new THREE.MeshStandardMaterial({map:wins[Math.floor(rnd()*4)], roughness:.85}));
    b.position.set(side*(8.6 + w/2 + rnd()*1.4), h/2, z); b.castShadow = b.receiveShadow = true; scene.add(b);
  }
  const door = (x, z, open, title) => {
    const g = new THREE.Group();
    const wall = new THREE.Mesh(rounded(2.6, 3.4, .5, .12), mat(0xFAF7F2)); wall.position.y = 1.8;
    const leaf = new THREE.Mesh(rounded(1.5, 2.4, .2, .06), mat(open ? 0x15803D : 0x7D838A, .5)); leaf.position.set(0,1.35,.38);
    const sign = new THREE.Sprite(new THREE.SpriteMaterial({map:paint(512,128,(g,w,h)=>{ g.fillStyle = open ? "#15803D" : "#DC2626"; g.roundRect(0,0,w,h,26); g.fill(); g.fillStyle="#fff"; g.font="700 52px 'IBM Plex Mono', monospace"; g.textAlign="center"; g.fillText(title,w/2,82); })}));
    sign.scale.set(3.8,.95,1); sign.position.set(0,4.4,.2);
    wall.castShadow = true; g.add(wall, leaf, sign); g.position.set(x,0,z); g.rotation.y = x < 0 ? .75 : -.75; scene.add(g); return {g, sign};
  };
  const near = door(-6.2, -14, false, "LOCKED"), far = door(6.2, -40, true, "24/7");
  const person = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.1,.12,12,48), mat(0xDC2626)); ring.rotation.x = Math.PI/2; ring.position.y = .15;
  const beacon = new THREE.Mesh(new THREE.ConeGeometry(.55,1.4,24), mat(0xDC2626)); beacon.rotation.x = Math.PI; beacon.position.y = 2.4; person.add(ring, beacon); person.position.set(0,0,2); scene.add(person);
  const path = (pts, color) => { const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))); const geo = new THREE.TubeGeometry(curve, 120, .16, 8); const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({color})); scene.add(m); return {geo, total:geo.index.count}; };
  const r1 = path([[0,.3,2],[-1,.3,-5],[-3,.3,-11],[-5.4,.3,-13.4]], 0xDC2626), r2 = path([[0,.3,2],[2,.3,-10],[1.5,.3,-28],[5.4,.3,-39]], 0x2456C9);
  // floating note cards, as in the reference page that lifts into the world
  const notes = ["hours: not listed","indoor: yes","access: unknown","last checked: ?","hours: 24/7","two helpers"].map((text,i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(3.4,1.05), new THREE.MeshBasicMaterial({transparent:true, map:paint(512,160,(g,w,h)=>{ g.fillStyle="#FAF7F2"; g.roundRect(4,4,w-8,h-8,24); g.fill(); g.strokeStyle="#0F172A"; g.lineWidth=5; g.stroke(); g.fillStyle="#0F172A"; g.font="600 40px 'IBM Plex Mono', monospace"; g.fillText(text,34,96); })}));
    m.position.set((i%2 ? 1:-1)*(3.4+i*.15), 4.6 + (i%3)*1.1, -6 - i*6.4); scene.add(m); return m;
  });
  s.run(t => {
    const p = still ? .85 : progress(fly), ease = p*p*(3-2*p);
    bar.style.transform = `scaleX(${p})`;
    // Starts as a flat top-down "page", then tips into the street.
    const tip = Math.min(1, p/.2), z = 20 - ease*30;
    camera.position.set(Math.sin(p*6)*1.2, 34*(1-tip) + (6.4 - p*1.6)*tip, z + 4*(1-tip));
    camera.lookAt(p > .55 && p < .75 ? -2 : p >= .75 ? 2 : 0, 1.2, z - 4 - 15*tip);
    notes.forEach((n,i) => { n.position.y += Math.sin(t*1.3+i)*.004; n.lookAt(camera.position); });
    beacon.position.y = 2.4 + Math.sin(t*3)*.22; ring.scale.setScalar(1 + (t%1.2)*.25);
    r1.geo.setDrawRange(0, Math.floor(r1.total*Math.min(1,Math.max(0,(p-.18)/.22)))/3*3);
    r2.geo.setDrawRange(0, Math.floor(r2.total*Math.min(1,Math.max(0,(p-.66)/.24)))/3*3);
    near.sign.visible = p > .36; far.sign.visible = p > .6;
    const i = Math.min(CAPS.length-1, Math.floor(p*CAPS.length));
    if (i !== shown){ shown = i; cap.innerHTML = `<p class="eyebrow">Step ${i+1} of ${CAPS.length}</p><h3 style="margin:10px 0 6px">${CAPS[i][0]}</h3><p>${CAPS[i][1]}</p>`; }
  });
} else {
  fly.classList.add("no-3d");
  cap.innerHTML = `<ol>${CAPS.map(([heading, text]) => `<li><strong>${heading}</strong><p>${text}</p></li>`).join("")}</ol>`;
}

/* ---------- Effect 5: genie scroll. Cards pinch while moving and snap back at rest ---------- */
const host = document.getElementById("genie");
const g = stage(host, {fov:30, z:16});
if (!g) host.hidden = true;
if (g){
  const {scene, camera} = g;
  const STEPS = [["01","Read the record","#FAF7F2","#0F172A"],["02","Estimate the doubt","#DC2626","#ffffff"],["03","Plan the order","#FAF7F2","#0F172A"],["04","Split the helpers","#15803D","#ffffff"]];
  const uniforms = {pinch:{value:0}, reach:{value:4.2}};
  const GAP = 3.7, cards = STEPS.map(([n,title,bg,fg], i) => {
    const tex = paint(1024, 512, (c,w,h) => { c.fillStyle = bg; c.roundRect(0,0,w,h,46); c.fill(); c.fillStyle = fg; c.globalAlpha=.65; c.font = "600 44px 'IBM Plex Mono', monospace"; c.fillText(n, 62, 108); c.globalAlpha=1; c.font = "800 92px 'Bricolage Grotesque', sans-serif"; c.fillText(title, 58, 400); c.lineWidth=10; c.strokeStyle=fg; c.globalAlpha=.25; for (let k=0;k<4;k++){ c.beginPath(); c.arc(w-170, 175, 34+k*30, 0, 7); c.stroke(); } });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 3.4, 48, 64), new THREE.ShaderMaterial({transparent:true, uniforms:{map:{value:tex}, ...uniforms},
      vertexShader:`uniform float pinch; uniform float reach; varying vec2 vUv; void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.); float k=exp(-pow(w.y/(reach*.55),2.)); w.x*=1.-pinch*k*.92; w.z-=pinch*k*1.2; gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader:`uniform sampler2D map; varying vec2 vUv; void main(){ vec4 c=texture2D(map,vUv); if(c.a<.1) discard; gl_FragColor=c; }`}));
    m.position.y = -i*GAP; scene.add(m); return m;
  });
  document.fonts?.ready.then(() => cards.forEach(c => c.material.uniforms.map.value.needsUpdate = true));
  let off = 0, target = 0, last = scrollY, vel = 0, drag = null;
  addEventListener("scroll", () => { const r = host.getBoundingClientRect(); if (r.bottom > 0 && r.top < innerHeight) target += (scrollY - last)*.016; last = scrollY; }, {passive:true});
  host.addEventListener("pointerdown", e => { drag = e.clientY; host.setPointerCapture(e.pointerId); });
  host.addEventListener("pointermove", e => { if (drag !== null){ target += (drag - e.clientY)*.025; drag = e.clientY; } });
  host.addEventListener("pointerup", () => drag = null);
  g.onSize = (w,h) => { camera.position.z = w/h < .9 ? 24 : 16; uniforms.reach.value = Math.tan(camera.fov*Math.PI/360)*camera.position.z; };
  const total = GAP*cards.length;
  g.run((t, dt) => {
    if (!still && drag === null) target += dt*.45;
    const before = off; off += (target - off)*Math.min(1, dt*6);
    vel += (Math.min(1, Math.abs(off - before)/Math.max(dt,.001)/9) - vel)*Math.min(1, dt*7);
    uniforms.pinch.value = still ? 0 : Math.max(0, vel - .04);
    cards.forEach((c,i) => { let y = ((-i*GAP + off) % total + total) % total; if (y > total/2) y -= total; c.position.y = y; });
  });
}
