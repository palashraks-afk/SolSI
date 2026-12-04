import { shell, load } from "./shell.js";
import { plan, nearest, score, seconds, DEPTH } from "./route.js";
shell("find.html");
document.querySelector("footer").style.display = "none";

const AREAS = ["zrh","cph","inland"], out = document.getElementById("out"), select = document.getElementById("area");
const state = { time:"night", helpers:1, home:null, data:null };
const map = window.L ? L.map("map", {preferCanvas:true}) : null;
if (map) L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {maxZoom:19, attribution:"© OpenStreetMap contributors"}).addTo(map);
const dots = map && L.layerGroup().addTo(map), lines = map && L.layerGroup().addTo(map);
const CENTRE = { zrh:[47.3769,8.5417], cph:[55.6761,12.5683], inland:[34.0556,-117.1825] };
const cache = {};

function chance(d){
  if (state.time === "night") return d.hours === "24/7" ? .97 : d.hours ? .05 : Math.min(.97, Math.max(.03, d.p247));
  return d.hours === "24/7" ? .97 : .85;
}
const kind = d => d.hours === "24/7" ? ["#0F7A55","Listed 24/7"] : d.hours ? ["#7D838A","Limited hours: " + d.hours] : ["#C98A0B","No hours listed"];
const esc = s => String(s).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const mins = s => s >= 719 ? "12+ min" : `${Math.floor(s/60)}:${String(Math.round(s%60)).padStart(2,"0")}`;

async function open(key){
  out.innerHTML = `<p class="small">Loading…</p>`;
  try { state.data = cache[key] ||= await load("area_" + key); }
  catch { out.innerHTML = `<p>This area's records have not been downloaded yet.</p>`; return; }
  state.home = null;
  if (map){ dots.clearLayers(); lines.clearLayers(); map.setView(CENTRE[key], key === "inland" ? 11 : 15); }
  if (map) for (const d of state.data.devices){
    const [c, label] = kind(d);
    L.circleMarker([d.lat,d.lon], {radius:6, color:"#fff", weight:1.5, fillColor:c, fillOpacity:1})
      .bindTooltip(`${esc(label)}${d.where ? "<br>" + esc(d.where) : ""}`).on("click", e => { L.DomEvent.stopPropagation(e); place([d.lat+.0012, d.lon+.0012]); }).addTo(dots);
  }
  if (state.data.devices.length < 2){
    out.innerHTML = `<div class="verdict"><div class="big">${state.data.devices.length}</div><p><b>device${state.data.devices.length === 1 ? "" : "s"} mapped in this OpenStreetMap area.</b> That does not mean there are none. It means a public map cannot point you to them. Verifying and adding them with permission is part of this project.</p></div>`;
    return;
  }
  place(CENTRE[key]);
}

function place(home){ state.home = home; update(); }

function update(){
  if (!state.home || !state.data) return;
  const devices = state.data.devices.map(d => ({...d, pos:[d.lat,d.lon], p:chance(d)}));
  const usual = nearest(state.home, devices, DEPTH);
  const baseline = state.helpers === 1 ? [usual] : [usual, usual];
  const ours = plan(state.home, devices, state.helpers);
  const a = score(state.home, baseline), b = score(state.home, ours), gain = a - b;
  const colors = ["#E4432D","#2456C9"];
  out.innerHTML = `<div class="verdict">
      <p class="eyebrow">Expected time until a device is back</p>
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
    L.polyline([state.home, ...route.map(d => d.pos)], {color:colors[r], weight:5, opacity:.85, dashArray:r ? "2 10" : null}).addTo(lines);
    route.forEach((d,i) => L.marker(d.pos, {interactive:false, icon:L.divIcon({className:"", iconSize:[22,22], html:`<div style="width:22px;height:22px;border-radius:50%;background:${colors[r]};color:#fff;font:600 12px/22px monospace;text-align:center;border:2px solid #fff">${i+1}</div>`})}).addTo(lines));
  });
}

for (const id of ["time","helpers"]) document.getElementById(id).addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return;
  for (const x of b.parentElement.children) x.setAttribute("aria-pressed", String(x === b));
  state[id] = id === "helpers" ? +b.dataset.v : b.dataset.v; update();
});
select.innerHTML = `<option value="zrh">Zurich, Switzerland</option><option value="cph">Copenhagen, Denmark</option><option value="inland">Inland Empire, California</option>`;
select.addEventListener("change", () => open(select.value));
if (map) map.on("click", e => place([e.latlng.lat, e.latlng.lng]));
open("zrh");
