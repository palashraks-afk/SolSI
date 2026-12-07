import { shell, load, progress, still } from "./shell.js";
shell("results.html");
const graphics = await import("./gl.js").catch(() => null);

const $ = id => document.getElementById(id), pct = v => (v*100).toFixed(1) + "%", n = v => v.toLocaleString("en-US");
const mmss = s => `${Math.floor(s/60)}:${String(s%60).padStart(2,"0")}`;
const model = await load("model").catch(() => null), route = await load("route").catch(() => null), explore = await load("explore").catch(() => null);

/* ---------- Effect 7: a tunnel of record tiles that stretches with speed ---------- */
const tunnel = $("tunnel"), s = graphics?.stage($("tstage"), {fov:78, z:0});
if (s){
  const { THREE, paint } = graphics;
  const {scene, camera} = s;
  scene.fog = new THREE.Fog(0xFAF7F2, 30, 100); scene.background = new THREE.Color(0xFAF7F2);
  // Each tile is a small map cut from real labelled records.
  const pts = model ? model.dots : [];
  const COLORS = [["#FFFFFF","#0F172A"],["#DC2626","#ffffff"],["#15803D","#ffffff"],["#2456C9","#ffffff"],["#E8A317","#0F172A"],["#222A33","#ffffff"]];
  const faces = Array.from({length:18}, (_,k) => { const [bg,fg] = COLORS[k%COLORS.length]; const seed = pts.length ? pts[(k*211)%pts.length] : [47.4,8.5];
    return paint(320, 440, (c,w,h) => { c.fillStyle = bg; c.fillRect(0,0,w,h); const near = pts.filter(p => Math.abs(p[0]-seed[0]) < .6 && Math.abs(p[1]-seed[1]) < .8).slice(0,260);
      for (const p of near){ const x = w/2 + (p[1]-seed[1])/.8*w*.48, y = h*.45 - (p[0]-seed[0])/.6*h*.4; c.beginPath(); c.arc(x,y,p[2]?8:6,0,7); if (p[2]){ c.fillStyle = fg; c.fill(); } else { c.strokeStyle = fg; c.lineWidth = 3; c.stroke(); } }
      c.fillStyle = fg; c.font = "600 30px 'IBM Plex Mono', monospace"; c.fillText(`${seed[0].toFixed(1)}, ${seed[1].toFixed(1)}`, 22, h-24); }); });
  const PER = 14, GAP = 2.9, RINGS = 38, LEN = RINGS*GAP, tiles = [];
  const geo = new THREE.PlaneGeometry(2.42, 2.72);
  const mats = faces.map(map => new THREE.MeshBasicMaterial({map, side:THREE.DoubleSide}));
  for (let r = 0; r < RINGS; r++) for (let i = 0; i < PER; i++){
    const a = i/PER*Math.PI*2 + (r%2)*.22, m = new THREE.Mesh(geo, mats[(i*7 + r*5 + (i*r)%3)%mats.length]);
    const out = new THREE.Vector3(Math.cos(a), Math.sin(a), 0), along = new THREE.Vector3(0,0,1), side = new THREE.Vector3().crossVectors(along, out);
    m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(side, along, out.clone().negate()));
    m.position.copy(out.multiplyScalar(5.8)); m.userData.z = r*GAP; tiles.push(m); scene.add(m);
  }
  document.fonts?.ready.then(() => faces.forEach(t => t.needsUpdate = true));
  let travel = 0, last = 0, speed = 0, shown = -1;
  const words = () => [["Every tile is real data.","Scroll to fly through it."],
    [model ? n(model.records) : "–", "mapped records read from OpenStreetMap"],
    [model ? n(model.labelled) : "–", "had opening hours we could learn from"],
    [model ? n(model.confirmation) : "–", "sat outside our five development cities and were saved for the test"],
    ["Did the model help?", "Three predictions, written down first."]];
  s.run((t, dt) => {
    const p = progress(tunnel), want = p*190 + (still ? 0 : t*2.2);
    travel += (want - travel)*Math.min(1, dt*5);
    speed += (Math.min(60, Math.abs(travel - last)/Math.max(dt,.001)) - speed)*Math.min(1, dt*6); last = travel;
    const stretch = 1 + Math.min(1.5, Math.max(0, speed - 3)*.07);
    camera.fov = 74 + Math.min(24, speed*.6); camera.updateProjectionMatrix(); camera.rotation.z = travel*.006;
    for (const m of tiles){ const z = ((m.userData.z + travel) % LEN + LEN) % LEN; m.position.z = -LEN + z + 6; m.scale.y = stretch; }
    const w = words(), i = Math.min(w.length-1, Math.floor(p*w.length));
    if (i !== shown){ shown = i; $("thead").textContent = w[i][0]; $("tsub").textContent = w[i][1]; }
  });
}

