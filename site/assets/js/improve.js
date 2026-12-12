import { shell, load } from "./shell.js";
import { read, esc } from "./store.js";
import { chance, merge } from "./chance.js";
import { layers, spots, peopleAt } from "./value.js";
import { makeMap, tiltButton, pin, rankPins, hoverLabel, data, FC, point, ll, ms } from "./map.js";
import { CITIES, defibrillators } from "./world.js";
// Neighbourhood simulation: every mapped defibrillator near each city (world.js, reel-design branch).
// U.S. state record coverage: ChatGPT's state snapshots (region-index), counted, not simulated.
shell("improve.html");
document.querySelector("footer").style.display = "none";

const $ = id => document.getElementById(id), out = $("out"), select = $("area");
const CENTRE = Object.fromEntries(CITIES.map(([k,, lat, lon]) => [k, [lat, lon]]));
const stateAreas = new Map();
const LABELS = { sim: ["1. Where is it slow?", "2. What to check", "3. What to open"], state: ["Record coverage", "Missing hours", "Reported schedules"] };
let request = 0;
const GREEN = "#16A34A", AMBER = "#F59E0B", RED = "#DC2626", INK = "#0F172A", GREY = "#64748B";
let layer = "now", people3d = false, state = null, pins = [], unrank = () => {};
const mins = s => `${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,"0")}`;
const where = d => d.where ? esc(d.where) : "No description on the map";
const n = v => Math.round(v).toLocaleString("en-US");

/* ---------- map ---------- */
const { map, ready } = makeMap($("map"), { center: CENTRE.zrh, zoom: 14, pitch: 0 });
ready.then(m => {
  if (!m) return;
  tiltButton(m, false);
  data(m, "heat", FC([])); data(m, "bars", FC([])); data(m, "devs", FC([]));
  const first = m.getLayer("buildings-3d") ? "buildings-3d" : undefined;
  const colour = ["step", ["get","t"], GREEN, 240, AMBER, 480, RED];
  m.addLayer({ id:"heat", type:"fill", source:"heat", paint:{ "fill-color":"#000", "fill-opacity":0 } }, first);
  m.addLayer({ id:"heat-3d", type:"fill-extrusion", source:"bars", layout:{ visibility:"none" }, paint:{ "fill-extrusion-color":colour, "fill-extrusion-height":["get","h"], "fill-extrusion-opacity":.9, "fill-extrusion-vertical-gradient":true } });
  m.addLayer({ id:"devs", type:"circle", source:"devs", paint:{
    "circle-color":["get","c"], "circle-stroke-color":["get","s"],
    "circle-radius":["interpolate",["exponential",1.6],["zoom"],11,1.6,13,2.8,15,4.6,17,7.5,19,11],
    "circle-stroke-width":["interpolate",["linear"],["zoom"],11,.4,15,1.4,18,2.2] } });
  hoverLabel(m, "devs", p => `<b>${esc(p.label)}</b><br>${esc(p.where)}`);
  hoverLabel(m, "heat", p => `<b>${p.t >= 719 ? "12+ min" : mins(p.t)}</b> to get one back${p.p ? `<br>about ${n(p.p)} people live here` : ""}`);
  draw();
});

