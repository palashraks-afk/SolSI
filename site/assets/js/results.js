import { shell, load, progress, still } from "./shell.js";
import { THREE, stage, paint } from "./gl.js";
shell("results.html");

const $ = id => document.getElementById(id), pct = v => (v*100).toFixed(1) + "%", n = v => v.toLocaleString("en-US");
const mmss = s => `${Math.floor(s/60)}:${String(s%60).padStart(2,"0")}`;
const model = await load("model").catch(() => null), route = await load("route").catch(() => null);

/* ---------- Effect 7: a tunnel of record tiles that stretches with speed ---------- */
const tunnel = $("tunnel"), s = stage($("tstage"), {fov:78, z:0});
if (s){
  const {scene, camera} = s;
  scene.fog = new THREE.Fog(0x0E141C, 24, 105); scene.background = new THREE.Color(0x0E141C);
  const faces = [["24/7","#0F7A55","#fff"],["LIMITED","#59616B","#fff"],["NO HOURS","#E8A317","#15181B"],["AED","#E4432D","#fff"],["indoor","#F6F2E9","#15181B"],["Mo-Fr 08-17","#2456C9","#fff"]]
    .map(([t,bg,fg]) => paint(384, 256, (c,w,h) => { c.fillStyle = bg; c.fillRect(0,0,w,h); c.fillStyle = fg; c.font = "600 46px 'IBM Plex Mono', monospace"; c.fillText(t, 26, h-34); c.globalAlpha = .35; for (let i=0;i<4;i++) c.fillRect(26, 28+i*30, 90 + (i*73)%230, 12); }));
  const PER = 18, RINGS = 34, LEN = RINGS*3.6, tiles = [];
  const geo = new THREE.PlaneGeometry(1.75, 3.1);
  const mats = faces.map(map => new THREE.MeshBasicMaterial({map, side:THREE.DoubleSide}));
  for (let r = 0; r < RINGS; r++) for (let i = 0; i < PER; i++){
    const a = i/PER*Math.PI*2 + r*.11, m = new THREE.Mesh(geo, mats[(i*5 + r*3 + (i*r)%4)%mats.length]);
    // lie each tile along the wall, long side pointing down the tunnel
    const out = new THREE.Vector3(Math.cos(a), Math.sin(a), 0), along = new THREE.Vector3(0,0,1), side = new THREE.Vector3().crossVectors(along, out);
    m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(side, along, out.clone().negate()));
    m.position.copy(out.multiplyScalar(5.6)); m.userData.z = r*3.6; tiles.push(m); scene.add(m);
  }
  document.fonts?.ready.then(() => faces.forEach(t => t.needsUpdate = true));
  let travel = 0, last = 0, speed = 0, shown = -1;
  const words = () => [["Every tile is a record.","Scroll to fly through them."],
    [model ? n(model.records) : "–", "records read from OpenStreetMap"],
    [model ? n(model.labeled) : "–", "had opening hours we could learn from"],
    [model ? Math.round(100*model.limited/model.labeled) + "%" : "–", "of those were not listed as open around the clock"],
    ["Does the SI help?", "The honest answer is below."]];
  s.run((t, dt) => {
    const p = progress(tunnel), want = p*190 + (still ? 0 : t*2.2);
    travel += (want - travel)*Math.min(1, dt*5);
    speed += (Math.min(60, Math.abs(travel - last)/Math.max(dt,.001)) - speed)*Math.min(1, dt*6); last = travel;
    const stretch = 1 + Math.min(.85, Math.max(0, speed - 3)*.035);
    camera.fov = 78 + Math.min(20, speed*.45); camera.updateProjectionMatrix(); camera.rotation.z = travel*.006;
    for (const m of tiles){ const z = ((m.userData.z + travel) % LEN + LEN) % LEN; m.position.z = -LEN + z + 6; m.scale.y = stretch; }
    const w = words(), i = Math.min(w.length-1, Math.floor(p*w.length));
    if (i !== shown){ shown = i; $("thead").textContent = w[i][0]; $("tsub").textContent = w[i][1]; }
  });
}

