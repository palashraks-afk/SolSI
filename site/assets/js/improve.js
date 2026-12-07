import { shell, load } from "./shell.js";
import { read, esc } from "./store.js";
import { chance, merge } from "./chance.js";
import { layers, spots } from "./value.js";
import { CITIES, defibrillators } from "./world.js";
import { wipe, countUp } from "./fx.js";
shell("improve.html");
document.querySelector("footer").style.display = "none";

const $ = id => document.getElementById(id), out = $("out"), select = $("area");
const CENTRE = Object.fromEntries(CITIES.map(([k,,lat,lon]) => [k, [lat,lon]]));
const map = window.L ? L.map("map", {preferCanvas:true}) : null;
if (map) L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {maxZoom:19, attribution:"© OpenStreetMap contributors"}).addTo(map);
const heat = map && L.layerGroup().addTo(map), pins = map && L.layerGroup().addTo(map);
let layer = "now", state = null;

const colour = s => s < 240 ? "#0F7A55" : s < 480 ? "#C98A0B" : "#E4432D";
const mins = s => `${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,"0")}`;
const where = d => d.where ? esc(d.where) : "No description on the map";

async function open(){
  const key = select.value, [lat, lon] = CENTRE[key];
  out.innerHTML = `<p class="small">Working it out…</p>`;
  let all;
  try { all = await defibrillators([lat, lon]); } catch { out.innerHTML = `<p>Records for this area did not load. Check your connection.</p><button class="btn" id="retry">Try again</button>`; $("retry").onclick = open; return; }
  const box = [lat-.012, lon-.018, lat+.012, lon+.018];
  const mine = read().filter(r => r.kind === "aed" && Math.abs(r.lat-lat) < .1 && Math.abs(r.lon-lon) < .1).map(r => ({lat:r.lat, lon:r.lon, hours:r.hours, where:r.where, field:r.reach}));
  const devices = merge(all, mine).map(d => ({...d, pos:[d.lat,d.lon], p:chance(d), unknown:!d.field && !d.hours, shut:d.field ? d.field !== "yes" && d.field !== "missing" : !!d.hours && d.hours !== "24/7"}));
  const grid = spots(box);
  state = { key, box, grid, devices, ...layers(devices, grid.points), inside: devices.filter(d => d.lat > box[0] && d.lat < box[2] && d.lon > box[1] && d.lon < box[3]).length };
  if (map){
    if (key !== "here") map.fitBounds([[box[0],box[1]],[box[2],box[3]]]);
    heat.clearLayers();
    grid.points.forEach(([a,b], i) => L.rectangle([[a-grid.dy/2, b-grid.dx/2],[a+grid.dy/2, b+grid.dx/2]], {stroke:false, fillColor:colour(state.times[i]), fillOpacity:.38, interactive:false}).addTo(heat));
  }
  draw();
  requestAnimationFrame(() => wipe(map?.getPane("overlayPane").querySelector("canvas")));
}

function pin(d, label, fill, tip){
  L.marker(d.pos, {icon:L.divIcon({className:"", iconSize:[26,26], html:`<div style="width:26px;height:26px;border-radius:50%;background:${fill};color:#fff;font:600 12px/22px monospace;text-align:center;border:2px solid #fff;box-shadow:0 1px 4px #0006">${label}</div>`})}).bindTooltip(tip).addTo(pins);
}

function draw(){
  if (!state) return;
  const { devices, times, inside } = state;
  pins?.clearLayers();
  if (inside < 10){
    // With so little mapped, any percentage would describe the map and not the street.
    heat?.clearLayers();
    out.innerHTML = `<div class="verdict"><div class="big">${inside}</div><p>defibrillator${inside === 1 ? " is" : "s are"} on the public map in this box. That is too few to say where help is slow.</p><p class="small">The first job here is to find what really exists and record it on the <a href="field.html">Field check</a> page.</p></div>`;
    if (map) for (const d of devices) L.circleMarker(d.pos, {radius:6, color:"#15181B", weight:2, fillOpacity:1, fillColor:"#fff"}).bindTooltip(where(d)).addTo(pins);
    return;
  }
  if (layer === "now"){
    const slow = times.filter(t => t >= 480).length / times.length;
    const mid = [...times].sort((a,b) => a-b)[times.length >> 1];
    out.innerHTML = `<div class="verdict"><div class="big">${Math.round(slow*100)}%</div><p>of spots here expect more than 8 minutes to get a defibrillator and bring it back at night.</p><p class="small">Typical spot: ${mid >= 719 ? "12+ minutes" : mins(mid)}. ${inside} devices mapped in the box.</p></div>`;
    countUp(out.querySelector(".big"));
    if (map) for (const d of devices) L.circleMarker(d.pos, {radius:5, color:"#fff", weight:1.5, fillOpacity:1, fillColor:d.p >= .9 ? "#15181B" : d.shut ? "#7D838A" : "#fff"}).bindTooltip(`${d.hours ? esc(d.hours) : "No hours listed"}<br>${where(d)}`).addTo(pins);
    return;
  }
  const checking = layer === "check", list = (checking ? state.check : state.open).slice(0, 5);
  const intro = checking
    ? `<p><b>Nobody has recorded whether these can be reached.</b> They are ranked by how much knowing the answer would change where you run. Go and look at number 1 first.</p>`
    : `<p><b>These are listed as closed at night.</b> They are ranked by how much sooner help would arrive if one could be reached all the time, for example from an outdoor cabinet.</p>`;
  out.innerHTML = intro + (list.length ? `<ol class="route">${list.map((v,r) => {
    const d = devices[v.i];
    return `<li style="--c:${checking ? "#2456C9" : "#B92F1D"}"><h4>${r+1}. ${Math.max(1, Math.round(v.total / v.n))} s sooner, for ${v.n} spots</h4>${where(d)}<br><span class="small">${checking ? `Current guess: ${Math.round(d.p*100)}% reachable. Gain is the average over both answers.` : "Listed hours: " + esc(d.hours || "none")}</span>
      <br><a class="link" href="field.html#${d.lat},${d.lon}">Record what you find</a></li>`;
  }).join("")}</ol>` : `<p>${checking ? "Every mapped device here already lists hours or has been checked." : "No mapped device here is listed as closed at night."}</p>`);
  list.forEach((v,r) => pin(devices[v.i], r+1, checking ? "#2456C9" : "#B92F1D", where(devices[v.i])));
}

$("layer").addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return;
  for (const x of b.parentElement.children) x.setAttribute("aria-pressed", String(x === b));
  layer = b.dataset.v; draw();
  requestAnimationFrame(() => wipe(map?.getPane("overlayPane").querySelector("canvas")));
});
select.addEventListener("change", open);
select.innerHTML = CITIES.map(([k,t]) => `<option value="${k}">${t}</option>`).join("");
select.value = "zrh";
open();
$("here").addEventListener("click", () => {
  if (!map) return;
  const c = map.getCenter();
  CENTRE.here = [c.lat, c.lng];
  if (![...select.options].some(o => o.value === "here")) select.add(new Option("This part of the map", "here"));
  select.value = "here"; open();
});
load("check").then(c => {
  const random = c.comparisons.find(x => x.against === "Random");
  $("tested").textContent = `The "check first" order was tested once in a simulation on ${c.cells} map areas, with the rules written down first. Checking one device in ten this way brought help back ${random.saved_s} seconds sooner than checking at random (95% interval ${random.low} to ${random.high}). ${c.passed ? "That passed the rule we set" : "That did not pass the rule we set"}, and it is a small gain. The "open" ranking has not been tested.`;
}).catch(() => {});