/** Time to colour on one smooth scale: green under 4 min, amber around 6, red from 8. */
function ramp(t){
  const stops = [[0,[22,163,74]],[240,[22,163,74]],[360,[245,158,11]],[480,[220,38,38]],[720,[185,28,28]]];
  for (let k = 1; k < stops.length; k++) if (t <= stops[k][0]){ const [t0,a] = stops[k-1], [t1,b] = stops[k], f = (t - t0)/(t1 - t0 || 1); return a.map((v,j) => Math.round(v + (b[j]-v)*f)); }
  return stops.at(-1)[1];
}
/** The grid drawn as a small image and stretched with smoothing, so coverage reads as a surface, not tiles. */
function surface(grid, times){
  const cols = grid.points.filter(p => p[0] === grid.points[0][0]).length, rows = grid.points.length / cols;
  const c = document.createElement("canvas"); c.width = cols + 2; c.height = rows + 2;
  const g = c.getContext("2d"), img = g.createImageData(c.width, c.height);
  times.forEach((t, i) => { const r = rows - 1 - Math.floor(i / cols), k = i % cols, o = ((r + 1)*c.width + k + 1)*4, [R,G,B] = ramp(t); img.data.set([R,G,B,255], o); });
  g.putImageData(img, 0, 0);
  const [s, w] = grid.points[0], [n, e] = grid.points.at(-1), x0 = w - grid.dx*1.5, x1 = e + grid.dx*1.5, y0 = s - grid.dy*1.5, y1 = n + grid.dy*1.5;
  return { url: c.toDataURL(), coordinates: [[x0,y1],[x1,y1],[x1,y0],[x0,y0]] };
}
function clearSim(){
  for (const id of ["heat", "bars"]) data(map, id, FC([]));
  if (map.getLayer("cover")) map.setPaintProperty("cover", "raster-opacity", 0);
  map.setLayoutProperty("heat-3d", "visibility", "none");
  unrank(); unrank = () => {};
  pins.forEach(p => p.remove()); pins = [];
}
function paintMap(){
  if (!map?.getLayer?.("heat") || !state) return;
  if (state.regional){
    clearSim();
    const rows = state.shown;
    data(map, "devs", FC(rows.map(row => point([row.lat, row.lon], { label: row.hours || "No hours listed", where: row.name || row.where || "Mapped AED",
      c: row.hours === "24/7" ? GREEN : row.hours ? GREY : AMBER, s: "#fff" }))));
    return;
  }
  const { grid, times, devices, inside, pop } = state;
  const few = inside < 10, top = pop ? Math.max(1, ...pop) : 1;
  const sq = ([a,b], f) => ({ type:"Polygon", coordinates:[[[b-grid.dx*f, a-grid.dy*f],[b+grid.dx*f, a-grid.dy*f],[b+grid.dx*f, a+grid.dy*f],[b-grid.dx*f, a+grid.dy*f],[b-grid.dx*f, a-grid.dy*f]]] });
  data(map, "heat", FC(few ? [] : grid.points.map((p, i) => ({ type:"Feature", properties:{ t: Math.round(times[i]), p: pop ? Math.round(pop[i]) : 0 }, geometry: sq(p, .5) }))));
  data(map, "bars", FC(few || !pop ? [] : grid.points.map((p, i) => ({ type:"Feature", properties:{ t: Math.round(times[i]), h: 8 + 380*pop[i]/top }, geometry: sq(p, .3) }))));
  const img = few ? null : surface(grid, times), src = map.getSource("cover");
  if (img && src) src.updateImage(img);
  else if (img){ map.addSource("cover", { type:"image", ...img }); map.addLayer({ id:"cover", type:"raster", source:"cover", paint:{ "raster-opacity":0, "raster-resampling":"linear", "raster-fade-duration":0, "raster-opacity-transition":{duration:ms(600)} } }, "heat"); }
  data(map, "devs", FC(devices.map(d => point(d.pos, { label: d.hours ? d.hours : "No hours listed", where: d.where || "No description on the map",
    c: few ? "#fff" : d.p >= .9 ? INK : d.shut ? GREY : "#fff", s: few || !(d.p >= .9 || d.shut) ? INK : "#fff" }))));
  const show3d = people3d && !!pop && !few;
  map.setLayoutProperty("heat-3d", "visibility", show3d ? "visible" : "none");
  if (map.getLayer("cover")) map.setPaintProperty("cover", "raster-opacity", few ? 0 : show3d ? .12 : layer === "now" ? .5 : .2);
  unrank(); unrank = () => {};
  pins.forEach(p => p.remove()); pins = [];
  if (layer !== "now" && !few){
    const checking = layer === "check";
    (checking ? state.check : state.open).slice(0, 5).forEach((v, r) => {
      const d = devices[v.i];
      pins.push(pin(map, d.pos, `<span class="stop" style="--c:${checking ? "#2563EB" : "#B91C1C"};--d:${150 + r*120}ms" title="${where(d)}"><b>${r+1}</b></span>`));
    });
    unrank = rankPins(map, pins);
  }
}