/* ---------- tables and charts, all from the data files ---------- */
if (model){
  const rows = model.results, final = rows.at(-1), rule = rows[1], base = rows[0];
  $("m-sum").textContent = `${n(model.labeled)} devices with stated hours (${n(model.open247)} listed 24/7, ${n(model.limited)} limited), spread over ${model.cells} map cells of about 100 km. Whole cells are held out in turn.`;
  $("chart").innerHTML = rows.map((r,i) => `<div class="line${i === rows.length-1 ? " ours" : ""}"><span>${r.name}</span><div class="track"><div class="fill" style="--v:${r.balanced_accuracy}"></div></div><span class="num">${pct(r.balanced_accuracy)}</span></div>`).join("");
  new IntersectionObserver(([e], o) => { if (e.isIntersecting){ $("chart").classList.add("on"); o.disconnect(); } }, {threshold:.3}).observe($("chart"));
  $("m-table").innerHTML = `<tr><th>Method</th><th>Balanced accuracy</th><th>AUC (higher is better)</th><th>Brier (lower is better)</th></tr>` + rows.map((r,i) => `<tr class="${i === rows.length-1 ? "ours" : ""}"><td>${r.name}</td><td class="num">${pct(r.balanced_accuracy)}</td><td class="num">${r.auc.toFixed(3)}</td><td class="num">${r.brier.toFixed(3)}</td></tr>`).join("");
  const gain = (final.balanced_accuracy - rule.balanced_accuracy)*100;
  const best = rows.slice(2).reduce((a,b) => b.balanced_accuracy > a.balanced_accuracy ? b : a);
  $("m-verdict").textContent = gain >= 2
    ? `The final model scores ${pct(final.balanced_accuracy)} against ${pct(rule.balanced_accuracy)} for the simple indoor rule, ${gain.toFixed(1)} points ahead. It is still wrong often.`
    : gain > -2
    ? `No real difference: the model scores ${pct(final.balanced_accuracy)} and the simple indoor rule ${pct(rule.balanced_accuracy)}. We have not shown that the model adds anything.`
    : `The simple rule wins. "Indoor means limited" scores ${pct(rule.balanced_accuracy)}; our model scores ${pct(final.balanced_accuracy)}, ${Math.abs(gain).toFixed(1)} points behind.`;
  $("m-sum").textContent += ` The base-rate row can fall below 50% because held-out places differ from the places learned from (here ${pct(base.balanced_accuracy)}).`;
  $("c-table").innerHTML = `<tr><th>Model said (average)</th><th>Actually listed 24/7</th><th>Records</th></tr>` + model.calibration.map(c => `<tr><td class="num">${pct(c.predicted)}</td><td class="num">${pct(c.actual)}</td><td class="num">${n(c.n)}</td></tr>`).join("");
  $("g-table").innerHTML = `<tr><th>Region</th><th>Labelled records</th><th>Share listed 24/7</th></tr>` + model.regions.map(r => `<tr><td>${r.region}</td><td class="num">${n(r.n)}</td><td class="num">${pct(r.share247)}</td></tr>`).join("");
}
if (route){
  $("r-sum").textContent = `${n(route.trials)} invented emergencies in ${n(route.dense_places)} places with many labelled devices. The planner sees only the model's guesses. Arrival reveals the recorded truth.`;
  $("r-table").innerHTML = `<tr><th>Way of choosing</th><th>Average time to a device</th><th>Within 5 minutes</th><th>Nothing in 12 minutes</th></tr>` + route.rows.map(r => `<tr class="${r.policy.startsWith("Fastest") ? "ours" : ""}"><td>${r.policy}</td><td class="num">${mmss(r.mean_s)}</td><td class="num">${pct(r.within5)}</td><td class="num">${pct(r.failed)}</td></tr>`).join("");
  const say = (d, a, b) => `${a}: ${Math.abs(d.saved_s)} seconds ${d.saved_s >= 0 ? "faster" : "slower"} on average than ${b} (95% interval ${d.low} to ${d.high}).`;
  $("r-verdict").textContent = [say(route.differences[0], "One helper with Fastest Reach", "nearest first"), say(route.differences[1], "Compared with the simple indoor rule, our model is", "the rule"), say(route.differences[2], "Two split helpers", "both running to the nearest")].join(" ");
  $("r-assume").textContent = `Assumed: limited-hours devices are unavailable at night, running at ${route.assumptions.speed_mps} m/s along a path ${route.assumptions.detour} times the straight line, and a ${route.assumptions.cap_s/60}-minute cap. The interval covers simulation randomness only, not whether the assumptions are right.`;
} else $("r-sum").textContent = "The simulation file has not been generated yet.";
