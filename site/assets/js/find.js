// Find equipment. Data and search: ChatGPT's nationwide build (state snapshots, ZIP and city search,
// device location, pedestrian pilots). Map and layout: MapLibre with the shared visual reference.
// AED model demos use the world records from the reel-design branch (world.js).
import { shell, load } from "./shell.js";
import { ALL as ITEMS, ITEMS as CORE, PLACES, icon } from "./icons.js";
import { chance, merge } from "./chance.js";
import { read, esc } from "./store.js";
import { plan, nearest, score, seconds, DEPTH } from "./route.js";
import { createWalkGraph, metres, WALK_SPEED } from "./walk.js";
import { coordinateInput, findPlaces, nearbyResourceRows, statesNear } from "./us-location.js";
import { LAW, CONDITIONAL, POSSIBLE, leadLabel, nearbyFacilities } from "./facility-leads.js";
import { equipmentLinks } from "./assessment.js";
import { additionalJurisdiction, addListing, listingEvidence, listingVariants, NEARBY_RADIUS, rankListings } from "./directory-evidence.js";
import { CITIES, defibrillators } from "./world.js";
import { findEquipment } from "./aliases.js";
import { makeMap, basemapControl, pin, rankPins, grow, hoverLabel, data, FC, point, line, ll, ms } from "./map.js";

shell("find.html");
document.querySelector("footer").style.display = "none";

const $ = id => document.getElementById(id);
const out = $("out"), sel = $("sel"), compare = $("compare"), select = $("area");
const facilityMode = $("facility-mode"), facilityResults = $("facility-results");
const placeInput = $("us-place"), choiceList = $("location-choices"), choiceBox = $("location-options"), locationStatus = $("location-status");
const params = new URLSearchParams(location.search);
const requestedLeads = params.get("leads");
if (requestedLeads === "law" || requestedLeads === "all") facilityMode.value = requestedLeads;
const requestedItem = params.get("item");
const nearestLookup = params.get("near") === "1" && Object.hasOwn(ITEMS, requestedItem);
const fromHelp = params.get("from") === "help";
if (fromHelp) $("back-to-steps").hidden = false;
const lookupNames = { aed: "AED", naloxone: "naloxone", bleed: "bleeding-control kit", lifering: "life ring" };
const state = {
  time: "night", helpers: 1, home: null, data: null, graph: null, graphUnavailable: false,
  area: params.get("area") ?? "us", pinned: null, routes: null, ranked: null, shown: null, walkFrom: null, fit: false,
  item: Object.hasOwn(ITEMS, requestedItem) ? requestedItem : "aed",
};

/* ---------- areas ---------- */
const centres = {
  zrh: [47.3769, 8.5417], cph: [55.6761, 12.5683], london: [51.5155, -.12], seattle: [47.6097, -122.3331], inland: [34.0556, -117.1825],
  bham: [52.4796, -1.9026], wa: [47.6540, -122.1535], il: [40.4842, -88.9937],
};
const extraAreas = {
  bleed: [{ key: "bham", title: "Birmingham" }, { key: "london", title: "London" }],
  naloxone: [{ key: "wa", title: "Seattle area" }, { key: "il", title: "Central Illinois" }],
};
const country = { key: "us", label: "United States · choose a starting point", center: [39.5, -98.35] };
const locationRadius = NEARBY_RADIUS;
const cached = new Map();
let regionalIndex = [], legacyAreas = [], options = new Map();
let statePacks = new Map(), hospitalPacks = new Map(), stationPacks = new Map(), stateAliases = new Map();
let request = 0, locationsRequest = 0, facilityRequest = 0;
let facilityPins = [], facilityMetadata = null;
const leadColors = { [LAW]: "#6748A8", [CONDITIONAL]: "#407D89", [POSSIBLE]: "#525CB6" };
const externalNaloxone = `<p class="small">More naloxone sources ·
  <a href="https://www.arcgis.com/home/item.html?id=13903a78e86048ceb05e4c16ce1f58dc" target="_blank" rel="noopener">National ArcGIS directory (27,681 source rows)</a> ·
  <a href="https://nextdistro.org/naloxone" target="_blank" rel="noopener">NEXT Distro</a> ·
  <a href="https://www.arcgis.com/home/item.html?id=3880ec267a7049b5b876eb943e9bae57" target="_blank" rel="noopener">Wisconsin pharmacy locator</a>.
  Coverage and source dates vary. Call ahead to confirm stock and access.</p>`;
const californiaNaloxone = `<p class="small">Southern California sources ·
  <a href="http://publichealth.lacounty.gov/sapc/public/overdose-prevention.htm#accessing-naloxone" target="_blank" rel="noreferrer">Los Angeles County Public Health</a> ·
  <a href="https://www.arcgis.com/home/item.html?id=11b3e21849b94101b5f761a10282b83b" target="_blank" rel="noreferrer">San Diego County's published distribution map</a>.</p>`;

const notes = {
  er: "In a serious emergency, call 911 or your local emergency number and follow the dispatcher.",
  pharmacy: "Map records do not establish which medicines a pharmacy stocks. Call ahead.",
  phone: "Phone records do not establish that the phone works.",
  hospital: "Facility pins show hospitals reporting emergency services. They do not locate the emergency entrance.",
  station: "For fire or medical response, call 911. A station point does not establish walk-in services.",
};
const OFFLINE = "You seem to be offline. The map's records need a connection. In an emergency, call 911 and follow the dispatcher.";
const unreachable = fallback => navigator.onLine === false ? OFFLINE : fallback;
const fieldLabels = { yes: "reachable", staff: "staff needed", locked: "locked or closed", missing: "not found" };
const C = { ok: "#16A34A", warn: "#F59E0B", grey: "#64748B", plan: "#0F766E", plan2: "#7C3AED", near: "#DC2626" };
const MAX_DOTS = 4000, LISTED = 12;

function getData(path) {
  if (!cached.has(path)) cached.set(path, load(path).catch(error => { cached.delete(path); throw error; }));
  return cached.get(path);
}
function getRegion(entry) {
  return getData(`regions/${entry.path ?? entry.key}`);
}
function statePack(code, item) {
  if (item === "hospital") return hospitalPacks.get(code);
  if (item === "station") return stationPacks.get(code);
  return statePacks.get(code);
}

function fillAreas() {
  const statewide = [...statePacks.values()].map(area => {
    const pack = statePack(area.jurisdiction, state.item);
    return { ...area, pack, regional: true, label: `${area.title} · ${(pack?.counts[state.item] ?? 0).toLocaleString()} records` };
  });
  const global = regionalIndex
    .filter(area => !/^(us|hospital|station)-/.test(area.key))
    .filter(area => area.source_id === "osm" || (area.counts[state.item] ?? 0) > 0)
    .map(area => ({ ...area, pack: area, regional: true, label: `${area.title} (${(area.counts[state.item] ?? 0).toLocaleString()} records)` }));
  // AED model demos: every mapped defibrillator near each city, scored by the model (world.js).
  const demos = state.item === "aed" ? CITIES.map(([key, title, lat, lon]) => ({ key: "demo-" + key, title, center: [lat, lon], demo: true, regional: false, label: `${title} · model demo` })) : [];
  const world = ["bleed", "naloxone"].includes(state.item) ? [{ key: "world_items", title: "Worldwide", center: state.item === "bleed" ? centres.bham : centres.wa }] : [];
  const older = state.item === "aed" ? [] : [...world, ...legacyAreas, ...(extraAreas[state.item] ?? []).filter(a => !legacyAreas.some(l => l.key === a.key))]
    .map(area => ({ ...area, label: `${area.title} · earlier map extract`, center: area.center ?? centres[area.key], regional: false }));
  options = new Map([country, ...statewide, ...global, ...demos, ...older].map(area => [area.key, area]));
  if (!options.has(state.area)) state.area = options.has("demo-" + state.area) ? "demo-" + state.area : country.key;
  const groups = [["U.S. states and territories", statewide], ["Model demo: which one to try first", demos], ["Source snapshots", global], ["Earlier extracts", older]];
  select.replaceChildren(new Option(country.label, country.key), ...groups.filter(([, list]) => list.length).map(([label, list]) => {
    const group = document.createElement("optgroup");
    group.label = label;
    group.append(...list.map(area => new Option(area.label, area.key)));
    return group;
  }));
  select.value = state.area;
}