/* ---------- tests, charts and tables, all read from the data files ---------- */
const badge = ok => `<span class="badge ${ok ? "pass" : "fail"}">${ok ? "Passed" : "Not passed"}</span>`;
const signed = v => (v >= 0 ? "+" : "") + v;
if (model && route){
  const [rule, ours] = model.rows, h1 = model.h1, h2 = model.h2, h3 = route.h3;
  $("tests").innerHTML = [
    [h1.passed, "H1: better than the simple rule overall", `${pct(ours.balanced_accuracy)} against ${pct(rule.balanced_accuracy)} balanced accuracy`, `Difference ${signed((h1.difference*100).toFixed(1))} points, 95% interval ${(h1.interval[0]*100).toFixed(1)} to ${(h1.interval[1]*100).toFixed(1)}`],
    [h2.passed, "H2: better where the rule is blind", `${n(h2.n)} records with no indoor tag`, `Brier score ${h2.brier_model} against ${h2.brier_rule} (lower is better), difference ${h2.difference}, interval ${h2.interval[0]} to ${h2.interval[1]}${explore ? `. <b>Caution:</b> giving every device the same ${pct(explore.noskill.guess)} chance would score ${explore.noskill.brier_blind}, so both are worse than that here` : ""}`],
    [h3.passed, "H3: gets a device sooner than the rule", `${signed(h3.saved_s)} seconds on average in simulation`, `95% interval ${h3.low} to ${h3.high} seconds, ${n(route.trials)} invented emergencies in ${route.places} places`]
  ].map(([ok, title, big, small]) => `<article class="test ${ok ? "pass" : "fail"}">${badge(ok)}<h3>${title}</h3><p class="figure">${big}</p><p class="small">${small}</p></article>`).join("");
  const passed = [h1,h2,h3].filter(h => h.passed).length;
  $("m-verdict").textContent = passed === 3 ? "All three predictions held on places the model had never seen."
    : passed ? `${passed} of 3 predictions held. The ones that did not are shown as they came out.` : "None of the three predictions held. The model has not earned its place yet.";
  $("m-sum").textContent = `${n(model.labelled)} devices state their hours (${n(model.open247)} say 24/7, ${n(model.limited)} do not). The model learned from ${n(model.development)} of them in five cities, then was scored once on the other ${n(model.confirmation)}.`;
  const bars = [[rule.name, rule.balanced_accuracy, false], [ours.name, ours.balanced_accuracy, true],
    ["Exploratory: " + model.exploratory[0].name.toLowerCase() + ", all places", model.exploratory[0].balanced_accuracy, false], ["Exploratory: model trained on other map squares, neighbours included", model.exploratory[1].balanced_accuracy, true]];
  $("chart").innerHTML = bars.map(([name, v, mine]) => `<div class="line${mine ? " ours" : ""}"><span>${name}</span><div class="track"><div class="fill" style="--v:${v}"></div></div><span class="num">${pct(v)}</span></div>`).join("");
  new IntersectionObserver(([e], o) => { if (e.isIntersecting){ $("chart").classList.add("on"); o.disconnect(); } }, {threshold:.3}).observe($("chart"));
  $("m-table").innerHTML = `<tr><th>On the saved places</th><th>Balanced accuracy</th><th>AUC (higher is better)</th><th>Brier (lower is better)</th></tr>` + model.rows.map((r,i) => `<tr class="${i ? "ours" : ""}"><td>${r.name}</td><td class="num">${pct(r.balanced_accuracy)}</td><td class="num">${r.auc.toFixed(3)}</td><td class="num">${r.brier.toFixed(3)}</td></tr>`).join("");
  $("r-table").innerHTML = `<tr><th>Way of choosing</th><th>Average time to a device</th><th>Within 5 minutes</th><th>Nothing in 12 minutes</th></tr>` + route.rows.map(r => `<tr class="${r.policy.includes("our model") ? "ours" : ""}"><td>${r.policy}</td><td class="num">${mmss(r.mean_s)}</td><td class="num">${pct(r.within5)}</td><td class="num">${pct(r.failed)}</td></tr>`).join("");
  const [first, split] = route.differences;
  $("r-verdict").textContent = `Against walking to the nearest, the planner with our model is ${first.saved_s} seconds sooner on average (interval ${first.low} to ${first.high}). Two split helpers are ${split.saved_s} seconds sooner than two who both run to the nearest (${split.low} to ${split.high}).`;
  $("r-assume").textContent = `Assumed: limited-hours devices are unavailable at night, running at ${route.assumptions.speed_mps} m/s along a path ${route.assumptions.detour} times the straight line, and a ${route.assumptions.cap_s/60}-minute cap. Intervals reflect which places were sampled, not whether these assumptions are right.`;
  $("c-table").innerHTML = `<tr><th>Model said (average)</th><th>Actually listed 24/7</th><th>Records</th></tr>` + model.calibration.map(c => `<tr><td class="num">${pct(c.predicted)}</td><td class="num">${pct(c.actual)}</td><td class="num">${n(c.n)}</td></tr>`).join("");
  $("g-table").innerHTML = `<tr><th>Saved region</th><th>Records</th><th>Listed 24/7</th><th>Rule</th><th>Our model</th></tr>` + model.regions.map(r => `<tr><td>${r.region}</td><td class="num">${n(r.n)}</td><td class="num">${pct(r.share247)}</td><td class="num">${r.rule === null ? "–" : pct(r.rule)}</td><td class="num">${r.model === null ? "–" : pct(r.model)}</td></tr>`).join("");
  if (explore){
    const w = explore.weighted;
    $("x-sum").textContent = `Trained on every region but one and tested on the one left out, the model averaged ${pct(w.model)} balanced accuracy against ${pct(w.rule)} for the rule, and ranked devices much better (AUC ${w.model_auc} against ${w.rule_auc}). On balanced accuracy it was ahead in only ${explore.wins} of ${explore.regions} regions.`;
    $("x-table").innerHTML = `<tr><th>Region left out</th><th>Records</th><th>Rule, accuracy</th><th>Model, accuracy</th><th>Rule, AUC</th><th>Model, AUC</th></tr>` + explore.leave_region_out.map(r => `<tr><td>${r.region}</td><td class="num">${n(r.n)}</td><td class="num">${pct(r.rule)}</td><td class="num">${pct(r.model)}</td><td class="num">${r.rule_auc.toFixed(2)}</td><td class="num">${r.model_auc.toFixed(2)}</td></tr>`).join("");
  } else $("x-block").hidden = true;
} else $("tests").innerHTML = "<p>The test files have not been generated yet.</p>";

