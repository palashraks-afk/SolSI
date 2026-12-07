// One map for every page: MapLibre GL (WebGL) with OpenFreeMap vector tiles.
// Zoom is continuous, so points and lines scale smoothly instead of jumping between levels.
// Tiles: OpenFreeMap, free with no key (openfreemap.org/tos). Data © OpenMapTiles, © OpenStreetMap contributors.
import { still } from "./shell.js";

const STYLE = "https://tiles.openfreemap.org/styles/positron";
export const ll = ([lat, lon]) => [lon, lat];
export const ms = n => still ? 0 : n;
export const FC = features => ({ type: "FeatureCollection", features });
export const point = (pos, props = {}) => ({ type: "Feature", properties: props, geometry: { type: "Point", coordinates: ll(pos) } });
export const line = (list, props = {}) => ({ type: "Feature", properties: props, geometry: { type: "LineString", coordinates: list.map(ll) } });

/** Shows a calm notice inside the map box when WebGL or the tiles are unavailable. */
function fail(el, why){
  el.classList.add("map-off");
  el.innerHTML = `<div class="map-note"><b>The map could not load.</b><span>${why} The panels still work.</span></div>`;
}

/**
 * Creates the map and resolves once its style is ready. Returns null if WebGL or the library is missing.
 * opts: center [lat, lon], zoom, pitch, buildings (adds 3D buildings from OpenMapTiles render_height).
 */
export function makeMap(el, { center, zoom = 14, pitch = 0, bearing = 0, buildings = true } = {}){
  if (!window.maplibregl){ fail(el, "The map library did not download."); return { map: null, ready: Promise.resolve(null) }; }
  let map;
  try {
    map = new maplibregl.Map({ container: el, style: STYLE, center: ll(center), zoom, pitch, bearing, maxPitch: 70,
      attributionControl: { compact: true }, fadeDuration: ms(250), dragRotate: true, touchPitch: true });
  } catch { fail(el, "This browser has WebGL turned off."); return { map: null, ready: Promise.resolve(null) }; }
  map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), "top-right");
  map.scrollZoom.setWheelZoomRate(1/300);
  const ready = new Promise(resolve => {
    let done = false;
    map.once("load", () => {
      done = true;
      tone(map);
      if (buildings) addBuildings(map);
      resolve(map);
    });
    map.on("error", e => { if (!done && /style|Failed to fetch|NetworkError/i.test(String(e?.error?.message))){ done = true; fail(el, "The map tiles did not download. Check the connection."); resolve(null); } });
  });
  return { map, ready };
}

/** Warmer water and parks, quieter labels, in line with the site's palette. */
function tone(map){
  const set = (id, prop, v) => { if (map.getLayer(id)) try { map.setPaintProperty(id, prop, v); } catch {} };
  set("background", "background-color", "#F4F1EA");
  set("water", "fill-color", "#CFE1E3");
  set("park", "fill-color", "#E3EBDD");
  for (const l of map.getStyle().layers) if (l.type === "symbol") set(l.id, "text-color", "#6B7280");
}

function addBuildings(map){
  if (!map.getSource("openmaptiles")) return;
  const first = map.getStyle().layers.find(l => l.type === "symbol")?.id;
  map.addLayer({ id: "buildings-3d", type: "fill-extrusion", source: "openmaptiles", "source-layer": "building", minzoom: 14,
    paint: {
      "fill-extrusion-color": ["interpolate", ["linear"], ["coalesce", ["get", "render_height"], 6], 0, "#ECE7DD", 40, "#DED7CA"],
      "fill-extrusion-height": ["interpolate", ["linear"], ["zoom"], 14, 0, 15.2, ["coalesce", ["get", "render_height"], 6]],
      "fill-extrusion-base": ["coalesce", ["get", "render_min_height"], 0],
      "fill-extrusion-opacity": .88, "fill-extrusion-vertical-gradient": true
    } }, first);
}

/** A 3D / 2D button that tilts the camera. */
export function tiltButton(map, on){
  const box = document.createElement("div");
  box.className = "maplibregl-ctrl maplibregl-ctrl-group";
  box.innerHTML = `<button type="button" class="tilt" aria-pressed="${on}" title="Tilt the map">${on ? "2D" : "3D"}</button>`;
  const b = box.firstElementChild;
  const label = up => { b.textContent = up ? "2D" : "3D"; b.setAttribute("aria-pressed", String(up)); };
  b.onclick = () => {
    const up = map.getPitch() < 10;
    map.easeTo({ pitch: up ? 55 : 0, bearing: up ? -18 : 0, duration: ms(900) });
    label(up);
  };
  // Keep the label right when the camera is tilted some other way (drag, another control).
  map.on("pitchend", () => label(map.getPitch() >= 10));
  map.addControl({ onAdd: () => box, onRemove: () => box.remove() }, "top-right");
}

/** A pin that follows the map. html goes inside a wrapper so CSS can animate it. */
export function pin(map, pos, html, anchor = "bottom"){
  const el = document.createElement("div");
  el.className = "pin-wrap"; el.innerHTML = html;
  return new maplibregl.Marker({ element: el, anchor }).setLngLat(ll(pos)).addTo(map);
}

/** Grows a line from start to end by animating a gradient along it (source needs lineMetrics). */
export function grow(map, layer, color, duration = 900){
  const paint = t => t >= 1 ? ["interpolate", ["linear"], ["line-progress"], 0, color, 1, color]
    : ["step", ["line-progress"], color, Math.max(.0001, t), "rgba(0,0,0,0)"];
  if (!duration || still){ map.setPaintProperty(layer, "line-gradient", paint(1)); return; }
  const start = performance.now();
  const tick = now => {
    if (!map.getLayer(layer)) return;
    const t = Math.min(1, (now - start) / duration), e = 1 - Math.pow(1 - t, 3);
    map.setPaintProperty(layer, "line-gradient", paint(e));
    if (t < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

/** Small hover label for a circle layer. */
export function hoverLabel(map, layer, text){
  const pop = new maplibregl.Popup({ closeButton: false, closeOnClick: false, offset: 10, className: "tip" });
  map.on("mouseenter", layer, e => { map.getCanvas().style.cursor = "pointer"; pop.setLngLat(e.features[0].geometry.coordinates).setHTML(text(e.features[0].properties)).addTo(map); });
  map.on("mouseleave", layer, () => { map.getCanvas().style.cursor = ""; pop.remove(); });
}

/** Sets a GeoJSON source's data, adding the source the first time. */
export function data(map, id, fc, extra = {}){
  const s = map.getSource(id);
  if (s) s.setData(fc); else map.addSource(id, { type: "geojson", data: fc, ...extra });
}