/* ---------- records ---------- */
const position = row => [row.lat, row.lon];
const restricted = row => ["conflicting", "restricted"].includes(listingEvidence(row).access);
function evidence(row) {
  const check = listingEvidence(row);
  if (check.access === "conflicting") return [C.grey, "Source records disagree · access unknown"];
  if (row.field) return [check.access === "field-reported" ? C.ok : C.grey, `Team observation at the time checked: ${fieldLabels[row.field]}`];
  if (check.access === "restricted") return [C.grey, `Restricted access: ${row.access}`];
  if (row.provider_listed) return [C.warn, "Listed naloxone provider · current stock unknown"];
  if (row.reported_equipment) return [C.warn, "Listed in a city equipment inventory · access unknown"];
  if (check.access === "source-reported-public") return [C.ok, "Source reports public access · confirm current hours"];
  if (row.hours === "24/7") return [C.warn, "Source lists 24/7 · current access unknown"];
  if (row.hours) return [C.grey, `Listed hours: ${row.hours}`];
  return [C.warn, row.access ? `Reported access: ${row.access} · hours unknown` : "Access and hours unknown"];
}
function placeNote(row) {
  return {
    feature_center: "Approximate feature centre", registry_point: "Registry point. Placement may be inside",
    facility_point: "Facility point. Entrance unknown", address_geocode: "Approximate address point. Entrance unknown",
    mapped_point: "Mapped point. Entrance unknown", archived_point: "Archived map point. Placement unverified",
  }[row.coordinate_kind] ?? "";
}
function sourceLink(url, label) {
  try { const uri = new URL(url); if (uri.protocol === "https:") return `<a href="${esc(uri.href)}" target="_blank" rel="noopener">${esc(label)}</a>`; } catch {}
  return esc(label);
}
function sourceNote(source) {
  if (!source) return `<p class="small">Records © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>, ODbL.</p>`;
  const asOf = source.extract_timestamp?.slice(0, 10) ?? source.fetched_on;
  return `<p class="small">${sourceLink(source.url, source.attribution)} · ${sourceLink(source.license_url, source.license)}${asOf ? ` · Snapshot ${esc(asOf)}` : ""}${source.extract_url ? ` · ${sourceLink(source.extract_url, "Source extract")}` : ""}${source.geometry_url ? ` · ${sourceLink(source.geometry_url, "Coordinate source")}` : ""}${source.geocoder_url ? ` · ${sourceLink(source.geocoder_url, "Address geocoder")}` : ""}${source.note ? `<br>${esc(source.note)}` : ""}</p>`;
}
function resourceIdentity(snapshot, row) {
  if (snapshot.source.id === "osm") return /^(node|way|relation)\/\d+$/.test(row.id) ? "osm:" + row.id : `archive:${row.id}`;
  return `${snapshot.source.id}:${row.id}`;
}

async function devicesFor(area, item, pinned) {
  const center = pinned?.point ?? area.center;
  const close = row => Math.abs(row.lat - center[0]) < .35 && Math.abs(row.lon - center[1]) < .45;
  const mine = read().filter(row => row.kind === item && close(row)).map((row, i) => ({ ...row, id: `field-${i}`, field: row.reach }));
  if (area.regional) {
    if (!area.pack) return { rows: mine, sources: [], sourceCount: 0, model: false };
    const snapshot = await getRegion(area.pack).catch(() => null);
    const byIdentity = new Map();
    const sources = [], related = [];
    if (snapshot) {
      const recordSource = { ...snapshot.source, refresh_status: area.pack.refresh?.status };
      sources.push(snapshot.source);
      for (const row of snapshot.records.filter(row => row.kind === item)) {
        addListing(byIdentity, resourceIdentity(snapshot, row), { ...row, recordSource });
      }
    }
    if (pinned && area.jurisdiction) for (const code of pinned.neighbors) {
      if (code === area.jurisdiction.toLowerCase()) continue;
      const pack = statePack(code.toUpperCase(), item);
      if (pack?.counts[item]) related.push({ key: pack.key, clip: true });
    }
    if (item === "aed" && (area.jurisdiction === "DC" || pinned?.neighbors.includes("dc")) && regionalIndex.some(r => r.key === "dc_registry")) related.push({ key: "dc_registry", clip: area.jurisdiction !== "DC" });
    if (area.jurisdiction) {
      const adjacent = new Set([area.jurisdiction, ...(pinned?.neighbors ?? []).map(code => code.toUpperCase())]);
      for (const entry of regionalIndex) {
        const jurisdiction = additionalJurisdiction(entry, Boolean(pinned));
        if (adjacent.has(jurisdiction) && entry.counts[item] && entry.key !== area.pack.key) {
          related.push({ key: entry.key, clip: Boolean(pinned) });
        }
      }
    }
    const packs = related.map(({ key }) => regionalIndex.find(entry => entry.key === key));
    const nearby = await Promise.allSettled(packs.map(getRegion));
    let missing = !snapshot;
    let stale = area.pack.refresh?.status === "stale";
    for (const [i, result] of nearby.entries()) {
      if (result.status === "rejected") { missing = true; continue; }
      const other = result.value, candidates = other.records.filter(row => row.kind === item);
      const rows = related[i].clip ? nearbyResourceRows(candidates, pinned.point, locationRadius) : candidates;
      if (rows.length) sources.push(other.source);
      const refreshStatus = packs[i].refresh?.status;
      stale ||= refreshStatus === "stale";
      const otherSource = { ...other.source, refresh_status: refreshStatus };
      for (const row of rows) addListing(byIdentity, resourceIdentity(other, row), {
        ...row, recordSource: otherSource,
      });
    }
    if (!snapshot && !nearby.some(result => result.status === "fulfilled") && !mine.length) {
      throw new Error("Regional snapshots unavailable");
    }
    const listings = listingVariants(byIdentity);
    return { rows: [...listings, ...mine], source: snapshot?.source, sources, sourceCount: listings.length, coverage: snapshot?.coverage, model: false, missing, stale };
  }
  if (area.demo) {
    const devices = await defibrillators(area.center);
    return { rows: merge(devices, mine), sourceCount: devices.length, model: true };
  }
  const path = ["bleed", "naloxone"].includes(item) ? "items" : "places";
  const rows = await getData(path);
  const records = (path === "items" ? rows.filter(row => area.key === "world_items" || close(row)) : rows[area.key] ?? []).filter(row => row.kind === item);
  return { rows: [...records, ...mine], sourceCount: records.length, model: false };
}