const check = await load("check").catch(() => null);
if (check){
  const by = name => check.comparisons.find(c => c.against === name);
  const r = by("Random"), b = by("Busiest spot first");
  $("k-sum").textContent = `A team can only visit a few devices. Choosing them by how much the answer would change the search order saved ${r.saved_s} seconds against choosing at random (95% interval ${r.low} to ${r.high}) and ${b.saved_s} seconds against checking the busiest spots (${b.low} to ${b.high}), across ${check.cells} map areas. ${check.passed ? "It passed the rule we set." : "It did not pass the rule we set."}`;
  $("k-table").innerHTML = `<tr><th>How the one-in-ten were chosen</th><th>Average time to get a device back</th></tr>` + check.rows.map(x => `<tr><td>${x.way}</td><td class="num">${x.mean_s.toFixed(1)} s</td></tr>`).join("");
} else $("k-block").hidden = true;


async function renderDcCoverage() {
  const table = document.getElementById("dc-coverage-table");
  if (!table) return;
  try {
    const coverage = await load("coverage-dc");
    const { dc_registry: registry, dc_osm: osm } = coverage.snapshots;
    const fmt = new Intl.NumberFormat(undefined, { style: "percent", maximumFractionDigits: 1 });
    table.innerHTML = `<thead><tr><th scope="col">Straight-line radius</th><th scope="col">DC GIS registry</th><th scope="col">OpenStreetMap extract</th></tr></thead>
      <tbody>${registry.thresholds.map((row, i) => `<tr><th scope="row">${row.radius_m} m</th>
        <td>${fmt.format(row.share)}</td><td>${fmt.format(osm.thresholds[i].share)}</td></tr>`).join("")}</tbody>`;
  } catch {
    document.getElementById("dc-coverage-status").textContent = "The proximity analysis could not be loaded.";
  }
}

