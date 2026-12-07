import { shell, load } from "./shell.js";
import { ALL as ITEMS, PLACES, icon } from "./icons.js";
import { chance as estimate, merge } from "./chance.js";
import { CITIES, defibrillators, others } from "./world.js";
import { route as draw, impact } from "./reel.js";
import { read, esc } from "./store.js";
import { plan, nearest, score, seconds, DEPTH } from "./route.js";
shell("find.html");
document.querySelector("footer").style.display = "none";

const out = document.getElementById("out"), select = document.getElementById("area");
const asked = new URLSearchParams(location.search).get("item");
const state = { time:"night", helpers:1, home:null, data:null, area:"zrh", item: ITEMS[asked] ? asked : "aed" };
const map = window.L ? L.map("map", {preferCanvas:true}) : null;
if (map) L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {maxZoom:19, attribution:"© OpenStreetMap contributors"}).addTo(map);
const dots = map && L.layerGroup().addTo(map), lines = map && L.layerGroup().addTo(map);
const ink = map && L.svg({padding:.5});   // routes are SVG so they can be drawn on
const CENTRE = { ...Object.fromEntries(CITIES.map(([k,,lat,lon]) => [k, [lat,lon]])), bham:[52.4796,-1.9026], wa:[47.6540,-122.1535], il:[40.4842,-88.9937] };
// Other items are mapped in different places from defibrillators, so they get their own area lists.
const OTHER = { bleed:[["bham","Birmingham, England"],["london","London, England"]], naloxone:[["wa","Seattle area, Washington"],["il","Central Illinois"]] };
let places = {};
function fillAreas(){
  const list = OTHER[state.item] || CITIES.map(([k,t]) => [k, t]);
  if (state.area !== "here" && !list.some(a => a[0] === state.area)) state.area = list[0][0];
  select.innerHTML = list.map(([k,t]) => `<option value="${k}">${t}</option>`).join("") + (state.area === "here" ? `<option value="here">This part of the map</option>` : "");
  select.value = state.area;
}
const cache = {};

const chance = d => estimate(d, state.time);
const kind = d => d.field ? [{yes:"#0F7A55",staff:"#C98A0B",locked:"#7D838A",missing:"#B92F1D"}[d.field], "Your team checked: " + {yes:"reachable",staff:"ask staff",locked:"locked",missing:"not there"}[d.field]] : d.hours === "24/7" ? ["#0F7A55","Listed 24/7"] : d.hours ? ["#7D838A","Limited hours: " + d.hours] : ["#C98A0B","No hours listed"];
const mins = s => s >= 719 ? "12+ min" : `${Math.floor(s/60)}:${String(Math.round(s%60)).padStart(2,"0")}`;

async function devicesFor(){
  const c = CENTRE[state.area], close = d => Math.abs(d.lat-c[0]) < .35 && Math.abs(d.lon-c[1]) < .45;
  const mine = read().filter(r => r.kind === state.item && close(r)).map(r => ({lat:r.lat, lon:r.lon, hours:r.hours, where:r.where, field:r.reach}));
  if (state.item === "aed") return merge(await defibrillators(c), mine);
  if (PLACES[state.item]){
    // The United States was downloaded whole; elsewhere only a few cities were fetched for these types.
    if (c[1] < -52) return merge(await others(state.item, c), mine);
    return merge((places[state.area] || []).filter(d => d.kind === state.item).map(d => ({lat:d.lat, lon:d.lon, hours:d.hours, where:d.name})), mine);
  }
  const world = cache.items ||= await load("items").catch(() => []);
  return merge(world.filter(d => d.kind === state.item && close(d)).map(d => ({lat:d.lat, lon:d.lon, hours:d.hours, where:d.name})), mine);
}
async function open(){
  out.innerHTML = `<p class="small">Loading…</p>`;
  let list;
  try { list = await devicesFor(); } catch { out.innerHTML = `<p>Records for this area did not load. Check your connection.</p><button class="btn" id="retry">Try again</button>`; document.getElementById("retry").onclick = open; return; }
  state.data = list; state.home = null;
  const centre = CENTRE[state.area];
  if (map){ dots.clearLayers(); lines.clearLayers(); if (state.area !== "here") map.setView(centre, PLACES[state.item] ? 13 : state.item !== "aed" ? 12 : state.area === "inland" ? 13 : 15); }
  if (map) for (const d of list){
    const [c, label] = kind(d);
    L.circleMarker([d.lat,d.lon], {radius:6, color:"#fff", weight:1.5, fillColor:c, fillOpacity:1})
      .bindTooltip(`${esc(label)}${d.where ? "<br>" + esc(d.where) : ""}`).on("click", e => { L.DomEvent.stopPropagation(e); place([d.lat+.0012, d.lon+.0012]); }).addTo(dots);
  }
  if (!list.length){
    document.body.classList.toggle("listing", !!PLACES[state.item]?.list);
    const name = ITEMS[state.item].name.toLowerCase();
    out.innerHTML = `<div class="verdict"><div class="big">0</div><p><b>${name} locations known here.</b> That does not mean there are none. Public maps list very few of these. Your team can add checked ones on the <a href="field.html">Field check</a> page.</p></div>`;
    return;
  }
  place(centre);
}

function place(home){ state.home = home; update(); }