/* ---------- map ---------- */
const { map, ready } = makeMap($("map"), { center: country.center, zoom: 3.2, pitch: 0, bearing: 0, raster: true });
let markers = [];
let selectedListing = null;
let mapTilt = false;
const directionLine = "walking-preview";
let unrank = () => {};
const clearMarkers = () => { unrank(); unrank = () => {}; markers.forEach(m => m.remove()); markers = []; };
ready.then(m => {
  if (!m) return;
  basemapControl(m);
  const flat = $("map-flat"), tilted = $("map-tilt"), status = $("map-view-status");
  let basemap = "local";
  const syncStatus = () => {
    let message = "Flat map. Choose 3D to tilt the view.";
    if (mapTilt && basemap === "local") message = "Choose online streets or imagery for 3D buildings.";
    else if (mapTilt && m.getZoom() < 14) message = "Zoom in to see 3D buildings.";
    else if (mapTilt) {
      const visible = m.getLayer("buildings-3d") && m.queryRenderedFeatures({ layers: ["buildings-3d"] }).length;
      message = visible ? "Live 3D buildings visible." : "No 3D buildings visible in this view.";
    }
    if (status.textContent !== message) status.textContent = message;
  };
  function syncView() {
    flat.setAttribute("aria-pressed", String(!mapTilt));
    tilted.setAttribute("aria-pressed", String(mapTilt));
  }
  let tiltQueued = false;
  function applyView() {
    tiltQueued = false;
    const zoom = mapTilt && state.pinned && m.getZoom() >= 11 ? Math.max(m.getZoom(), 15) : m.getZoom();
    m.easeTo({ ...mapCamera(), zoom, duration: ms(650) });
    syncStatus();
  }
  function chooseView(use3d) {
    mapTilt = use3d;
    syncView();
    if (tiltQueued) return;
    // Preserve a location search's destination if the view changes while the map is flying there.
    if (m.isMoving()) {
      tiltQueued = true;
      m.once("moveend", applyView);
    } else applyView();
  }
  m.on("basemap", event => { basemap = event.mode; syncStatus(); });
  m.on("idle", syncStatus);
  flat.disabled = tilted.disabled = false;
  flat.addEventListener("click", () => chooseView(false));
  tilted.addEventListener("click", () => chooseView(true));
  m.on("pitchend", () => {
    if (tiltQueued) return;
    mapTilt = m.getPitch() >= 10;
    syncView();
    syncStatus();
  });
  data(m, "devices", FC([]));
  data(m, "facility-leads", FC([]));
  for (const id of ["near", "plan0", "plan1"]) data(m, id, FC([]), { lineMetrics: true });
  m.addLayer({ id: "near", type: "line", source: "near", layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": C.near, "line-width": ["interpolate", ["linear"], ["zoom"], 12, 2, 17, 4.5], "line-dasharray": [1.2, 1.8], "line-opacity": 0, "line-opacity-transition": { duration: ms(600) } } });
  for (const [id, c] of [["plan1", C.plan2], ["plan0", C.plan]]) {
    m.addLayer({ id: id + "-case", type: "line", source: id, layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": "#fff", "line-width": ["interpolate", ["linear"], ["zoom"], 12, 5, 17, 11], "line-opacity": .95 } });
    m.addLayer({ id, type: "line", source: id, layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-width": ["interpolate", ["linear"], ["zoom"], 12, 3, 17, 7], "line-gradient": ["interpolate", ["linear"], ["line-progress"], 0, c, 1, c] } });
  }
  data(m, directionLine, FC([]));
  const directionLayout = { "line-cap": "round", "line-join": "round" };
  m.addLayer({ id: directionLine + "-case", type: "line", source: directionLine, layout: directionLayout, paint: { "line-color": "#fff", "line-width": 8 } });
  m.addLayer({ id: directionLine, type: "line", source: directionLine, layout: directionLayout, paint: { "line-color": "#126b70", "line-width": 4.5 } });
  m.addLayer({ id: "devices", type: "circle", source: "devices", paint: {
    "circle-color": ["get", "c"], "circle-stroke-color": "#fff",
    "circle-radius": ["interpolate", ["exponential", 1.6], ["zoom"], 4, 1.4, 10, 2.4, 13, 3.6, 15, 5, 17, 8, 19, 12],
    "circle-stroke-width": ["interpolate", ["linear"], ["zoom"], 4, .2, 10, .6, 15, 1.5, 18, 2.5],
    "circle-opacity": 0, "circle-stroke-opacity": 0,
    "circle-opacity-transition": { duration: ms(500) }, "circle-stroke-opacity-transition": { duration: ms(500) } } }, "near");
  m.addLayer({ id: "facility-leads", type: "circle", source: "facility-leads", paint: {
    "circle-color": ["get", "color"], "circle-radius": 5,
    "circle-opacity": .8, "circle-stroke-color": "#fff", "circle-stroke-width": 1.8,
  } }, "devices");
  // On satellite imagery the dots need a thicker white outline to stand out from roofs and trees.
  const outline = ["interpolate", ["linear"], ["zoom"], 4, .2, 10, .6, 15, 1.5, 18, 2.5];
  const outlineOnImagery = ["interpolate", ["linear"], ["zoom"], 4, .8, 10, 1.4, 15, 2.4, 18, 3.5];
  m.on("basemap", ({ satellite }) => {
    m.setPaintProperty("devices", "circle-stroke-width", satellite ? outlineOnImagery : outline);
    m.setPaintProperty("facility-leads", "circle-stroke-width", satellite ? 2.6 : 1.8);
  });
  hoverLabel(m, "facility-leads", properties => `<b>${esc(properties.label)}</b><br>${esc(properties.name)}`);
  m.on("click", "facility-leads", event => {
    const lead = facilityPins[event.features?.[0]?.properties.index];
    if (lead) showFacility(lead);
  });
  hoverLabel(m, "devices", p => `<b>${esc(p.label)}</b>${p.where ? "<br>" + esc(p.where) : ""}`);
  m.on("click", "devices", e => { const row = state.shown?.[e.features[0].properties.i]; if (row) detail(row, true); });
  m.on("click", e => { if (!m.queryRenderedFeatures(e.point, { layers: ["devices", "facility-leads"] }).length) place([e.lngLat.lat, e.lngLat.lng]); });
  drawMap();
  drawDirections();
});

function mapCamera() {
  return { pitch: mapTilt ? 52 : 0, bearing: mapTilt ? -18 : 0 };
}

function fly(center, zoom) {
  if (!map) return;
  const far = map.getZoom() < 9 || zoom < 9;
  map.flyTo({ center: ll(center), zoom, ...mapCamera(), duration: ms(far ? 1800 : 1100) });
}
function fit(pts) {
  state.fit = false;
  if (!map || pts.length < 2) return;
  const b = pts.reduce((b, p) => b.extend(ll(p)), new maplibregl.LngLatBounds(ll(pts[0]), ll(pts[0])));
  const bottom = state.routes ? (innerWidth > 900 ? 170 : 210) : 60;
  map.fitBounds(b, { padding: { top: 70, left: 60, right: 70, bottom }, maxZoom: 16.4, duration: ms(1400), ...mapCamera() });
}

function drawMap() {
  if (!map?.getLayer?.("devices")) return;
  drawFacilityPins();
  const rows = state.shown || [];
  data(map, "devices", FC(rows.map((row, i) => { const [c, label] = evidence(row); return point(position(row), { c, label, where: row.name || row.where || "", i }); })));
  map.setPaintProperty("devices", "circle-opacity", 1); map.setPaintProperty("devices", "circle-stroke-opacity", 1);
  clearMarkers();
  for (const id of ["near", "plan0", "plan1"]) data(map, id, FC([]));
  map.setPaintProperty("near", "line-opacity", 0);
  if (!state.home) return;
  markers.push(pin(map, state.home, `<div class="me" title="Where help is needed (practice)"></div>`, "center"));
  if (state.ranked) {
    state.ranked.slice(0, LISTED).forEach(({ row }, i) => {
      const mk = pin(map, position(row), `<button class="stop" style="--c:${ITEMS[state.item].color};--d:${Math.min(i * 25, 150)}ms" aria-label="Listing ${i + 1}"><b>${i + 1}</b></button>`);
      mk.getElement().addEventListener("click", e => { e.stopPropagation(); detail(row, true); });
      markers.push(mk);
    });
    unrank = rankPins(map, markers.slice(1));
    if (state.fit) {
      const focusCount = nearestLookup && state.pinned ? 1 : 5;
      const nearby = state.pinned ? state.ranked.filter(entry => entry.direct <= 1300) : state.ranked;
      if (state.pinned && !nearby.length) {
        state.fit = false;
        fly(state.home, 15);
      } else {
        fit([state.home, ...nearby.slice(0, focusCount).map(({ row }) => position(row))]);
      }
    }
    return;
  }
  if (!state.routes) return;
  const { usual, ours } = state.routes;
  if (usual?.length) { data(map, "near", FC([line([state.home, ...usual.map(d => d.pos)])])); map.setPaintProperty("near", "line-opacity", .85); }
  ours.forEach((route, r) => {
    data(map, "plan" + r, FC([line([state.home, ...route.map(d => d.pos)])]));
    grow(map, "plan" + r, r ? C.plan2 : C.plan, 0);
    route.forEach((d, i) => {
      const mk = pin(map, d.pos, `<button class="stop" style="--c:${r ? C.plan2 : C.plan};--d:${Math.min(i * 25, 150)}ms" aria-label="Helper ${r + 1}, stop ${i + 1}"><b>${i + 1}</b></button>`);
      mk.getElement().addEventListener("click", e => { e.stopPropagation(); detail(d, true); });
      markers.push(mk);
    });
  });
  if (state.fit) fit([state.home, ...(usual || []).map(d => d.pos), ...ours.flat().map(d => d.pos)]);
}

/* ---------- panels ---------- */
const I = {
  pin: `<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6a2.5 2.5 0 0 1 0 5.5z"/></svg>`,
  clock: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>`,
  walk: `<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="13" cy="4" r="2"/><path d="M9.8 8.9 7 23h2.1l1.8-8 2.1 2v6h2v-7.5l-2.1-2 .6-3A7.3 7.3 0 0 0 19 13v-2c-1.9 0-3.5-1-4.3-2.4l-1-1.6c-.4-.6-1-1-1.7-1-.3 0-.5.1-.8.1L6 8.3V13h2V9.6l1.8-.7"/></svg>`,
  out: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8"/></svg>`,
};
const mins = s => { const w = Math.round(s); return w >= 720 ? "12+ min" : `${Math.floor(w / 60)}:${String(w % 60).padStart(2, "0")}`; };
const distanceText = m => m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(1)} km`;
const heading = `<h2>Selected equipment</h2>`;

function updateFinderHeading() {
  const name = lookupNames[state.item] ?? ITEMS[state.item].name.toLowerCase();
  const title = state.item === "aed" && !nearestLookup ? "AED map" : "Find " + name;
  $("finder-heading").textContent = title;
  document.title = title + " | Lifegrid";
  $("finder-intro").textContent = "Search by city, ZIP, coordinates or device location. Check the source and access before relying on a listing.";
  $("lookup-next").hidden = !nearestLookup;
}

function welcome() {
  if (nearestLookup) {
    sel.innerHTML = `${heading}<p class="empty">Nearby listings will appear after you choose a location.</p>`;
    return;
  }
  sel.innerHTML = `${heading}<div class="emptystate" style="margin-top:12px;text-align:left">
    <p style="font-weight:600;color:var(--ink)">Choose where help is needed.</p>
    <p style="margin-top:6px">Search a U.S. city or ZIP code, use your location, pick a state, or click the map.</p>
    <p style="margin-top:14px"><button class="btn wide" type="button" data-demo="demo-zrh">See the model demo in Zurich</button></p>
    <p style="margin-top:8px"><button class="btn ghost wide" type="button" data-demo="demo-london">Or in London</button></p></div>`;
  for (const b of sel.querySelectorAll("[data-demo]")) b.onclick = () => {
    state.item = "aed"; markItem(); fillAreas();
    state.area = b.dataset.demo; select.value = state.area; state.pinned = null; locationStatus.textContent = "";
    open();
  };
}

/** Right-hand panel: one record, what is known about it, and where the record came from. */
function directionsUrl(origin, destination) {
  const coordinates = [...origin, ...destination].map(n => n.toFixed(5));
  const route = coordinates.slice(0, 2).join(",") + ";" + coordinates.slice(2).join(",");
  return "https://www.openstreetmap.org/directions?engine=fossgis_osrm_foot&route=" + encodeURIComponent(route);
}

function drawDirections() {
  const status = $("map-directions-status"), link = $("map-directions-link");
  const row = selectedListing;
  const eligible = state.pinned && row && listingEvidence(row).routeEligible;
  const target = eligible ? position(row) : null;
  const path = target ? state.walkFrom?.pathTo(target) : null;
  if (map?.getSource(directionLine)) data(map, directionLine, FC(path ? [line(path)] : []));
  link.hidden = !target;
  $("map-directions-privacy").hidden = !target;
  if (!target) {
    link.removeAttribute("href");
    status.textContent = state.pinned
      ? "Choose an equipment listing with reported public access to preview directions."
      : "Choose a starting point to preview a route to an eligible listing.";
    return;
  }
  link.href = directionsUrl(state.home, target);
  const destination = row.name || row.where || ITEMS[state.item].name;
  const walk = path ? state.walkFrom(target) : null;
  status.textContent = walk
    ? destination + " · " + distanceText(walk.outbound) + " by mapped paths, about " + Math.max(1, Math.round(walk.outbound / WALK_SPEED / 60)) + " min. The ends connect to the nearest mapped path."
    : destination + " · No local pedestrian path preview here. Open walking directions for an external route.";
}

function detail(row, flyTo) {
  selectedListing = row ?? null;
  drawDirections();
  if (!row) { sel.innerHTML = `${heading}<p class="empty" style="margin-top:10px">No equipment listing to show for this search.</p>`; return; }
  const p = state.data?.model ? chance(row, state.time) : null;
  const [color, label] = evidence(row);
  const pill = p !== null ? (p >= .8 ? `<span class="pill ok">Likely reachable · ${Math.round(p * 100)}%</span>` : p >= .4 ? `<span class="pill warn">Uncertain · ${Math.round(p * 100)}%</span>` : `<span class="pill bad">Likely locked · ${Math.round(p * 100)}%</span>`)
    : `<span class="pill ${color === C.ok ? "ok" : color === C.warn ? "warn" : "shut"}">${esc(label)}</span>`;
  const where = [row.name, row.where, placeNote(row)].filter(Boolean).map(esc).join("<br>");
  const pos = position(row);
  const recordEvidence = listingEvidence(row);
  const net = recordEvidence.routeEligible ? state.walkFrom?.(pos) : null;
  const away = !state.home ? "Choose where help is needed to see distance"
    : net?.method === "network" ? `${distanceText(net.outbound)} by mapped paths, about ${Math.max(1, Math.round(net.outbound / WALK_SPEED / 60))} min walking`
    : state.data?.model ? `about ${Math.round(metres(state.home, pos))} m in a straight line, ${Math.round(seconds(state.home, pos))} s at a run (estimate)`
    : `${distanceText(metres(state.home, pos))} in a straight line${net?.method === "no_connection" ? " · no mapped pedestrian connection" : ""}`;
  const src = row.recordSource ?? state.data?.source;
  const record = src?.id === "osm" && /^(node|way|relation)\/\d+$/.test(row.id) ? sourceLink(`https://www.openstreetmap.org/${row.id}`, "OpenStreetMap record")
    : row.field ? "Your field check (this browser)" : src ? sourceLink(src.url, src.attribution) : "OpenStreetMap contributors";
  const go = state.pinned && recordEvidence.routeEligible ? directionsUrl(state.home, pos) : null;
  const tutorialQuery = new URLSearchParams({ from: "find" });
  if (params.get("practice") === "1") tutorialQuery.set("practice", "1");
  if (fromHelp && state.item === requestedItem && params.has("approved")) tutorialQuery.set("approved", params.get("approved"));
  const tutorial = equipmentLinks(state.item) ? `tutorial.html?${tutorialQuery}#${state.item}` : null;
  const checked = [
    recordEvidence.observedOn && `Record dated ${recordEvidence.observedOn}`,
    recordEvidence.snapshotOn && `Snapshot ${recordEvidence.snapshotOn}`,
    recordEvidence.sourceCheckedOn && `Source retrieved ${recordEvidence.sourceCheckedOn}`,
    recordEvidence.freshness === "stale" && "Evidence may be out of date",
  ].filter(Boolean).join(" · ");
  sel.innerHTML = `<div class="swap">${heading}
    <div class="selhead" style="margin-top:12px">${icon(state.item, 34)}<span>${ITEMS[state.item].name}</span></div>
    <div style="margin-top:12px">${pill}</div>
    <ul class="facts" style="margin-top:16px">
      <li>${I.pin}<span>${where || "<span class='muted'>The record gives no description</span>"}</span></li>
      <li>${I.clock}<span>${row.hours ? esc(row.hours) : "<span class='muted'>No hours listed</span>"}</span></li>
      <li>${I.walk}<span>${away}</span></li>
    </ul>
    ${tutorial ? `<a class="btn ghost" href="${esc(tutorial)}">How to use it</a>` : ""}
    ${go ? `<p class="small">Walking directions send the start and destination to OpenStreetMap. For a second helper.</p><a class="btn wide" href="${go}" target="_blank" rel="noreferrer">Open walking directions ${I.out}</a>` : ""}
    <button class="btn ghost wide" type="button" id="share-place">Share this place</button>
    <p class="small" id="share-status" role="status">Shares only the equipment's mapped point, never your starting point.</p>
    ${row.website ? `<p class="small" style="margin-top:10px">${sourceLink(row.website, "Provider website")}</p>` : ""}
    <p class="small">${checked || "Record date unknown"}</p>
    <h3 style="margin-top:22px">Data and verification</h3>
    <dl class="dv" style="margin-top:10px"><dt>Source</dt><dd>${record}</dd><dt>Access</dt><dd>${row.field ? "Field-observed by your team" : row.access ? esc(row.access) : row.hours ? "Reported on the record" : "Unknown"}</dd><dt>Verified</dt><dd>${row.field ? "Checked by your team" : "Not verified by this project"}</dd><dt>Status</dt><dd>Not live.${p !== null ? " The percentage is our estimate." : ""}</dd></dl></div>`;
  $("share-place").addEventListener("click", () => sharePlace(row));
  if (flyTo && map) {
    const path = state.pinned && recordEvidence.routeEligible ? state.walkFrom?.pathTo(pos) : null;
    if (path) fit(path);
    else map.easeTo({ center: ll(pos), duration: ms(700) });
  }
}

/** Shares where the equipment is mapped. The starting point is never included, so nobody learns where the sharer is. */
async function sharePlace(row) {
  const lat = row.lat.toFixed(5), lon = row.lon.toFixed(5);
  const url = `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=19/${lat}/${lon}`;
  const what = ITEMS[state.item].name;
  const text = what + " · Mapped point from Lifegrid. Access and hours may have changed.";
  const status = $("share-status");
  if (navigator.share) {
    try { await navigator.share({ title: what, text, url }); status.textContent = "Shared the selected map point."; return; }
    catch (error) { if (error?.name === "AbortError") return; }
  }
  try { await navigator.clipboard.writeText(`${text}\n${url}`); status.textContent = "Copied the link to the selected map point."; }
  catch { status.innerHTML = `Copy this link: <a href="${esc(url)}" target="_blank" rel="noopener">${esc(url)}</a>`; }
}

function directory(rows) {
  compare.hidden = true; state.routes = null;
  const { source, sourceCount, sources, coverage, missing, stale } = state.data;
  state.walkFrom = state.graph?.from(state.home) ?? null;
  const local = Boolean(state.pinned);
  const ranked = rankListings(rows, state.home, { radius: local ? locationRadius : Infinity, walkFrom: state.walkFrom });
  const outsideGraph = ranked.every(e => e.network?.method !== "network");
  state.ranked = ranked;
  $("near-map-link").hidden = !local;
  $("near-results-link").hidden = !local || !ranked.length;
  const counts = `<p class="small"><b>${sourceCount.toLocaleString()} ${sourceCount === 1 ? "source record" : "source records"}</b> in the loaded snapshots.</p>` +
    (local ? `<p class="small">Showing listings within 40 km. Ranked by access evidence and straight-line distance.</p>` :
      `<p class="small">Distances start at the area’s reference point. Choose a starting point for nearby listings.</p>`);
  const support = state.item === "naloxone" ? ` <a href="https://www.cdc.gov/overdose-prevention/reversing-overdose/about-naloxone.html">CDC information on finding naloxone</a>.` : "";
  const graphNote = state.walkFrom
    ? `<p class="small">Walk estimates use mapped outdoor paths at ${WALK_SPEED} m/s. Approach, entrances and access may differ.${outsideGraph ? " No listing here has a usable connection in the pilot graph." : ""}</p>`
    : `<p class="small">Distances are straight-line estimates.${state.graphUnavailable ? " The pedestrian pilot did not load." : ""}</p>`;
  const list = ranked.slice(0, LISTED).map(({ row, direct, network }, i) => {
    const [color, label] = evidence(row);
    let travel = `${distanceText(direct)} straight line`;
    if (network?.method === "network") {
      const m = Math.round(network.outbound / WALK_SPEED / 60);
      const walk = `${distanceText(network.outbound)} mapped walk · ${m < 1 ? "<1" : m} min`;
      travel = `${travel} · ${walk}` +
        (Number.isFinite(network.inbound) ? ` · ${distanceText(network.outbound + network.inbound)} round trip` : " · return path unavailable");
    }
    if (network?.method === "no_connection") travel += " · no connection in the pilot graph";
    if (restricted(row)) travel = `${distanceText(direct)} straight line · access restricted`;
    const where = [row.name, row.where].filter(Boolean).map(esc).join(" · ");
    return `<li style="--c:${color}"><button class="rowbtn" data-n="${i}"><h4>${i + 1}. ${esc(travel)}</h4>${esc(label)}${where ? `<br><span class="small">${where}</span>` : ""}</button></li>`;
  }).join("");
  const sourceText = sources?.length ? sources.map(sourceNote).join("") : (sources ? "" : sourceNote(source));
  const unmatched = coverage?.without_unique_address_match;
  out.innerHTML = counts + (notes[state.item] ? `<p class="small"><b>${esc(notes[state.item])}</b></p>` : "")
    + (list ? graphNote + `<h3 style="margin:16px 0 10px">Equipment listings</h3><ol class="route">${list}</ol>` : `<div class="emptystate" style="margin-top:10px"><p><b>No equipment listings matched this search.</b> Coverage can be incomplete.${support} In an emergency, follow the dispatcher.</p>${local && facilityMode.value === "off" ? '<button class="btn ghost" type="button" id="show-places-to-check">Show places to check</button>' : ""}<p style="margin-top:8px"><a href="field.html">Add checked ones on Field check</a></p></div>`)
    + (unmatched ? `<p class="small">${unmatched} additional reporting hospitals in this jurisdiction could not be placed from the two sources.</p>` : "")
    + (missing ? "<p class='small'>Some nearby source data did not load.</p>" : "")
    + (stale ? "<p class='small'>A directory source uses an older snapshot. Confirm access with the source.</p>" : "") + sourceText
    + (state.item === "naloxone" ? externalNaloxone + (state.area === "us-ca" ? californiaNaloxone : "") : "");
  const selected = ranked.find(entry => entry.row === selectedListing);
  const firstWithDirections = state.pinned ? ranked.find(entry => listingEvidence(entry.row).routeEligible) : null;
  detail((selected || firstWithDirections || ranked[0])?.row);
  $("show-places-to-check")?.addEventListener("click", event => {
    facilityMode.value = "all";
    $("map-settings").open = true;
    $("equipment-options").open = true;
    facilityMode.focus();
    event.currentTarget.hidden = true;
    refreshFacilities();
  });
}

function modelDemo(rows) {
  state.ranked = null; state.walkFrom = null;
  const devices = rows.filter(row => !restricted(row)).map(row => ({ ...row, pos: position(row), p: chance(row, state.time) }));
  if (!devices.length){
    directory(rows);
    // Most U.S. defibrillators are not in OpenStreetMap, so a U.S. demo city can be empty while the state records are not.
    if (state.home[1] < -50) out.insertAdjacentHTML("afterbegin", `<p class="small"><b>Few defibrillators are mapped here in OpenStreetMap.</b> Search this city under "Where help is needed" to see the state's own records.</p>`);
    return;
  }
  const usual = nearest(state.home, devices, DEPTH);
  // Two people running to the same devices arrive together, so they are no faster than one.
  const baseline = [usual];
  const ours = plan(state.home, devices, state.helpers);
  const a = score(state.home, baseline), b = score(state.home, ours), gain = a - b;
  state.routes = { usual, ours };
  compare.hidden = false;
  compare.innerHTML = `<span class="cl">Expected time to get one back</span>
    <div class="opt rec"><span style="color:${C.plan}">${I.walk}</span><div><b>Lifegrid plan${state.helpers === 2 ? ", split" : ""}</b><span class="num">${mins(b)}</span></div></div>
    <div class="opt"><span style="color:${C.near}">${I.walk}</span><div><b>${state.helpers === 2 ? "Both to nearest" : "Nearest first"}</b><span class="num">${mins(a)}</span></div></div>
    <p class="note">${gain > 5 ? `<b>${Math.round(gain)} s sooner</b> on average, if the estimates are right.` : "Here nearest-first is just as good."} A simulation. Lines are straight, not walking paths.</p>`;
  const thin = devices.length < 10 ? `<p class="small"><b>Only ${devices.length} ${devices.length === 1 ? "device is" : "devices are"} mapped here.</b> Real devices are probably missing. <a href="field.html">Add checked ones.</a></p>` : "";
  const colors = [C.plan, C.plan2];
  out.innerHTML = thin + ours.map((route, r) => `<h3 style="margin:18px 0 10px;color:${colors[r]}">Helper ${r + 1} tries, in order</h3><ol class="route">${route.map((d, i) => {
    const [c, label] = evidence(d);
    return `<li style="--c:${c}"><button class="rowbtn" data-r="${r}" data-i="${i}"><h4>${i + 1}. ${Math.round(seconds(state.home, d.pos))} s away · ${Math.round(d.p * 100)}% estimate</h4>${esc(label)}${d.where ? "<br><span class='small'>" + esc(d.where) + "</span>" : ""}</button></li>`;
  }).join("")}</ol>`).join("") + sourceNote();
  detail(ours[0]?.[0] || usual[0]);
}

function drawFacilityPins() {
  if (!map?.getSource("facility-leads")) return;
  data(map, "facility-leads", FC(facilityPins.map((lead, index) =>
    point([lead.lat, lead.lon], {
      color: leadColors[lead.level], label: leadLabel(lead.level),
      name: lead.name || facilityMetadata?.policy.types[lead.type] || "Facility", index,
    }))));
}

function showFacility(lead) {
  selectedListing = null;
  drawDirections();
  const { policy, index } = facilityMetadata;
  const provider = index.sources[lead.source];
  const reported = lead.hours
    ? `Facility schedule from the map: ${esc(lead.hours)}`
    : "Facility hours unknown";
  const hoursId = lead.hoursId ?? (lead.source === "osm" ? lead.id : "");
  const hoursSource = /^(node|way)\/\d+$/.test(hoursId) && lead.hours
    ? ` · ${sourceLink(`https://www.openstreetmap.org/${hoursId}`, "Hours source")}` : "";
  sel.innerHTML = `<h2>Selected facility lead</h2>
    <p><b>${esc(lead.name || policy.types[lead.type])}</b></p>
    <p class="small">${esc(policy.types[lead.type])} · ${esc(leadLabel(lead.level))}</p>
    <p class="small">${esc(distanceText(lead.distance))} straight line</p>
    <p>${reported}${hoursSource}.</p>
    <p class="small">Equipment, stock and visitor access require confirmation. Use this for planning.</p>
    <p>${esc(lead.prompt)}</p>
    ${lead.rule ? `<p>${sourceLink(lead.rule.url, lead.rule.citation)} · ${esc(lead.rule.scope)}</p>` : ""}
    ${lead.rule && policy.checkedOn ? `<p class="small">Legal source checked ${esc(policy.checkedOn)}${lead.rule.effectiveOn ? ` · Effective ${esc(lead.rule.effectiveOn)}` : ""}</p>` : ""}
    ${provider ? `<p class="small">Facility source · ${sourceLink(provider.url, provider.name)}</p>` : ""}`;
  if (map) map.easeTo({ center: ll([lead.lat, lead.lon]), duration: ms(650) });
}

async function refreshFacilities() {
  const ticket = ++facilityRequest;
  const mode = facilityMode.value;
  facilityPins = [];
  facilityMetadata = null;
  facilityResults.replaceChildren();
  drawFacilityPins();
  if (mode === "off" || !state.home || !state.data || state.data.model) return;
  const start = state.home, item = state.item;
  facilityResults.innerHTML = `<p class="small">Loading nearby facility leads…</p>`;
  try {
    const [policy, index, boundaries] = await Promise.all([
      getData("facility-policy"), getData("facility-index"), getData("us-states"),
    ]);
    if (ticket !== facilityRequest) return;
    if (!policy.possible[item]) {
      facilityResults.textContent = "Facility leads are unavailable for this category.";
      return;
    }
    const codes = statesNear(boundaries.features, start, 80_000).map(entry => entry.code);
    if (!codes.length) {
      facilityResults.textContent = "Facility leads are available in the United States.";
      return;
    }
    const sets = await Promise.allSettled(codes.map(code => getData(`facilities/${code}`)));
    if (ticket !== facilityRequest) return;
    const packs = sets.filter(result => result.status === "fulfilled").map(result => result.value);
    if (!packs.length) throw new Error("Facility data unavailable");
    const families = nearbyFacilities(policy, packs, item, start, mode);
    const sections = [[LAW, "Law-based facility leads"], [CONDITIONAL, "Requirements with eligibility to check"], [POSSIBLE, "Common places to ask"]];
    facilityPins = sections.flatMap(([level]) => families[level].slice(0, 15));
    facilityMetadata = { policy, index };
    const general = policy.general[item];
    const groups = sections.map(([level, title]) => {
      if (!families[level].length) return "";
      const rows = families[level].slice(0, 8).map(lead =>
        `<li style="--c:${leadColors[level]}"><button type="button" class="rowbtn" data-lead="${facilityPins.indexOf(lead)}">
        <b>${esc(lead.name || policy.types[lead.type])}</b><br><span class="small">${esc(policy.types[lead.type])} · ${esc(distanceText(lead.distance))}
        ${lead.hours ? ` · Facility hours: ${esc(lead.hours)}` : " · Hours unknown"}</span></button></li>`).join("");
      return `<h3>${title}</h3><ol class="route">${rows}</ol>`;
    }).join("");
    facilityResults.innerHTML = `<h2>Facility leads for planning</h2>
      <p class="small">These listings identify places to check. A legal requirement or facility schedule does not prove equipment, compliance, stock, or public access.</p>
      ${groups || `<p>No matching leads within 80 km of this point.</p>`}
      ${general ? `<p class="small">${sourceLink(general.url, general.citation)} · ${esc(general.scope)}</p>` : ""}
      ${sets.some(result => result.status === "rejected") ? '<p class="small">Some nearby facility data could not load.</p>' : ""}`;
    drawFacilityPins();
  } catch {
    if (ticket === facilityRequest) facilityResults.textContent = "Facility data could not load. Equipment records are still available.";
  }
}

facilityMode.addEventListener("change", refreshFacilities);
facilityResults.addEventListener("click", event => {
  const button = event.target.closest("[data-lead]");
  const lead = button ? facilityPins[Number(button.dataset.lead)] : null;
  if (lead) showFacility(lead);
});

function update() {
  if (!state.home || !state.data) return;
  const rows = state.data.rows.map(row => [metres(state.home, position(row)), row])
    .filter(([distance]) => !state.pinned || distance <= locationRadius)
    .sort((a, b) => a[0] - b[0]).map(([, row]) => row);
  state.shown = rows.slice(0, MAX_DOTS);
  if (state.data.model) modelDemo(rows); else directory(rows);
  drawMap();
}

/* ---------- loading an area ---------- */
async function open() {
  const area = options.get(state.area);
  if (!area) return;
  const item = state.item, pinned = state.pinned, ticket = ++request;
  Object.assign(state, { graph: null, graphUnavailable: false, data: null, home: null, routes: null, ranked: null, shown: null, walkFrom: null });
  compare.hidden = true; out.innerHTML = "";
  selectedListing = null;
  drawDirections();
  refreshFacilities();
  $("near-map-link").hidden = true;
  $("near-results-link").hidden = true;
  updateFinderHeading();
  const listing = !area.demo;
  document.body.classList.toggle("listing", listing);
  $("route-assumptions").hidden = listing;
  drawMap();
  if (area.key === country.key) { fly(country.center, innerWidth > 900 ? 3.2 : 2.4); welcome(); if (item === "naloxone") out.innerHTML = externalNaloxone; return; }
  sel.innerHTML = `${heading}<div class="skeleton" style="margin-top:14px"></div><div class="skeleton short"></div><div class="skeleton"></div>`;
  try {
    const result = await devicesFor(area, item, pinned);
    if (ticket !== request) return;
    state.data = result;
    state.home = pinned?.point ?? area.center;
    // A whole state is too big to frame by its nearest records, so it gets a fixed view.
    const wholeState = !pinned && area.jurisdiction;
    state.fit = !wholeState;
    if (wholeState) fly(state.home, area.jurisdiction === "AK" ? 3.6 : 6.4);
    else if (!result.rows.length) fly(state.home, pinned ? 13 : 12.5);
    update();
    refreshFacilities();
  } catch {
    if (ticket !== request) return;
    sel.innerHTML = `${heading}<div class="emptystate" style="margin-top:12px"><p>${esc(unreachable("Records for this area could not be loaded."))}</p><p style="margin-top:10px"><button class="btn" type="button" id="retry">Try again</button></p></div>`;
    $("retry").addEventListener("click", open);
    return;
  }
  const [lat, lon] = state.home;
  const pilot = area.walk ?? (lat >= 34.035 && lat <= 34.079 && lon >= -117.211 && lon <= -117.154 ? "redlands" : lat >= 38.893 && lat <= 38.915 && lon >= -77.051 && lon <= -77.017 ? "dc" : null);
  if (pilot && !state.data.model) {
    try { const graph = await getData(`walk-${pilot}`); if (ticket !== request) return; state.graph = createWalkGraph(graph); }
    catch { if (ticket !== request) return; state.graphUnavailable = true; }
    update();
    const path = pinned && selectedListing && listingEvidence(selectedListing).routeEligible
      ? state.walkFrom?.pathTo(position(selectedListing)) : null;
    if (path) fit(path);
  }
}

function place(point) {
  if (state.area === country.key || options.get(state.area)?.jurisdiction) return openAt(point);
  if (!state.data) return;
  state.home = point; state.fit = true; update(); refreshFacilities();
}

async function openAt(point, label = "", preferredState = null, existingTicket = null) {
  const ticket = existingTicket ?? ++locationsRequest;
  try {
    const boundaries = await getData("us-states");
    if (ticket !== locationsRequest) return;
    const neighbors = statesNear(boundaries.features, point, locationRadius);
    const code = preferredState ?? neighbors.find(entry => entry.distance <= 10_000)?.code;
    if (!code || !options.has(`us-${code}`)) { locationStatus.textContent = "No U.S. state or territory could be matched here. Choose an area or a model demo below."; return; }
    choiceBox.hidden = true;
    state.area = `us-${code}`;
    state.pinned = { point, neighbors: neighbors.map(entry => entry.code) };
    select.value = state.area;
    locationStatus.textContent = label || `Showing nearby records around the selected point in ${options.get(state.area).title}.`;
    open();
  } catch {
    if (ticket === locationsRequest) locationStatus.textContent = unreachable("State boundaries could not be loaded. Check your connection and try again, or choose a state below.");
  }
}

/* ---------- controls ---------- */
out.addEventListener("click", e => {
  const b = e.target.closest(".rowbtn"); if (!b) return;
  if (b.dataset.n && state.ranked) detail(state.ranked[+b.dataset.n].row, true);
  else if (state.routes) detail(state.routes.ours[+b.dataset.r][+b.dataset.i], true);
});
for (const id of ["time", "helpers"]) $(id).addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return;
  for (const x of b.parentElement.children) x.setAttribute("aria-pressed", String(x === b));
  state[id] = id === "helpers" ? +b.dataset.v : b.dataset.v; update();
});
const boxes = [$("item"), $("places")];
const label = k => k === "aed" ? "AED (defibrillator)" : ITEMS[k].label || ITEMS[k].name;
boxes[0].innerHTML = Object.keys(CORE).map(k => `<button data-k="${k}" aria-pressed="${k === state.item}">${icon(k, 24)}<span>${label(k)}</span></button>`).join("");
boxes[1].innerHTML = Object.keys(PLACES).map(k => `<button data-k="${k}" aria-pressed="${k === state.item}" title="${ITEMS[k].name}">${icon(k, 20)}<span>${label(k)}</span></button>`).join("");
if (state.item !== "aed") $("equipment-options").open = true;
function markItem() { for (const x of document.querySelectorAll("#item button, #places button")) x.setAttribute("aria-pressed", String(x.dataset.k === state.item)); }
function chooseItem(key) {
  state.item = key; markItem();
  // Model demos are for defibrillators; another item at the same spot becomes a point search when it is in the U.S.
  const area = options.get(state.area);
  if (area?.demo && state.item !== "aed") {
    const spot = state.home ?? area.center;
    state.area = country.key; fillAreas();
    if (spot[1] < -50) return openAt(spot);
  }
  fillAreas(); open();
}
for (const box of boxes) box.addEventListener("click", e => {
  const b = e.target.closest("button"); if (b) chooseItem(b.dataset.k);
});

/* ---------- equipment search: everyday and brand names (aliases.js) ---------- */
const equipmentName = $("equipment-name"), suggestions = $("equipment-suggestions"), equipmentStatus = $("equipment-status");
if (Object.hasOwn(ITEMS, requestedItem)) equipmentName.value = label(requestedItem);
function suggest(list) {
  suggestions.replaceChildren(...list.slice(0, 5).map(({ key, name }) => {
    const li = document.createElement("li"), b = document.createElement("button");
    b.type = "button"; b.dataset.k = key;
    b.innerHTML = `${icon(key, 20)}<span>${esc(label(key))}${label(key).toLowerCase().includes(name.toLowerCase()) ? "" : ` <span class="small">(${esc(name)})</span>`}</span>`;
    li.append(b); return li;
  }));
  suggestions.hidden = !list.length;
}
function pickEquipment(key) {
  suggestions.hidden = true;
  equipmentName.value = label(key);
  equipmentStatus.textContent = `Showing ${label(key)}.`;
  chooseItem(key);
}
equipmentName.addEventListener("input", () => {
  equipmentStatus.textContent = "";
  const found = equipmentName.value.trim().length >= 2 ? findEquipment(equipmentName.value) : [];
  suggest(found);
  if (found.length) equipmentStatus.textContent = `${Math.min(5, found.length)} matching ${found.length === 1 ? "kind" : "kinds"} of equipment below.`;
});
equipmentName.addEventListener("keydown", e => { if (e.key === "Escape") suggestions.hidden = true; });
suggestions.addEventListener("click", e => { const b = e.target.closest("button"); if (b) pickEquipment(b.dataset.k); });
$("equipment-search").addEventListener("submit", e => {
  e.preventDefault();
  const found = findEquipment(equipmentName.value);
  if (found.length === 1 || (found.length && found[0].name.toLowerCase() === equipmentName.value.trim().toLowerCase())) return pickEquipment(found[0].key);
  if (found.length) { suggest(found); equipmentStatus.textContent = "More than one kind matched. Choose one."; suggestions.querySelector("button")?.focus(); return; }
  suggest([]);
  equipmentStatus.textContent = "No equipment matched. Try a name such as AED, Narcan, EpiPen or tourniquet, or open “Other equipment and places”.";
});
select.addEventListener("change", () => { locationsRequest += 1; state.area = select.value; state.pinned = null; choiceBox.hidden = true; locationStatus.textContent = ""; open(); });
$("go").hidden = true;
ready.then(activeMap => { $("go").hidden = !activeMap; });
$("go").addEventListener("click", () => { if (!map) return; const c = map.getCenter(); place([c.lat, c.lng]); });

$("us-location").addEventListener("submit", async event => {
  event.preventDefault();
  const ticket = ++locationsRequest, input = placeInput.value.trim();
  choiceBox.hidden = true;
  if (!input) return;
  const typed = coordinateInput(input);
  if (typed) return openAt(typed, "Showing nearby records around the coordinates you entered.", null, ticket);
  try {
    if (/^\d{5}$/.test(input)) {
      const { zips } = await getData("us-zips");
      if (ticket !== locationsRequest) return;
      if (Object.hasOwn(zips, input)) return openAt(zips[input], `Starting at the approximate Census point for ZIP area ${input}.`, null, ticket);
      locationStatus.textContent = "That ZIP code has no Census ZIP-area point. Search by city or use your location.";
      return;
    }
    const { places } = await getData("us-places");
    if (ticket !== locationsRequest) return;
    const matches = findPlaces(places, input, stateAliases);
    if (!matches.length) { locationStatus.textContent = "No place matched. Try a city and two-letter state code."; return; }
    if (matches.length === 1) { const [name, code, lat, lon] = matches[0]; return openAt([lat, lon], `Starting in ${name}, ${code}.`, code.toLowerCase(), ticket); }
    choiceList.replaceChildren(new Option("Choose a matching place", ""), ...matches.map(([name, code, lat, lon]) => new Option(`${name}, ${code}`, JSON.stringify([name, code, lat, lon]))));
    choiceBox.hidden = false;
    locationStatus.textContent = "Several places match your search.";
  } catch {
    if (ticket === locationsRequest) locationStatus.textContent = unreachable("The location directory could not be loaded. Check your connection and try again, or choose a state below.");
  }
});
choiceList.addEventListener("change", () => {
  if (!choiceList.value) return;
  const [name, code, lat, lon] = JSON.parse(choiceList.value);
  openAt([lat, lon], `Starting in ${name}, ${code}.`, code.toLowerCase());
});
function useCurrentLocation() {
  const ticket = ++locationsRequest;
  choiceBox.hidden = true;
  if (!navigator.geolocation) { locationStatus.textContent = "Location is unavailable in this browser. Enter a city or ZIP code."; return; }
  locationStatus.textContent = "Waiting for your browser to share your location…";
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => {
      if (ticket !== locationsRequest) return;
      const note = coords.accuracy > 1000 ? "Your device reported an approximate location. Click the map or enter a city to refine it." : "Showing records near your current location.";
      openAt([coords.latitude, coords.longitude], note, null, ticket);
    },
    error => {
      if (ticket !== locationsRequest) return;
      locationStatus.textContent = error.code === 1 ? "Location permission was denied. Enter a city or ZIP code." : "Your location could not be found. Enter a city or ZIP code.";
    },
    { timeout: 10_000, maximumAge: 60_000 },
  );
}
$("use-location").addEventListener("click", useCurrentLocation);

Promise.allSettled([getData("region-index"), getData("areas")]).then(([index, older]) => {
  if (index.status === "fulfilled") regionalIndex = index.value.regions;
  if (older.status === "fulfilled") legacyAreas = older.value;
  statePacks = new Map(regionalIndex.filter(a => a.key.startsWith("us-")).map(a => [a.jurisdiction, a]));
  hospitalPacks = new Map(regionalIndex.filter(a => a.key.startsWith("hospital-")).map(a => [a.jurisdiction, a]));
  stationPacks = new Map(regionalIndex.filter(a => a.key.startsWith("station-")).map(a => [a.jurisdiction, a]));
  stateAliases = new Map([...statePacks].flatMap(([code, area]) => [[code.toLowerCase(), code.toLowerCase()], [area.title.toLowerCase(), code.toLowerCase()]]));
  fillAreas();
  open();
  $("use-location").disabled = false;
  $("us-location").querySelector('button[type="submit"]').disabled = false;
  if (index.status === "rejected") locationStatus.textContent = "The directory could not load. Reconnect to download the records and try again.";
});