renderDcCoverage();

/* The second study: model comparison, the one run on fresh records, and weak spots. */
const cmp = await load("compare").catch(() => null), after = await load("after").catch(() => null);
if (cmp){
  const rows = [...cmp.choosing].sort((a,b) => a.brier - b.brier), worst = Math.max(...rows.map(r => r.brier));
  $("cmp-sum").textContent = `${n(cmp.choosing.length)} ways of estimating were compared on ${n(cmp.seen)} records. "${cmp.chosen}" was chosen: lowest error, with near-ties going to the simpler model.`;
  $("cmp-chart").innerHTML = rows.map(r => `<div class="line${r.model === cmp.chosen ? " ours" : ""}"><span>${r.model}</span><div class="track"><div class="fill" style="--v:${r.brier/worst}"></div></div><span class="num">${r.brier.toFixed(3)}</span></div>`).join("");
  new IntersectionObserver(([e], o) => { if (e.isIntersecting){ $("cmp-chart").classList.add("on"); o.disconnect(); } }, {threshold:.2}).observe($("cmp-chart"));
  const flat = cmp.comparisons[0], rule = cmp.comparisons[1];
  $("cmp-fresh").textContent = `Only ${n(cmp.fresh)} fresh records with hours existed (${cmp.fresh_us} in the United States), because nearly all had been downloaded before. On them the chosen model beat a flat guess by ${flat.brier_gain} Brier (interval ${flat.low} to ${flat.high}) and the indoor rule by ${rule.brier_gain} (${rule.low} to ${rule.high}). ${cmp.passed ? "It passed the rule we set." : "It did not pass the rule we set."} It was not the lowest on these; we did not switch.`;
  $("cmp-table").innerHTML = `<tr><th>On ${n(cmp.fresh)} fresh records</th><th>Brier (lower is better)</th><th>Balanced accuracy</th><th>AUC</th></tr>` + cmp.confirm.map(r => `<tr class="${r.model === cmp.chosen ? "ours" : ""}"><td>${r.model}</td><td class="num">${r.brier.toFixed(3)}</td><td class="num">${pct(r.balanced_accuracy)}</td><td class="num">${r.auc.toFixed(3)}</td></tr>`).join("");
} else $("c-block").hidden = true;
if (after){
  const [near, split] = after.route.differences, h = after.route.h3;
  $("a-sum").textContent = `By region it does much worse in Asia and on the ${n(after.regions.find(r => r.region.startsWith("United"))?.n || 0)} United States and Canada records than in Europe. In the same kind of route simulation, planning with it was ${h.saved_s} seconds sooner than with the rule (${h.low} to ${h.high}), ${near.saved_s} sooner than walking to the nearest, and two split helpers were ${split.saved_s} sooner.`;
  $("a-table").innerHTML = `<tr><th>Region</th><th>Records</th><th>Rule, accuracy</th><th>Model, accuracy</th><th>Rule, Brier</th><th>Model, Brier</th></tr>` + after.regions.map(r => `<tr><td>${r.region}</td><td class="num">${n(r.n)}</td><td class="num">${pct(r.rule.balanced_accuracy)}</td><td class="num">${pct(r.model.balanced_accuracy)}</td><td class="num">${r.rule.brier.toFixed(3)}</td><td class="num">${r.model.brier.toFixed(3)}</td></tr>`).join("");
} else $("a-block").hidden = true;
