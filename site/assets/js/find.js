import { shell, load } from "./shell.js";
import { ALL as ITEMS, ITEMS as CORE, PLACES, icon } from "./icons.js";
import { chance as estimate, merge } from "./chance.js";
import { read, esc } from "./store.js";
import { plan, nearest, score, seconds, DEPTH } from "./route.js";
shell("find.html");
document.querySelector("footer").style.display = "none";

const $ = id => document.getElementById(id);
const out = $("out"), sel = $("sel"), compare = $("compare"), select = $("area");
const asked = new URLSearchParams(location.search).get("item");
const state = { time:"night", helpers:1, home:null, data:null, area:"zrh", item: ITEMS[asked] ? asked : "aed", picked:null };
const map = window.L ? L.map("map", {preferCanvas:true, zoomControl:false}) : null;
if (map){
  L.control.zoom({position:"topright"}).addTo(map);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {maxZoom:19, attribution:"© OpenStreetMap contributors"}).addTo(map);
}
const dots = map && L.layerGroup().addTo(map), lines = map && L.layerGroup().addTo(map);
const CENTRE = { zrh:[47.3769,8.5417], cph:[55.6761,12.5683], london:[51.5155,-0.12], seattle:[47.6097,-122.3331], inland:[34.0556,-117.1825], bham:[52.4796,-1.9026], wa:[47.6540,-122.1535], il:[40.4842,-88.9937] };
// Other items are mapped in different places from defibrillators, so they get their own area lists.
const OTHER = { bleed:[["bham","Birmingham, England"],["london","London, England"]], naloxone:[["wa","Seattle area, Washington"],["il","Central Illinois"]] };
let aedAreas = [{key:"zrh", title:"Zurich, Switzerland"}];
let places = {};
function fillAreas(){
  const found = PLACES[state.item] && aedAreas.filter(a => (places[a.key] || []).some(d => d.kind === state.item));
  const list = OTHER[state.item] || (found?.length ? found : aedAreas).map(a => [a.key, a.title]);
  if (!list.some(a => a[0] === state.area)) state.area = list[0][0];
  select.innerHTML = list.map(([k,t]) => `<option value="${k}">${t}</option>`).join("");
  select.value = state.area;
}
const cache = {};

const chance = d => estimate(d, state.time);
const C = { ok:"#16A34A", warn:"#F59E0B", grey:"#64748B", bad:"#B91C1C", plan:"#0F766E", plan2:"#7C3AED", near:"#DC2626" };
const kind = d => d.field ? [{yes:C.ok,staff:C.warn,locked:C.grey,missing:C.bad}[d.field], "Your team checked: " + {yes:"reachable",staff:"ask staff",locked:"locked",missing:"not there"}[d.field]] : d.hours === "24/7" ? [C.ok,"Listed 24/7"] : d.hours ? [C.grey,"Limited hours: " + d.hours] : [C.warn,"No hours listed"];
const mins = s => s >= 719 ? "12+ min" : `${Math.floor(s/60)}:${String(Math.round(s%60)).padStart(2,"0")}`;
const metres = (a, b) => Math.round(seconds(a, b) * 2.5 / 1.3);
const I = {
  pin:`<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6a2.5 2.5 0 0 1 0 5.5z"/></svg>`,
  clock:`<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>`,
  walk:`<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="13" cy="4" r="2"/><path d="M9.8 8.9 7 23h2.1l1.8-8 2.1 2v6h2v-7.5l-2.1-2 .6-3A7.3 7.3 0 0 0 19 13v-2c-1.9 0-3.5-1-4.3-2.4l-1-1.6c-.4-.6-1-1-1.7-1-.3 0-.5.1-.8.1L6 8.3V13h2V9.6l1.8-.7"/></svg>`
};

async function devicesFor(){
  const c = CENTRE[state.area], close = d => Math.abs(d.lat-c[0]) < .35 && Math.abs(d.lon-c[1]) < .45;
  const mine = read().filter(r => r.kind === state.item && close(r)).map((r,i) => ({id:"f"+i, lat:r.lat, lon:r.lon, hours:r.hours, where:r.where, field:r.reach}));
  if (state.item === "aed") return merge((cache[state.area] ||= await load("area_" + state.area)).devices, mine);
  if (PLACES[state.item]) return merge((places[state.area] || []).filter(d => d.kind === state.item).map(d => ({lat:d.lat, lon:d.lon, hours:d.hours, where:d.name})), mine);
  const world = cache.items ||= await load("items").catch(() => []);
  return merge(world.filter(d => d.kind === state.item && close(d)).map(d => ({lat:d.lat, lon:d.lon, hours:d.hours, where:d.name})), mine);
}