/* ---------- data ---------- */
function mode(regional){
  [...$("layer").children].forEach((b, i) => { b.textContent = LABELS[regional ? "state" : "sim"][i]; });
  for (const el of document.querySelectorAll("[data-simulation]")) el.hidden = regional;
  $("improve-description").textContent = regional
    ? "How many AED records a state's map snapshot has, and how many say when they can be reached. Counted, not simulated."
    : "Where help is slow at night, what to check, and what to ask to have opened. Defibrillators only.";
}
async function open(){
  const key = select.value, ticket = ++request, regional = stateAreas.get(key);
  state = null; mode(!!regional);
  out.innerHTML = `<div class="skeleton"></div><div class="skeleton short"></div>`;
  if (regional){
    $("people").hidden = true;
    try {
      const snapshot = await load(`regions/${regional.path ?? key}`);
      if (ticket !== request) return;
      const records = snapshot.records.filter(row => row.kind === "aed");
      state = { key, regional, records, source: snapshot.source };
      map?.flyTo({ center: ll(regional.center), zoom: regional.jurisdiction === "AK" ? 3.6 : 6.2, pitch: 0, bearing: 0, duration: ms(1500) });
      draw();
    } catch { if (ticket === request) out.innerHTML = `<p>Records for this state did not load.</p>`; }
    return;
  }
  const [lat, lon] = CENTRE[key];
  let all;
  try { all = await defibrillators([lat, lon]); } catch { if (ticket === request) out.innerHTML = `<p>Records for this area did not load. Check your connection.</p><button class="btn" type="button" id="retry">Try again</button>`; $("retry")?.addEventListener("click", open); return; }
  const pop = await load("pop_" + key).catch(() => null);
  if (ticket !== request) return;
  const box = [lat-.012, lon-.018, lat+.012, lon+.018];
  const mine = read().filter(r => r.kind === "aed" && Math.abs(r.lat-lat) < .1 && Math.abs(r.lon-lon) < .1).map(r => ({lat:r.lat, lon:r.lon, hours:r.hours, where:r.where, field:r.reach}));
  const devices = merge(all, mine).map(d => ({...d, pos:[d.lat,d.lon], p:chance(d), unknown:!d.field && !d.hours, shut:d.field ? d.field !== "yes" && d.field !== "missing" : !!d.hours && d.hours !== "24/7"}));
  const grid = spots(box);
  state = { key, box, grid, devices, popInfo: pop, pop: pop ? peopleAt(pop, box, grid) : null, ...layers(devices, grid.points), inside: devices.filter(d => d.lat > box[0] && d.lat < box[2] && d.lon > box[1] && d.lon < box[3]).length };
  $("people").hidden = !pop;
  map?.fitBounds([[box[1],box[0]],[box[3],box[2]]], { padding: 30, duration: ms(1100), pitch: map.getPitch() });
  draw();
}

