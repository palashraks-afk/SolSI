import { shell, load, still } from "./shell.js";
import { ALL as ITEMS, ITEMS as CORE, PLACES, icon } from "./icons.js";
import { chance as estimate, merge } from "./chance.js";
import { read, esc } from "./store.js";
import { plan, nearest, score, seconds, DEPTH } from "./route.js";
import { makeMap, tiltButton, pin, grow, hoverLabel, data, FC, point, line, ll, ms } from "./map.js";
shell("find.html");
document.querySelector("footer").style.display = "none";

const $ = id => document.getElementById(id);
const out = $("out"), sel = $("sel"), compare = $("compare"), select = $("area");
const asked = new URLSearchParams(location.search).get("item");
const state = { time:"night", helpers:1, home:null, data:null, area:"zrh", item: ITEMS[asked] ? asked : "aed", picked:null };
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
  walk:`<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="13" cy="4" r="2"/><path d="M9.8 8.9 7 23h2.1l1.8-8 2.1 2v6h2v-7.5l-2.1-2 .6-3A7.3 7.3 0 0 0 19 13v-2c-1.9 0-3.5-1-4.3-2.4l-1-1.6c-.4-.6-1-1-1.7-1-.3 0-.5.1-.8.1L6 8.3V13h2V9.6l1.8-.7"/></svg>`,
  out:`<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8"/></svg>`
};

/* ---------- map ---------- */
const { map, ready } = makeMap($("map"), { center: CENTRE[state.area], zoom: 15, pitch: innerWidth > 900 ? 50 : 35, bearing: -14 });
let markers = [];
const clearMarkers = () => { markers.forEach(m => m.remove()); markers = []; };
ready.then(m => {
  if (!m) return;
  tiltButton(m, true);
  data(m, "devices", FC([]));
  for (const id of ["near", "plan0", "plan1"]) data(m, id, FC([]), { lineMetrics: true });
  m.addLayer({ id:"near", type:"line", source:"near", layout:{"line-cap":"round","line-join":"round"}, paint:{"line-color":C.near, "line-width":["interpolate",["linear"],["zoom"],12,2,17,4.5], "line-dasharray":[1.2,1.8], "line-opacity":0, "line-opacity-transition":{duration:ms(600)}} });
  for (const [id, c] of [["plan1", C.plan2], ["plan0", C.plan]]){
    m.addLayer({ id:id+"-case", type:"line", source:id, layout:{"line-cap":"round","line-join":"round"}, paint:{"line-color":"#fff", "line-width":["interpolate",["linear"],["zoom"],12,5,17,11], "line-opacity":.95} });
    m.addLayer({ id, type:"line", source:id, layout:{"line-cap":"round","line-join":"round"}, paint:{"line-width":["interpolate",["linear"],["zoom"],12,3,17,7], "line-gradient":["interpolate",["linear"],["line-progress"],0,c,1,c]} });
  }
  m.addLayer({ id:"devices", type:"circle", source:"devices", paint:{
    "circle-color":["get","c"], "circle-stroke-color":"#fff",
    "circle-radius":["interpolate",["exponential",1.6],["zoom"],10,1.8,13,3.2,15,5,17,8,19,12],
    "circle-stroke-width":["interpolate",["linear"],["zoom"],10,.4,15,1.5,18,2.5],
    "circle-opacity":0, "circle-stroke-opacity":0,
    "circle-opacity-transition":{duration:ms(500)}, "circle-stroke-opacity-transition":{duration:ms(500)} } }, "near");
  hoverLabel(m, "devices", p => `<b>${esc(p.label)}</b>${p.where ? "<br>" + esc(p.where) : ""}`);
  m.on("click", "devices", e => { const d = state.data?.[e.features[0].properties.i]; if (d) detail(d, true); });
  m.on("click", e => { if (state.data?.length && !m.queryRenderedFeatures(e.point, { layers:["devices"] }).length) place([e.lngLat.lat, e.lngLat.lng]); });
  drawMap();
});