/** Right-hand panel: one record, its estimate in words, and where the record came from. */
function detail(d){
  state.picked = d;
  if (!d){ sel.innerHTML = `<h2>Selected equipment</h2><p class="empty" style="margin-top:10px">Click a point on the map to see its record.</p>`; return; }
  const p = PLACES[state.item]?.list ? null : chance(d);
  const pill = p === null ? "" : p >= .8 ? `<span class="pill ok">Likely reachable · ${Math.round(p*100)}%</span>` : p >= .4 ? `<span class="pill warn">Uncertain · ${Math.round(p*100)}%</span>` : `<span class="pill bad">Likely locked · ${Math.round(p*100)}%</span>`;
  const access = d.field ? "Field-observed by your team" : d.hours ? "Reported on the map record" : "Unknown: no hours listed";
  const away = state.home ? `about ${metres(state.home, [d.lat,d.lon])} m in a straight line, ${Math.round(seconds(state.home, [d.lat,d.lon]))} s at a run (estimate)` : "Set where help is needed to see distance";
  const osm = d.id && !String(d.id).startsWith("f") ? `<a href="https://www.openstreetmap.org/node/${encodeURIComponent(d.id)}">OpenStreetMap node</a>` : d.field ? "Your field check (this browser)" : "OpenStreetMap";
  sel.innerHTML = `<h2>Selected equipment</h2>
    <div class="selhead" style="margin-top:12px">${icon(state.item, 34)}<span>${ITEMS[state.item].name}</span></div>
    <div style="margin-top:12px">${pill}</div>
    <ul class="facts" style="margin-top:16px">
      <li>${I.pin}<span>${d.where ? esc(d.where) : "<span class='muted'>The record gives no description</span>"}</span></li>
      <li>${I.clock}<span>${d.hours ? esc(d.hours) : "<span class='muted'>No hours listed</span>"}</span></li>
      <li>${I.walk}<span>${away}</span></li>
    </ul>
    <h3 style="margin-top:22px">Data and verification</h3>
    <dl class="dv" style="margin-top:10px"><dt>Source</dt><dd>${osm}</dd><dt>Access</dt><dd>${access}</dd><dt>Verified</dt><dd>${d.field ? "Checked by your team" : "Not verified by this project"}</dd><dt>Status</dt><dd>Not live. ${p === null ? "" : "The percentage is our estimate."}</dd></dl>`;
}

async function open(){
  out.innerHTML = ""; compare.hidden = true; detail(null);
  sel.querySelector(".empty").textContent = "Loading…";
  let list;
  try { list = await devicesFor(); } catch { sel.innerHTML = `<h2>Selected equipment</h2><p class="empty" style="margin-top:10px">Records for this area did not load. Run the site through a local server and check your connection.</p>`; return; }
  state.data = list; state.home = null;
  const centre = CENTRE[state.area];
  if (map){ dots.clearLayers(); lines.clearLayers(); map.setView(centre, state.area === "inland" ? 12 : PLACES[state.item] ? 14 : state.item !== "aed" ? 12 : 15); }
  if (map) for (const d of list){
    const [c, label] = kind(d);
    L.circleMarker([d.lat,d.lon], {radius:5, color:"#fff", weight:1.5, fillColor:c, fillOpacity:1})
      .bindTooltip(`${esc(label)}${d.where ? "<br>" + esc(d.where) : ""}`).on("click", e => { L.DomEvent.stopPropagation(e); detail(d); }).addTo(dots);
  }
  if (!list.length){
    document.body.classList.toggle("listing", !!PLACES[state.item]?.list);
    const name = ITEMS[state.item].name.toLowerCase();
    sel.innerHTML = `<h2>Selected equipment</h2><div class="emptystate" style="margin-top:12px"><p style="font:700 34px var(--body);color:var(--ink)">0</p><p><b>${name} locations known here.</b> That does not mean there are none. Public maps list very few of these.</p><p style="margin-top:10px"><a href="field.html">Add checked ones on Field check</a></p></div>`;
    return;
  }
  place(centre, true);
}

let fit = false;
function place(home, zoom){ state.home = home; fit = !!zoom; update(); }

const NOTES = {
  er:"For a serious emergency call 911 and let the dispatcher decide. Do not drive yourself.",
  pharmacy:"A map point does not show what a pharmacy stocks or whether it is open now. Call before you go.",
  phone:"Check that the phone works before you rely on it."};
const you = label => L.marker(state.home, {icon:L.divIcon({className:"", iconSize:[22,22], iconAnchor:[11,11], html:`<div class="me"></div>`})}).bindTooltip(label, {permanent:true, direction:"top", offset:[0,-12]});
function nearby(){
  compare.hidden = true;
  const list = nearest(state.home, state.data.map(d => ({...d, pos:[d.lat,d.lon]})), 5);
  detail(list[0]);
  out.innerHTML = `<p class="small" style="margin-top:4px"><b>${NOTES[state.item]}</b></p><h3 style="margin:16px 0 10px">Nearest mapped, by distance</h3><ol class="route">${list.map(d =>
    `<li style="--c:${ITEMS[state.item].color}"><h4>about ${(metres(state.home, d.pos)/1000).toFixed(1)} km</h4>${esc(d.where || ITEMS[state.item].name)}<br><span class="small">${d.hours ? "Listed hours: " + esc(d.hours) : "No hours listed"}</span></li>`).join("")}</ol>`;
  if (!map) return;
  lines.clearLayers(); you("You").addTo(lines);
}