function drawState(){
  const { key, records, source, regional } = state;
  const noHours = records.filter(row => !row.hours), schedules = records.filter(row => row.hours), always = schedules.filter(row => row.hours === "24/7").length;
  const rows = layer === "check" ? noHours : layer === "fix" ? schedules : records;
  const c = regional.center;
  state.shown = rows.map(row => [Math.hypot(row.lat - c[0], row.lon - c[1]), row]).sort((a, b) => a[0] - b[0]).map(([, row]) => row);
  paintMap();
  const date = source.extract_timestamp?.slice(0, 10) ?? source.fetched_on;
  const share = records.length ? Math.round(100 * noHours.length / records.length) : 0;
  out.innerHTML = `<div class="verdict"><div class="big">${records.length.toLocaleString()}</div><p>AED records in the state's OpenStreetMap snapshot.</p></div>
    ${records.length ? `<div class="kv"><div><span>No hours listed</span><b class="num">${noHours.length.toLocaleString()}</b><small>${share}% of records</small></div><div><span>Listed 24/7</span><b class="num">${always.toLocaleString()}</b><small>as the source says</small></div></div>` : "<p>No AED rows in this snapshot. The underlying map may be incomplete.</p>"}
    <p class="small">Schedules describe the source. Physical access and opening times still need field checks.</p>
    ${regional.refresh?.status === "stale" ? '<p class="small">The latest refresh could not replace this snapshot with current data.</p>' : ""}
    ${layer !== "now" ? `<p class="small" style="margin-top:12px">Up to 10 example records near the state's centre.</p><ol class="route">${state.shown.slice(0, 10).map(row =>
      `<li style="--c:${row.hours === "24/7" ? GREEN : row.hours ? GREY : AMBER}"><h4>${esc(row.name || row.where || "Mapped AED")}</h4>${esc(row.hours || "No hours listed")}<br><a class="link" href="field.html#${row.lat},${row.lon}">Record an observation</a></li>`).join("")}</ol>` : ""}
    <p class="small">© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a> · ${esc(date ?? "")} · <a href="find.html?area=${encodeURIComponent(key)}&amp;item=aed">Explore this state's AED records</a></p>`;
}
function draw(){
  if (!state) return;
  if (state.regional) return drawState();
  paintMap();
  const { devices, times, inside, pop, popInfo } = state;
  if (inside < 10){
    // With so little mapped, any percentage would describe the map and not the street.
    out.innerHTML = `<div class="verdict"><div class="big">${inside}</div><p>defibrillator${inside === 1 ? " is" : "s are"} on the public map in this box. That is too few to say where help is slow.</p><p class="small">The first job here is to find what really exists and record it on the <a href="field.html">Field check</a> page.</p></div>`;
    return;
  }
  if (layer === "now"){
    const slow = times.filter(t => t >= 480).length / times.length;
    const mid = [...times].sort((a,b) => a-b)[times.length >> 1];
    let peopleNote = "";
    if (pop){
      const total = pop.reduce((a,b) => a+b, 0), gap = pop.reduce((a, v, i) => a + (times[i] >= 480 ? v : 0), 0), part = pop.reduce((a, v, i) => a + (times[i] >= 240 && times[i] < 480 ? v : 0), 0);
      peopleNote = `<div class="kv"><div><span>People in gaps</span><b class="num" data-count="${Math.round(gap)}">${n(gap)}</b><small>8 min or more, of ${n(total)} in the box</small></div><div><span>Partial coverage</span><b class="num">${n(part)}</b><small>4 to 8 min</small></div></div>
        <p class="small">Population: <a href="https://doi.org/10.5258/SOTON/WP00685">WorldPop 2020</a>, 100 m grid, CC BY 4.0. An estimate of where people live, not where they are at night or where arrests happen.</p>`;
    }
    // The same numbers as the coloured map, as a table for anyone who cannot see the colours.
    const bands = [["Covered, under 4 min", t => t < 240], ["Partial, 4 to 8 min", t => t >= 240 && t < 480], ["Gap, 8 min or more", t => t >= 480]];
    const rows = bands.map(([name, inBand]) => {
      const idx = times.map((t, i) => inBand(t) ? i : -1).filter(i => i >= 0);
      return `<tr><th scope="row">${name}</th><td class="num">${Math.round(100 * idx.length / times.length)}%</td>${pop ? `<td class="num">${n(idx.reduce((a, i) => a + pop[i], 0))}</td>` : ""}</tr>`;
    }).join("");
    const table = `<div class="scroll-x"><table class="band-table"><caption>The map as a table: time to get a defibrillator back at night, ${times.length.toLocaleString()} spots 150 m apart</caption>
      <thead><tr><th scope="col">Time</th><th scope="col">Share of spots</th>${pop ? `<th scope="col">People living there (estimate)</th>` : ""}</tr></thead><tbody>${rows}</tbody></table></div>`;
    out.innerHTML = `<div class="verdict"><div class="big">${Math.round(slow*100)}%</div><p>of spots here expect 8 minutes or more to get a defibrillator and bring it back at night.</p><p class="small">Typical spot: ${mid >= 719 ? "12+ minutes" : mins(mid)}. ${inside} devices mapped in the box.</p></div>${peopleNote}${table}`;
    return;
  }
  const checking = layer === "check", list = (checking ? state.check : state.open).slice(0, 5);
  const intro = checking
    ? `<p><b>Nobody has recorded whether these can be reached.</b> They are ranked by how much knowing the answer would change where you run. Go and look at number 1 first.</p>`
    : `<p><b>These are listed as closed at night.</b> They are ranked by how much sooner help would arrive if one could be reached all the time, for example from an outdoor cabinet.</p>`;
  out.innerHTML = intro + (list.length ? `<ol class="route">${list.map((v,r) => {
    const d = devices[v.i];
    return `<li style="--c:${checking ? "#2563EB" : "#B91C1C"}"><h4>${r+1}. ${Math.max(1, Math.round(v.total / v.n))} s sooner, for ${v.n} spots</h4>${where(d)}<br><span class="small">${checking ? `Current guess: ${Math.round(d.p*100)}% reachable. Gain is the average over both answers.` : "Listed hours: " + esc(d.hours || "none")}</span>
      <br><a class="link" href="field.html#${d.lat},${d.lon}">Record what you find</a></li>`;
  }).join("")}</ol>` : `<p>${checking ? "Every mapped device here already lists hours or has been checked." : "No mapped device here is listed as closed at night."}</p>`);
}