function drawMap(){
  if (!map || !map.getLayer?.("devices")) return;
  const list = state.data || [];
  data(map, "devices", FC(list.map((d,i) => { const [c, label] = kind(d); return point([d.lat,d.lon], { c, label, where:d.where || "", i }); })));
  map.setPaintProperty("devices", "circle-opacity", 1); map.setPaintProperty("devices", "circle-stroke-opacity", 1);
  clearMarkers();
  for (const id of ["near","plan0","plan1"]) data(map, id, FC([]));
  map.setPaintProperty("near", "line-opacity", 0);
  if (!state.home) return;
  markers.push(pin(map, state.home, `<div class="me" title="Person needing help"></div>`, "center"));
  if (state.near){
    state.near.forEach((d, i) => {
      const mk = pin(map, d.pos, `<button class="stop" style="--c:${ITEMS[state.item].color};--d:${200 + i*120}ms" aria-label="Nearest ${i+1}"><b>${i+1}</b></button>`);
      mk.getElement().addEventListener("click", e => { e.stopPropagation(); detail(d, true); });
      markers.push(mk);
    });
    if (state.fit) fit([state.home, ...state.near.map(d => d.pos)]);
    return;
  }
  if (!state.routes) return;
  const { usual, ours } = state.routes;
  if (usual?.length){ data(map, "near", FC([line([state.home, ...usual.map(d => d.pos)])])); map.setPaintProperty("near", "line-opacity", .85); }
  ours.forEach((route, r) => {
    data(map, "plan" + r, FC([line([state.home, ...route.map(d => d.pos)])]));
    grow(map, "plan" + r, r ? C.plan2 : C.plan, 1100 + r*200);
    route.forEach((d, i) => {
      const mk = pin(map, d.pos, `<button class="stop" style="--c:${r ? C.plan2 : C.plan};--d:${300 + i*140 + r*100}ms" aria-label="Helper ${r+1}, stop ${i+1}"><b>${i+1}</b></button>`);
      mk.getElement().addEventListener("click", e => { e.stopPropagation(); detail(d, true); });
      markers.push(mk);
    });
  });
  if (state.fit) fit([state.home, ...(usual || []).map(d => d.pos), ...ours.flat().map(d => d.pos)]);
}
function fit(pts){
  state.fit = false;
  const b = pts.reduce((b, p) => b.extend(ll(p)), new maplibregl.LngLatBounds(ll(pts[0]), ll(pts[0])));
  const bottom = state.near ? 60 : innerWidth > 900 ? 170 : 210;
  map.fitBounds(b, { padding:{ top:70, left:60, right:70, bottom }, maxZoom:16.6, duration:ms(1400), pitch:map.getPitch(), bearing:map.getBearing() });
}

/* ---------- data ---------- */
async function devicesFor(){
  const c = CENTRE[state.area], close = d => Math.abs(d.lat-c[0]) < .35 && Math.abs(d.lon-c[1]) < .45;
  const mine = read().filter(r => r.kind === state.item && close(r)).map((r,i) => ({id:"f"+i, lat:r.lat, lon:r.lon, hours:r.hours, where:r.where, field:r.reach}));
  if (state.item === "aed") return merge((cache[state.area] ||= await load("area_" + state.area)).devices, mine);
  if (PLACES[state.item]) return merge((places[state.area] || []).filter(d => d.kind === state.item).map(d => ({lat:d.lat, lon:d.lon, hours:d.hours, where:d.name})), mine);
  const world = cache.items ||= await load("items").catch(() => []);
  return merge(world.filter(d => d.kind === state.item && close(d)).map(d => ({lat:d.lat, lon:d.lon, hours:d.hours, where:d.name})), mine);
}