const NOTES = {
  er:"For a serious emergency call 911 and let the dispatcher decide. Do not drive yourself.",
  pharmacy:"A map point does not show what a pharmacy stocks or whether it is open now. Call before you go.",
  phone:"Check that the phone works before you rely on it."};
function nearby(){
  const list = nearest(state.home, state.data.map(d => ({...d, pos:[d.lat,d.lon]})), 5);
  out.innerHTML = `<p class="small"><b>${NOTES[state.item]}</b></p><label class="f">Nearest mapped, by distance</label><ol class="route">${list.map(d => {
    const km = seconds(state.home, d.pos) * 2.5 / 1000;
    return `<li style="--c:${ITEMS[state.item].color}"><h4>about ${km.toFixed(1)} km</h4>${esc(d.where || ITEMS[state.item].name)}<br><span class="small">${d.hours ? "Listed hours: " + esc(d.hours) : "No hours listed"}</span></li>`;
  }).join("")}</ol>`;
  if (!map) return;
  lines.clearLayers();
  L.circleMarker(state.home, {radius:10, color:"#15181B", weight:4, fillColor:"#E4432D", fillOpacity:1}).bindTooltip("You", {permanent:true, direction:"top"}).addTo(lines);
}

function update(){
  document.body.classList.toggle("listing", !!PLACES[state.item]?.list);
  if (!state.home || !state.data) return;
  if (PLACES[state.item]?.list) return nearby();
  const devices = state.data.map(d => ({...d, pos:[d.lat,d.lon], p:chance(d)}));
  const usual = nearest(state.home, devices, DEPTH);
  // Two people running to the same door succeed or fail together, so they count as one attempt.
  const baseline = [usual];
  const ours = plan(state.home, devices, state.helpers);
  const a = score(state.home, baseline), b = score(state.home, ours), gain = a - b;
  const colors = ["#E4432D","#2456C9"];
  const thin = state.data.length < 10 ? `<p class="small"><b>Only ${state.data.length} ${state.data.length === 1 ? "place is" : "places are"} mapped in this area.</b> Real devices are probably missing. <a href="field.html">Add checked ones.</a></p>` : "";
  out.innerHTML = thin + `<div class="verdict">
      <p class="eyebrow">Expected time until one is back</p>
      <div class="versus"><div><span class="small">${state.helpers === 2 ? "Both go to nearest" : "Nearest first"}</span><b>${mins(a)}</b></div>
      <div><span class="small">Fastest Reach</span><b>${mins(b)}</b></div></div>
      <p style="margin-top:12px">${gain > 5 ? `<b>${Math.round(gain)} seconds sooner</b> on average, if the estimates are right.` : "<b>Here the nearest-first habit is just as good.</b>"}</p>
    </div>` + ours.map((route, r) => `<div><label class="f" style="color:${colors[r]}">Helper ${r+1} tries, in order</label><ol class="route">${route.map(d => {
      const [c,label] = kind(d);
      return `<li style="--c:${c}"><h4>${Math.round(seconds(state.home,d.pos))} s away · ${Math.round(d.p*100)}% chance</h4>${esc(label)}${d.where ? "<br><span class='small'>" + esc(d.where) + "</span>" : ""}</li>`;
    }).join("")}</ol></div>`).join("");
  if (!map) return;
  lines.clearLayers();
  L.circleMarker(state.home, {radius:10, color:"#15181B", weight:4, fillColor:"#E4432D", fillOpacity:1}).bindTooltip("Person needing help", {permanent:true, direction:"top"}).addTo(lines);
  ours.forEach((route, r) => {
    const line = L.polyline([state.home, ...route.map(d => d.pos)], {renderer:ink, color:colors[r], weight:5, opacity:.85, dashArray:r ? "2 10" : null}).addTo(lines);
    draw(line.getElement(), colors[r], r*250);
    route.forEach((d,i) => L.marker(d.pos, {interactive:false, icon:L.divIcon({className:"", iconSize:[22,22], html:`<div style="width:22px;height:22px;border-radius:50%;background:${colors[r]};color:#fff;font:600 12px/22px monospace;text-align:center;border:2px solid #fff">${i+1}</div>`})}).addTo(lines));
  });
}

for (const id of ["time","helpers"]) document.getElementById(id).addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return;
  for (const x of b.parentElement.children) x.setAttribute("aria-pressed", String(x === b));
  state[id] = id === "helpers" ? +b.dataset.v : b.dataset.v; update();
});
const bar = document.getElementById("item");
bar.innerHTML = Object.keys(ITEMS).map(k => `<button data-k="${k}" aria-pressed="${k === state.item}" title="${ITEMS[k].name}">${icon(k,30)}<span>${k === "aed" ? "AED" : ITEMS[k].label || ITEMS[k].name.split(" ")[0]}</span></button>`).join("");
bar.addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; state.item = b.dataset.k; for (const x of bar.children) x.setAttribute("aria-pressed", String(x === b)); fillAreas(); open(); });
load("places").then(p => { places = p; }).catch(() => {}).finally(() => { fillAreas(); open(); });
document.getElementById("here").addEventListener("click", () => {
  if (!map) return;
  const c = map.getCenter();
  CENTRE.here = [c.lat, c.lng]; state.area = "here"; fillAreas(); open();
});
select.addEventListener("change", () => { state.area = select.value; open(); });
if (map) map.on("click", e => { place([e.latlng.lat, e.latlng.lng]); impact(map, e.latlng); });
