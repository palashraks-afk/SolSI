// One map for every page: MapLibre GL (WebGL) with OpenFreeMap vector tiles.
// Zoom is continuous, so points and lines scale smoothly instead of jumping between levels.
// Tiles: OpenFreeMap, free with no key (openfreemap.org/tos). Data © OpenMapTiles, © OpenStreetMap contributors.
import { still } from "./shell.js";
import { declutter } from "./declutter.js";

const STYLE = "https://tiles.openfreemap.org/styles/positron";
export const ll = ([lat, lon]) => [lon, lat];
export const ms = n => still ? 0 : n;
export const FC = features => ({ type: "FeatureCollection", features });
export const point = (pos, props = {}) => ({ type: "Feature", properties: props, geometry: { type: "Point", coordinates: ll(pos) } });
export const line = (list, props = {}) => ({ type: "Feature", properties: props, geometry: { type: "LineString", coordinates: list.map(ll) } });

const LAND = "./data/map-land.json";
const LAND_CREDIT = "Natural Earth · U.S. Census Bureau";
const STREET_CREDIT = '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>';
const SATELLITE_CREDIT = '<a href="https://www.usgs.gov/programs/national-geospatial-program/national-map">USGS The National Map</a>';

const USGS = "https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/{z}/{y}/{x}";
// The tile cache stops at zoom 16 (about 2 m a pixel). Closer in, ask for the aerial photos themselves.
const NAIP = "https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPPlus/ImageServer/exportImage?bbox={bbox-epsg-3857}&bboxSR=3857&imageSR=3857&size=512,512&format=jpgpng&f=image";
const SEA = { map: "#b4dbe9", satellite: "#16263a" };

function localStyle(localOnly = false) {
  return {
    version: 8,
    sources: {
      land: { type: "geojson", data: LAND, attribution: LAND_CREDIT },
      street: { type: "raster", tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"], tileSize: 256, maxzoom: 19, attribution: STREET_CREDIT },
      satellite: { type: "raster", tiles: [USGS], tileSize: 256, maxzoom: 16, attribution: SATELLITE_CREDIT },
      // Zoomed out, the detailed tiles paint the sea in dark blocks. The coarse ones are seamless, so they
      // show alone up to zoom 10.5 and fill the holes beyond the coast after that.
      "satellite-base": { type: "raster", tiles: [USGS], tileSize: 256, maxzoom: 8 },
      "satellite-close": { type: "raster", tiles: [NAIP], tileSize: 256, minzoom: 16, maxzoom: 19 },
    },
    layers: [
      { id: "overview-water", type: "background", paint: { "background-color": "#b4dbe9" } },
      { id: "overview-land", type: "fill", source: "land", filter: ["!", ["has", "state"]],
        paint: { "fill-color": "#dfebc9", "fill-outline-color": "#8ca69a" } },
      { id: "overview-states", type: "fill", source: "land", filter: ["has", "state"],
        paint: { "fill-color": "#e8e6bc", "fill-outline-color": "#97a88a" } },
      { id: "basemap-street", type: "raster", source: "street", layout: { visibility: localOnly ? "none" : "visible" } },
      { id: "basemap-satellite-base", type: "raster", source: "satellite-base", layout: { visibility: "none" } },
      { id: "basemap-satellite", type: "raster", source: "satellite", minzoom: 10.5, layout: { visibility: "none" } },
      { id: "basemap-satellite-close", type: "raster", source: "satellite-close", minzoom: 16.5, layout: { visibility: "none" } },
    ],
  };
}

/** Draw a local geography overview for browsers without WebGL. */
function fail(el, why) {
  el.classList.add("map-off");
  el.style.backgroundColor = "#b4dbe9";
  el.innerHTML = `<canvas aria-hidden="true" width="900" height="450" class="map-overview"></canvas>
    <div class="map-note"><b>Interactive map unavailable</b><span>${why} Search and results are still available.</span></div>`;
  const canvas = el.querySelector("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  fetch(LAND).then(response => response.json()).then(({ features }) => {
    ctx.fillStyle = "#dfebc9";
    ctx.strokeStyle = "#8ca69a";
    for (const feature of features) {
      const g = feature.geometry;
      const polygons = g.type === "Polygon" ? [g.coordinates] : g.coordinates;
      for (const polygon of polygons) {
        ctx.beginPath();
        for (const ring of polygon) {
          ring.forEach(([lon, lat], index) => {
            const x = (lon + 180) * 2.5, y = (90 - lat) * 2.5;
            if (index === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
          });
          ctx.closePath();
        }
        ctx.fill("evenodd");
        ctx.stroke();
      }
    }
  }).catch(() => {});
}

export function makeMap(el, { center, zoom = 14, pitch = 0, bearing = 0, buildings = true, raster = false } = {}) {
  if (!window.maplibregl) {
    fail(el, "The map library could not load.");
    return { map: null, ready: Promise.resolve(null) };
  }
  let map;
  try {
    map = new maplibregl.Map({
      container: el, style: raster ? localStyle(true) : STYLE, center: ll(center), zoom, pitch, bearing, maxPitch: 70,
      attributionControl: { compact: true }, fadeDuration: ms(250), dragRotate: true, touchPitch: true,
    });
  } catch {
    fail(el, "This browser could not start WebGL.");
    return { map: null, ready: Promise.resolve(null) };
  }
  map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), "top-right");
  map.scrollZoom.setWheelZoomRate(1 / 300);
  const ready = new Promise(resolve => {
    let settled = false, fallback = raster, timer;
    const finish = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (!fallback) {
        tone(map);
        if (buildings) addBuildings(map);
      }
      resolve(map);
    };
    const useFallback = () => {
      if (fallback || settled) return;
      fallback = true;
      map.setStyle(localStyle());
    };
    map.on("style.load", finish);
    map.on("error", event => {
      if (!settled && /style|Failed to fetch|NetworkError|403/i.test(String(event?.error?.message))) useFallback();
    });
    if (!raster) timer = setTimeout(useFallback, 3500);
  });
  return { map, ready };
}