/** Right-hand panel: one record, its estimate in words, and where the record came from. */
function detail(d, fly){
  state.picked = d;
  if (!d){ sel.innerHTML = `<h2>Selected equipment</h2><p class="empty" style="margin-top:10px">Click a point on the map to see its record.</p>`; return; }
  const p = PLACES[state.item]?.list ? null : chance(d);
  const pill = p === null ? "" : p >= .8 ? `<span class="pill ok">Likely reachable · ${Math.round(p*100)}%</span>` : p >= .4 ? `<span class="pill warn">Uncertain · ${Math.round(p*100)}%</span>` : `<span class="pill bad">Likely locked · ${Math.round(p*100)}%</span>`;
  const access = d.field ? "Field-observed by your team" : d.hours ? "Reported on the map record" : "Unknown: no hours listed";
  const away = state.home ? `about ${metres(state.home, [d.lat,d.lon])} m in a straight line, ${Math.round(seconds(state.home, [d.lat,d.lon]))} s at a run (estimate)` : "Set where help is needed to see distance";
  const osm = d.id && !String(d.id).startsWith("f") ? `<a href="https://www.openstreetmap.org/node/${encodeURIComponent(d.id)}">OpenStreetMap node</a>` : d.field ? "Your field check (this browser)" : "OpenStreetMap";
  const go = state.home ? `https://www.openstreetmap.org/directions?engine=fossgis_osrm_foot&route=${state.home[0].toFixed(5)}%2C${state.home[1].toFixed(5)}%3B${d.lat.toFixed(5)}%2C${d.lon.toFixed(5)}` : null;
  sel.innerHTML = `<div class="swap"><h2>Selected equipment</h2>
    <div class="selhead" style="margin-top:12px">${icon(state.item, 34)}<span>${ITEMS[state.item].name}</span></div>
    <div style="margin-top:12px">${pill}</div>
    <ul class="facts" style="margin-top:16px">
      <li>${I.pin}<span>${d.where ? esc(d.where) : "<span class='muted'>The record gives no description</span>"}</span></li>
      <li>${I.clock}<span>${d.hours ? esc(d.hours) : "<span class='muted'>No hours listed</span>"}</span></li>
      <li>${I.walk}<span>${away}</span></li>
    </ul>
    ${go ? `<a class="btn wide" style="margin-top:16px" href="${go}" target="_blank" rel="noopener">Walking directions ${I.out}</a><p class="small" style="margin-top:6px">Opens OpenStreetMap, for a second person. If you are alone, stay, call 911 and start CPR.</p>` : ""}
    <h3 style="margin-top:22px">Data and verification</h3>
    <dl class="dv" style="margin-top:10px"><dt>Source</dt><dd>${osm}</dd><dt>Access</dt><dd>${access}</dd><dt>Verified</dt><dd>${d.field ? "Checked by your team" : "Not verified by this project"}</dd><dt>Status</dt><dd>Not live. ${p === null ? "" : "The percentage is our estimate."}</dd></dl></div>`;
  if (fly && map) map.easeTo({ center: ll([d.lat, d.lon]), duration: ms(700) });
}

async function open(){
  out.innerHTML = ""; compare.hidden = true; state.routes = null; state.near = null;
  sel.innerHTML = `<h2>Selected equipment</h2><div class="skeleton" style="margin-top:14px"></div><div class="skeleton short"></div><div class="skeleton"></div>`;
  let list;
  try { list = await devicesFor(); } catch { sel.innerHTML = `<h2>Selected equipment</h2><p class="empty" style="margin-top:10px">Records for this area did not load. Run the site through a local server and check your connection.</p>`; return; }
  state.data = list; state.home = null;
  const centre = CENTRE[state.area];
  map?.jumpTo({ center: ll(centre), zoom: state.area === "inland" ? 12 : PLACES[state.item] ? 14 : state.item !== "aed" ? 12 : 15 });
  if (!list.length){
    drawMap();
    document.body.classList.toggle("listing", !!PLACES[state.item]?.list);
    const name = ITEMS[state.item].name.toLowerCase();
    sel.innerHTML = `<h2>Selected equipment</h2><div class="emptystate" style="margin-top:12px"><p style="font:700 34px var(--body);color:var(--ink)">0</p><p><b>${name} locations known here.</b> That does not mean there are none. Public maps list very few of these.</p><p style="margin-top:10px"><a href="field.html">Add checked ones on Field check</a></p></div>`;
    return;
  }
  place(centre, true);
}

function place(home, fit){ state.home = home; state.fit = !!fit; update(); }

