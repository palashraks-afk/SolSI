import { shell } from "./shell.js";
import { ALL as ITEMS } from "./icons.js";
import { read, write, clean, esc } from "./store.js";
import { coordinateInput } from "./us-location.js";
import { makeMap, basemapControl, hoverLabel, data, FC, point, pin, ll, ms } from "./map.js";
shell("field.html");
document.querySelector("footer").style.display = "none";
const $ = id => document.getElementById(id);
const LABEL = {yes:"Reachable", staff:"Ask staff", locked:"Locked or closed", missing:"Not there"};
let rows = read(), spot = null, mark = null;
let locationRequest = 0;
const { map, ready } = makeMap($("map"), { center: [34.0556,-117.1825], zoom: 15, raster: true });
let live = false;
ready.then(m => {
  if (!m) return;
  basemapControl(m);
  data(m, "rows", FC([]));
  m.addLayer({ id:"rows", type:"circle", source:"rows", paint:{ "circle-color":["get","c"], "circle-stroke-color":"#fff",
    "circle-radius":["interpolate",["exponential",1.5],["zoom"],11,3,15,7,18,12], "circle-stroke-width":2 } });
  hoverLabel(m, "rows", p => esc(p.label));
  m.on("click", e => choose(e.lngLat));
  live = true; $("spot-centre").hidden = false; draw();
  if (spot) { m.jumpTo({ center: [spot.lng, spot.lat], zoom: 17 }); drawSpot(); }
});
function draw(){
  const n = rows.length, ok = rows.filter(r => r.reach === "yes").length;
  $("summary").innerHTML = n ? `<div class="verdict"><div class="big">${ok}/${n}</div><p>records were reachable at the time they were checked.</p></div>` : `<p class="small">No records yet. This is where your team's own data begins.</p>`;
  $("list").innerHTML = rows.map((r,i) => `<li style="--c:${ITEMS[r.kind].color}"><h4>${ITEMS[r.kind].name}: ${LABEL[r.reach]}</h4><span class="small">${esc(r.where || "no description")} ${esc(r.hours)} · ${esc(r.checked)}</span><br><button type="button" class="link" data-i="${i}">Remove</button></li>`).reverse().join("");
  if (live) data(map, "rows", FC(rows.map(r => point([r.lat, r.lon], { c: ITEMS[r.kind].color, label: `${ITEMS[r.kind].name}: ${LABEL[r.reach]}` }))));
}
function drawSpot() {
  mark?.remove();
  if (live) mark = pin(map, [spot.lat, spot.lng], '<span class="stop" style="--c:#0F766E;--d:0ms"><b>+</b></span>');
}
function choose(at, how = "") {
  locationRequest += 1;
  spot = { lat: at.lat, lng: Math.abs(at.lng) <= 180 ? at.lng : ((at.lng + 180) % 360 + 360) % 360 - 180 };
  drawSpot();
  $("spot").textContent = `Spot${how}: ${spot.lat.toFixed(5)}, ${spot.lng.toFixed(5)}`;
  $("add").disabled = false;
}
// Ways to choose the spot without clicking the map (keyboard, screen readers, or no map at all).
function setTyped(){
  const point = coordinateInput($("spot-typed").value);
  if (!point) { $("spot").textContent = "Type latitude then longitude, for example 34.05560, -117.18250."; return; }
  choose({ lat: point[0], lng: point[1] }, " (typed)");
  if (live) map.easeTo({ center: ll(point), zoom: Math.max(map.getZoom(), 16), duration: ms(700) });
}
$("spot-set").addEventListener("click", setTyped);
$("spot-typed").addEventListener("keydown", e => { if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); setTyped(); } });
$("spot-centre").addEventListener("click", () => { if (live) { const c = map.getCenter(); choose({ lat: c.lat, lng: c.lng }, " (map centre)"); } });
$("spot-here").addEventListener("click", () => {
  if (!navigator.geolocation) { $("spot").textContent = "Location is unavailable in this browser. Type coordinates or tap the map."; return; }
  const request = ++locationRequest;
  $("add").disabled = true;
  $("spot").textContent = "Waiting for your browser to share your location…";
  navigator.geolocation.getCurrentPosition(({ coords }) => {
    if (request !== locationRequest) return;
    choose({ lat: coords.latitude, lng: coords.longitude }, coords.accuracy > 50 ? ` (your location, within about ${Math.round(coords.accuracy)} m)` : " (your location)");
    if (live) map.easeTo({ center: ll([coords.latitude, coords.longitude]), zoom: 17, duration: ms(700) });
  }, error => {
    if (request !== locationRequest) return;
    $("add").disabled = !spot;
    $("spot").textContent = error.code === 1 ? "Location permission was denied. Type coordinates or tap the map." : "Your location could not be found. Type coordinates or tap the map.";
  }, { enableHighAccuracy: true, timeout: 15_000, maximumAge: 0 });
});
$("form").addEventListener("submit", e => {
  e.preventDefault(); if (!spot) return;
  const r = clean({kind:$("kind").value, reach:$("reach").value, hours:$("hours").value, where:$("where").value, lat:spot.lat, lon:spot.lng, checked:new Date().toISOString().slice(0,16).replace("T"," ")});
  if (!r) return; rows.push(r); if (!write(rows)) $("spot").textContent = "This browser would not save. Export before leaving.";
  $("where").value = ""; $("hours").value = ""; draw();
});
$("list").addEventListener("click", event => {
  const button = event.target.closest("button[data-i]");
  if (!button || !window.confirm("Remove this field observation from this browser?")) return;
  const remaining = rows.filter((_, index) => index !== Number(button.dataset.i));
  if (!write(remaining)) {
    $("field-status").textContent = "The browser could not remove this observation.";
    return;
  }
  rows = remaining;
  draw();
  $("field-status").textContent = "Field observation removed.";
  $("field-status").focus();
});
$("export").onclick = () => {
  const data = {type:"FeatureCollection", features:rows.map(r => ({type:"Feature", geometry:{type:"Point", coordinates:[r.lon,r.lat]}, properties:{kind:r.kind, reach:r.reach, hours:r.hours, where:r.where, checked:r.checked}}))};
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(data,null,1)], {type:"application/geo+json"})); a.download = "field-check.geojson"; a.click(); URL.revokeObjectURL(a.href);
};
$("import").onchange = async event => {
  const file = event.target.files[0];
  if (!file) return;
  event.target.value = "";
  try {
    const data = JSON.parse(await file.text());
    if (data.type !== "FeatureCollection" || !Array.isArray(data.features)) throw new Error("Invalid GeoJSON");
    const add = data.features.map(feature => clean({
      ...feature?.properties, lon: feature?.geometry?.coordinates?.[0], lat: feature?.geometry?.coordinates?.[1],
    })).filter(Boolean);
    if (!add.length) {
      $("field-status").textContent = "No valid field observations were found in the file.";
      return;
    }
    rows.push(...add);
    $("field-status").textContent = write(rows)
      ? `Imported ${add.length} of ${data.features.length} observations.`
      : "This browser could not save the imported observations. Export them before leaving.";
    draw();
    if (map) map.flyTo({ center: ll([add[0].lat, add[0].lon]), zoom: 15, duration: ms(1200) });
  } catch {
    $("field-status").textContent = "That file could not be read as a GeoJSON field export.";
  }
};
draw();
// A link from the Improve page can pre-select the spot: field.html#lat,lon
const linkedPoint = coordinateInput(location.hash.slice(1));
if (linkedPoint) choose({ lat: linkedPoint[0], lng: linkedPoint[1] }, " (from the link)");