export function basemapControl(map) {
  if (!map.getLayer("basemap-street")) return;
  const box = document.createElement("div");
  box.className = "maplibregl-ctrl maplibregl-ctrl-group basemap-control";
  const select = document.createElement("select");
  select.setAttribute("aria-label", "Map detail. Online maps share the viewed area with the tile provider.");
  select.append(new Option("Local overview", "local"), new Option("Online streets (OSM)", "street"),
    new Option("Online imagery (USGS)", "satellite"));
  const show = (id, on) => map.setLayoutProperty(id, "visibility", on ? "visible" : "none");
  // Buildings stand up only on an online map and only when the camera is tilted.
  const buildings = () => {
    const on = select.value !== "local" && map.getPitch() >= 10;
    if (on && !map.getLayer("buildings-3d")) {
      if (!map.getSource("openmaptiles")) map.addSource("openmaptiles", { type: "vector", url: "https://tiles.openfreemap.org/planet" });
      // Keep them under the page's own dots and lines.
      const above = map.getStyle().layers.find(l => !/^(basemap|overview)-/.test(l.id))?.id;
      addBuildings(map, above);
    }
    if (map.getLayer("buildings-3d")) show("buildings-3d", on);
  };
  const apply = () => {
    const satellite = select.value === "satellite";
    show("basemap-street", select.value === "street");
    for (const id of ["basemap-satellite-base", "basemap-satellite", "basemap-satellite-close"]) show(id, satellite);
    // The coarse state outlines overshoot the coast and would show beside the photos.
    for (const id of ["overview-land", "overview-states"]) show(id, !satellite);
    map.setPaintProperty("overview-water", "background-color", satellite ? SEA.satellite : SEA.map);
    buildings();
    // Pages can restyle their own layers for imagery (for example stronger outlines on dots).
    map.fire("basemap", { satellite });
  };
  select.value = "street";
  select.addEventListener("change", apply);
  map.on("pitchend", buildings);
  apply();
  box.append(select);
  map.addControl({ onAdd: () => box, onRemove: () => box.remove() }, "top-right");
}

/** Warmer water and parks, quieter labels, in line with the site's palette. */
function tone(map){
  const set = (id, prop, v) => { if (map.getLayer(id)) try { map.setPaintProperty(id, prop, v); } catch {} };
  set("background", "background-color", "#F4F1EA");
  set("water", "fill-color", "#CFE1E3");
  set("park", "fill-color", "#E3EBDD");
  for (const l of map.getStyle().layers) if (l.type === "symbol") set(l.id, "text-color", "#6B7280");
}

function addBuildings(map, before){
  if (!map.getSource("openmaptiles")) return;
  const first = before ?? map.getStyle().layers.find(l => l.type === "symbol")?.id;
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

/** Ranked pins, best first: the best stays on top, and a pin that would cover a better one hides until you zoom in. Returns a function that stops it. */
export function rankPins(map, list, gap = 26){
  list.forEach((m, i) => { m.getElement().style.zIndex = String(list.length - i); });
  const update = () => {
    const shown = declutter(list.map(m => map.project(m.getLngLat())), gap);
    list.forEach((m, i) => { m.getElement().style.visibility = shown[i] ? "" : "hidden"; });
  };
  update();
  map.on("move", update);
  return () => map.off("move", update);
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