$("layer").addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return;
  for (const x of b.parentElement.children) x.setAttribute("aria-pressed", String(x === b));
  layer = b.dataset.v; draw();
});
$("people").addEventListener("click", e => {
  people3d = !people3d; e.currentTarget.setAttribute("aria-pressed", String(people3d));
  if (map) map.easeTo({ pitch: people3d ? 58 : 0, bearing: people3d ? -20 : 0, duration: ms(1000) });
  draw();
});
select.addEventListener("change", open);
$("here").addEventListener("click", () => {
  if (!map) return;
  const c = map.getCenter();
  CENTRE.here = [c.lat, c.lng];
  if (![...select.options].some(o => o.value === "here")) select.querySelector("optgroup")?.prepend(new Option("This part of the map", "here"));
  select.value = "here"; open();
});
function fillAreas(){
  const group = (label, list) => { const g = document.createElement("optgroup"); g.label = label; g.append(...list); return g; };
  const sims = CITIES.map(([k, title]) => new Option(title, k));
  const states = [...stateAreas.values()].map(a => new Option(a.title, a.key));
  select.replaceChildren(group("Neighbourhood simulation", sims), ...(states.length ? [group("U.S. state record coverage", states)] : []));
  const asked = new URLSearchParams(location.search).get("area");
  select.value = [...select.options].some(o => o.value === asked) ? asked : "zrh";
}
load("region-index").then(index => {
  for (const area of index.regions.filter(r => /^us-[a-z]{2}$/.test(r.key))) stateAreas.set(area.key, area);
}).catch(() => {}).finally(() => { fillAreas(); open(); });
load("check").then(c => {
  const random = c.comparisons.find(x => x.against === "Random");
  $("tested").textContent = `The "check first" order was tested once in a simulation on ${c.cells} map areas, with the rules written down first. Checking one device in ten this way brought help back ${random.saved_s} seconds sooner than checking at random (95% interval ${random.low} to ${random.high}). ${c.passed ? "That passed the rule we set" : "That did not pass the rule we set"}, and it is a small gain. The "open" ranking has not been tested.`;
}).catch(() => {});