function update(){
  document.body.classList.toggle("listing", !!PLACES[state.item]?.list);
  if (!state.home || !state.data) return;
  if (PLACES[state.item]?.list) return nearby();
  const devices = state.data.map(d => ({...d, pos:[d.lat,d.lon], p:chance(d)}));
  const usual = nearest(state.home, devices, DEPTH);
  const baseline = state.helpers === 1 ? [usual] : [usual, usual];
  const ours = plan(state.home, devices, state.helpers);
  const a = score(state.home, baseline), b = score(state.home, ours), gain = a - b;
  const colors = [C.plan, C.plan2];
  compare.hidden = false;
  compare.innerHTML = `<span class="cl">Expected time to get one back</span>
    <div class="opt rec"><span style="color:${C.plan}">${I.walk}</span><div><b>Fastest Reach plan${state.helpers === 2 ? ", split" : ""}</b><span class="num">${mins(b)}</span></div></div>
    <div class="opt"><span style="color:${C.near}">${I.walk}</span><div><b>${state.helpers === 2 ? "Both to nearest" : "Nearest first"}</b><span class="num">${mins(a)}</span></div></div>
    <p class="note">${gain > 5 ? `${Math.round(gain)} s sooner on average, if the estimates are right.` : "Here nearest-first is just as good."} Lines are straight, not walking paths.</p>`;
  const thin = state.data.length < 10 ? `<p class="small"><b>Only ${state.data.length} ${state.data.length === 1 ? "place is" : "places are"} mapped in this area.</b> Real devices are probably missing. <a href="field.html">Add checked ones.</a></p>` : "";
  out.innerHTML = thin + ours.map((route, r) => `<h3 style="margin:18px 0 10px;color:${colors[r]}">Helper ${r+1} tries, in order</h3><ol class="route">${route.map(d => {
      const [c,label] = kind(d);
      return `<li style="--c:${c}"><h4>${Math.round(seconds(state.home,d.pos))} s away · ${Math.round(d.p*100)}% estimate</h4>${esc(label)}${d.where ? "<br><span class='small'>" + esc(d.where) + "</span>" : ""}</li>`;
    }).join("")}</ol>`).join("");
  detail(ours[0]?.[0] || usual[0]);
  if (!map) return;
  lines.clearLayers();
  if (usual.length) L.polyline([state.home, ...usual.map(d => d.pos)], {color:C.near, weight:4, opacity:.8, dashArray:"6 9"}).addTo(lines);
  ours.forEach((route, r) => {
    L.polyline([state.home, ...route.map(d => d.pos)], {color:"#fff", weight:9, opacity:.9}).addTo(lines);
    L.polyline([state.home, ...route.map(d => d.pos)], {color:colors[r], weight:5, opacity:.95}).addTo(lines);
    route.forEach((d,i) => L.marker(d.pos, {icon:L.divIcon({className:"", iconSize:[30,30], iconAnchor:[15,34], html:`<div class="stop" style="--c:${colors[r]}"><b>${i+1}</b></div>`})})
      .on("click", e => { L.DomEvent.stopPropagation(e); detail(d); }).addTo(lines));
  });
  you("Person needing help").addTo(lines);
  if (fit){ fit = false; map.fitBounds(L.latLngBounds([state.home, ...usual.map(d => d.pos), ...ours.flat().map(d => d.pos)]), {paddingTopLeft:[60,60], paddingBottomRight:[60,150], maxZoom:17}); }
}

for (const id of ["time","helpers"]) $(id).addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return;
  for (const x of b.parentElement.children) x.setAttribute("aria-pressed", String(x === b));
  state[id] = id === "helpers" ? +b.dataset.v : b.dataset.v; update();
});
const boxes = [$("item"), $("places")];
const label = k => k === "aed" ? "AED (defibrillator)" : ITEMS[k].label || ITEMS[k].name;
boxes[0].innerHTML = Object.keys(CORE).map(k => `<button data-k="${k}" aria-pressed="${k === state.item}">${icon(k,24)}<span>${label(k)}</span></button>`).join("");
boxes[1].innerHTML = Object.keys(PLACES).map(k => `<button data-k="${k}" aria-pressed="${k === state.item}" title="${ITEMS[k].name}">${icon(k,20)}<span>${label(k)}</span></button>`).join("");
if (PLACES[state.item]) boxes[1].closest("details").open = true;
for (const box of boxes) box.addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return;
  state.item = b.dataset.k;
  for (const x of document.querySelectorAll("#item button, #places button")) x.setAttribute("aria-pressed", String(x === b));
  fillAreas(); open();
});
Promise.all([load("areas").then(list => { aedAreas = list; }), load("places").then(p => { places = p; })]).catch(() => {}).finally(() => { fillAreas(); open(); });
select.addEventListener("change", () => { state.area = select.value; open(); });
$("go").addEventListener("click", () => { if (map && state.data?.length){ const c = map.getCenter(); place([c.lat, c.lng], true); } });
if (map) map.on("click", e => place([e.latlng.lat, e.latlng.lng]));