const NOTES = {
  er:"For a serious emergency call 911 and let the dispatcher decide. Do not drive yourself.",
  pharmacy:"A map point does not show what a pharmacy stocks or whether it is open now. Call before you go.",
  phone:"Check that the phone works before you rely on it."};
function nearby(){
  compare.hidden = true; state.routes = null;
  const list = state.near = nearest(state.home, state.data.map(d => ({...d, pos:[d.lat,d.lon]})), 5);
  detail(list[0]);
  out.innerHTML = `<p class="small" style="margin-top:4px"><b>${NOTES[state.item]}</b></p><h3 style="margin:16px 0 10px">Nearest mapped, by distance</h3><ol class="route">${list.map((d, i) =>
    `<li style="--c:${ITEMS[state.item].color}"><button class="rowbtn" data-n="${i}"><h4>${i+1}. about ${(metres(state.home, d.pos)/1000).toFixed(1)} km</h4>${esc(d.where || ITEMS[state.item].name)}<br><span class="small">${d.hours ? "Listed hours: " + esc(d.hours) : "No hours listed"}</span></button></li>`).join("")}</ol>`;
  drawMap();
}

function update(){
  document.body.classList.toggle("listing", !!PLACES[state.item]?.list);
  if (!state.home || !state.data) return;
  if (PLACES[state.item]?.list) return nearby();
  state.near = null;
  const devices = state.data.map(d => ({...d, pos:[d.lat,d.lon], p:chance(d)}));
  const usual = nearest(state.home, devices, DEPTH);
  // Two people running to the same devices arrive together, so they are no faster than one.
  const baseline = [usual];
  const ours = plan(state.home, devices, state.helpers);
  const a = score(state.home, baseline), b = score(state.home, ours), gain = a - b;
  state.routes = { usual, ours };
  compare.hidden = false;
  compare.innerHTML = `<span class="cl">Expected time to get one back</span>
    <div class="opt rec"><span style="color:${C.plan}">${I.walk}</span><div><b>Fastest Reach plan${state.helpers === 2 ? ", split" : ""}</b><span class="num" data-count="${b}">${mins(b)}</span></div></div>
    <div class="opt"><span style="color:${C.near}">${I.walk}</span><div><b>${state.helpers === 2 ? "Both to nearest" : "Nearest first"}</b><span class="num">${mins(a)}</span></div></div>
    <p class="note">${gain > 5 ? `<b>${Math.round(gain)} s sooner</b> on average, if the estimates are right.` : "Here nearest-first is just as good."} Lines are straight, not walking paths.</p>`;
  const thin = state.data.length < 10 ? `<p class="small"><b>Only ${state.data.length} ${state.data.length === 1 ? "place is" : "places are"} mapped in this area.</b> Real devices are probably missing. <a href="field.html">Add checked ones.</a></p>` : "";
  const colors = [C.plan, C.plan2];
  out.innerHTML = thin + ours.map((route, r) => `<h3 style="margin:18px 0 10px;color:${colors[r]}">Helper ${r+1} tries, in order</h3><ol class="route">${route.map((d,i) => {
      const [c,label] = kind(d);
      return `<li style="--c:${c}"><button class="rowbtn" data-r="${r}" data-i="${i}"><h4>${i+1}. ${Math.round(seconds(state.home,d.pos))} s away · ${Math.round(d.p*100)}% estimate</h4>${esc(label)}${d.where ? "<br><span class='small'>" + esc(d.where) + "</span>" : ""}</button></li>`;
    }).join("")}</ol>`).join("");
  detail(ours[0]?.[0] || usual[0]);
  drawMap();
}
out.addEventListener("click", e => {
  const b = e.target.closest(".rowbtn"); if (!b) return;
  if (b.dataset.n && state.near) detail(state.near[+b.dataset.n], true);
  else if (state.routes) detail(state.routes.ours[+b.dataset.r][+b.dataset.i], true);
});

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
$("go").addEventListener("click", () => { if (!state.data?.length) return; const c = map ? map.getCenter() : null; place(c ? [c.lat, c.lng] : CENTRE[state.area], true); });
