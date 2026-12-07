import { shell } from "./shell.js";
import { ALL as ITEMS } from "./icons.js";
import { read, write, clean, esc } from "./store.js";
shell("field.html");
document.querySelector("footer").style.display = "none";
const $ = id => document.getElementById(id);
const LABEL = {yes:"Reachable", staff:"Ask staff", locked:"Locked or closed", missing:"Not there"};
let rows = read(), spot = null, mark = null;
const map = window.L ? L.map("map").setView([34.0556,-117.1825], 15) : null;
if (map) L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {maxZoom:19, attribution:"© OpenStreetMap contributors"}).addTo(map);
const layer = map && L.layerGroup().addTo(map);
function draw(){
  const n = rows.length, ok = rows.filter(r => r.reach === "yes").length;
  $("summary").innerHTML = n ? `<div class="verdict"><div class="big">${ok}/${n}</div><p>records were reachable at the time they were checked.</p></div>` : `<p class="small">No records yet. This is where your team's own data begins.</p>`;
  $("list").innerHTML = rows.map((r,i) => `<li style="--c:${ITEMS[r.kind].color}"><h4>${ITEMS[r.kind].name}: ${LABEL[r.reach]}</h4><span class="small">${esc(r.where || "no description")} ${esc(r.hours)} · ${esc(r.checked)}</span><br><button class="link" data-i="${i}">Remove</button></li>`).reverse().join("");
  if (!map) return;
  layer.clearLayers();
  for (const r of rows) L.circleMarker([r.lat,r.lon], {radius:9, color:"#fff", weight:2, fillOpacity:1, fillColor:ITEMS[r.kind].color}).bindTooltip(`${ITEMS[r.kind].name}: ${LABEL[r.reach]}`).addTo(layer);
}
function choose(at){ spot = at; mark?.remove(); mark = L.marker(spot).addTo(map); $("spot").textContent = `Spot: ${spot.lat.toFixed(5)}, ${spot.lng.toFixed(5)}`; $("add").disabled = false; }
map?.on("click", e => choose(e.latlng));
$("form").addEventListener("submit", e => {
  e.preventDefault(); if (!spot) return;
  const r = clean({kind:$("kind").value, reach:$("reach").value, hours:$("hours").value, where:$("where").value, lat:spot.lat, lon:spot.lng, checked:new Date().toISOString().slice(0,16).replace("T"," ")});
  if (!r) return; rows.push(r); if (!write(rows)) $("spot").textContent = "This browser would not save. Export before leaving.";
  $("where").value = ""; $("hours").value = ""; draw(); $("list").firstElementChild?.classList.add("popin");
});
$("list").addEventListener("click", e => { const b = e.target.closest("button[data-i]"); if (!b) return; rows.splice(+b.dataset.i, 1); write(rows); draw(); });
$("export").onclick = () => {
  const data = {type:"FeatureCollection", features:rows.map(r => ({type:"Feature", geometry:{type:"Point", coordinates:[r.lon,r.lat]}, properties:{kind:r.kind, reach:r.reach, hours:r.hours, where:r.where, checked:r.checked}}))};
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(data,null,1)], {type:"application/geo+json"})); a.download = "field-check.geojson"; a.click(); URL.revokeObjectURL(a.href);
};
$("import").onchange = async e => {
  try { const d = JSON.parse(await e.target.files[0].text()); const add = (d.features||[]).map(f => clean({...f.properties, lon:f.geometry?.coordinates?.[0], lat:f.geometry?.coordinates?.[1]})).filter(Boolean); rows.push(...add); write(rows); draw(); if (add.length && map) map.setView([add[0].lat, add[0].lon], 15); }
  catch { $("spot").textContent = "That file could not be read."; }
};
draw();
// A link from the Improve page can pre-select the spot: field.html#lat,lon
const [lat, lon] = location.hash.slice(1).split(",").map(Number);
if (map && Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180){ map.setView([lat, lon], 17); choose(L.latLng(lat, lon)); }
