import { shell, load } from "./shell.js";
import { ALL as ITEMS, icon } from "./icons.js";
import { chance, merge } from "./chance.js";
import { read, esc } from "./store.js";
import { plan, nearest, score, seconds, DEPTH } from "./route.js";
import { createWalkGraph, metres, WALK_SPEED } from "./walk.js";

shell("find.html");
document.querySelector("footer").style.display = "none";

const out = document.getElementById("out");
const select = document.getElementById("area");
const map = window.L ? L.map("map", { preferCanvas: true }) : null;
if (map) L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
  maxZoom: 19, attribution: "© OpenStreetMap contributors",
}).addTo(map);

const dots = map && L.layerGroup().addTo(map);
const lines = map && L.layerGroup().addTo(map);
const params = new URLSearchParams(location.search);
const requestedItem = params.get("item");
const state = {
  time: "night", helpers: 1, home: null, data: null, graph: null,
  area: params.get("area") ?? "inland_osm",
  item: Object.hasOwn(ITEMS, requestedItem) ? requestedItem : "aed",
};
const centres = {
  zrh: [47.3769, 8.5417], cph: [55.6761, 12.5683], london: [51.5155, -.12],
  seattle: [47.6097, -122.3331], inland: [34.0556, -117.1825],
  bham: [52.4796, -1.9026], wa: [47.6540, -122.1535], il: [40.4842, -88.9937],
};
const extraAreas = {
  bleed: [{ key: "bham", title: "Birmingham · earlier map extract" }, { key: "london", title: "London · earlier map extract" }],
  naloxone: [{ key: "wa", title: "Seattle area · earlier map extract" }, { key: "il", title: "Central Illinois · earlier map extract" }],
};
const cached = new Map();
const notes = {
  er: "In a serious emergency, call 911 or your local emergency number and follow the dispatcher.",
  pharmacy: "Map records do not establish which medicines a pharmacy stocks. Call ahead.",
  phone: "Phone records do not establish that the phone works.",
};
const fieldLabels = { yes: "reachable", staff: "staff needed", locked: "locked or closed", missing: "not found" };
const limitedAccess = new Set(["no", "private", "customers", "permit", "delivery", "staff"]);
const maxMarkers = 350;
let regionalIndex = [];
let legacyAreas = [{ key: "zrh", title: "Zurich, Switzerland" }];
let options = new Map();
let request = 0;

function getData(path) {
  if (!cached.has(path)) cached.set(path, load(path).catch(error => {
    cached.delete(path);
    throw error;
  }));
  return cached.get(path);
}

function fillAreas() {
  const global = regionalIndex
    .filter(area => area.source_id === "osm" || (area.counts[state.item] ?? 0) > 0)
    .map(area => ({
      ...area, regional: true,
      label: `${area.title} (${area.counts[state.item] ?? 0} records)`,
    }));
  const world = ["bleed", "naloxone"].includes(state.item) ? [{
    key: "world_items", title: "Worldwide", center: state.item === "bleed" ? centres.bham : centres.wa,
  }] : [];
  const older = [...world, ...legacyAreas, ...(extraAreas[state.item] ?? []).filter(
    area => !legacyAreas.some(legacy => legacy.key === area.key),
  )].map(area => ({
    ...area, label: `${area.title}${state.item === "aed" ? " · model demo" : " · earlier map extract"}`,
    center: area.center ?? centres[area.key], regional: false,
  }));
  options = new Map([...global, ...older].map(area => [area.key, area]));
  if (!options.has(state.area)) {
    state.area = global.find(area => area.counts[state.item] > 0)?.key ?? options.keys().next().value;
  }
  select.replaceChildren(...[...options].map(([key, area]) => new Option(area.label, key)));
  select.value = state.area;
}

const position = row => [row.lat, row.lon];
const restricted = row => limitedAccess.has(row.access?.toLowerCase()) || ["locked", "missing"].includes(row.field);
const originMarker = () => L.circleMarker(state.home, {
  radius: 10, color: "#15181B", weight: 4, fillColor: "#E4432D", fillOpacity: 1,
}).bindTooltip("Practice starting point").addTo(lines);

function evidence(row) {
  if (row.field) return [row.field === "yes" ? "#0F7A55" : "#7D838A", `Team observation: ${fieldLabels[row.field]}`];
  if (restricted(row)) return ["#7D838A", `Restricted access: ${row.access}`];
  if (row.hours === "24/7") return ["#0F7A55", "Source lists 24/7"];
  if (row.hours) return ["#7D838A", `Listed hours: ${row.hours}`];
  return ["#C98A0B", row.access ? `Reported access: ${row.access} · hours unknown` : "Access and hours unknown"];
}

function description(row) {
  const details = [row.name, row.where, row.coordinate_kind === "feature_center" ? "Approximate feature center" : "",
    row.coordinate_kind === "registry_point" ? "Registry point; placement may be inside" : ""].filter(Boolean);
  return details.map(esc).join("<br>");
}

function sourceLink(url, label) {
  try {
    const uri = new URL(url);
    if (uri.protocol === "https:") return `<a href="${esc(uri.href)}">${esc(label)}</a>`;
  } catch {}
  return esc(label);
}

function sourceNote(source) {
  if (!source) return `<p class="small">Earlier extracts © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>, ODbL. Retrieval date unavailable.</p>`;
  const asOf = source.extract_timestamp?.slice(0, 10) ?? source.fetched_on;
  return `<p class="small">${sourceLink(source.url, source.attribution)} · ${sourceLink(source.license_url, source.license)}
    ${asOf ? ` · Snapshot ${esc(asOf)}` : ""}
    ${source.extract_url ? ` · ${sourceLink(source.extract_url, "Extract boundary")}` : ""}
    ${source.note ? `<br>${esc(source.note)}` : ""}</p>`;
}

async function devicesFor(area, item) {
  const close = row => Math.abs(row.lat - area.center[0]) < .35 && Math.abs(row.lon - area.center[1]) < .45;
  const mine = read().filter(row => row.kind === item && close(row)).map((row, i) => ({
    ...row, id: `field-${i}`, field: row.reach,
  }));
  if (area.regional) {
    const snapshot = await getData(`regions/${area.key}`);
    const records = snapshot.records.filter(row => row.kind === item);
    return { rows: [...records, ...mine], source: snapshot.source, sourceCount: records.length, model: false };
  }

  if (item === "aed") {
    const { devices } = await getData(`area_${area.key}`);
    return { rows: merge(devices, mine), sourceCount: devices.length, model: true };
  }

  const path = ["bleed", "naloxone"].includes(item) ? "items" : "places";
  const data = await getData(path);
  const records = (path === "items" ? data.filter(row => area.key === "world_items" || close(row)) : data[area.key] ?? [])
    .filter(row => row.kind === item);
  return { rows: [...records, ...mine], sourceCount: records.length, model: false };
}

async function open() {
  const area = options.get(state.area);
  if (!area) return;
  const item = state.item;
  const ticket = ++request;
  state.graph = null;
  state.graphUnavailable = false;
  state.data = null;
  state.home = null;
  out.innerHTML = `<p class="small">Loading records…</p>`;
  dots?.clearLayers();
  lines?.clearLayers();
  document.body.classList.toggle("listing", area.regional || item !== "aed");
  document.getElementById("route-assumptions").hidden = area.regional || item !== "aed";
  try {
    const data = await devicesFor(area, item);
    if (ticket !== request) return;
    state.data = data;
    state.home = area.center;
    if (map) map.setView(area.center, area.regional ? 13 : 14);
    update();
  } catch {
    if (ticket === request) out.innerHTML = "<p>Records for this area could not be loaded. Try another area or reload.</p>";
    return;
  }
  if (area.walk) {
    try {
      const graph = await getData(`walk-${area.walk}`);
      if (ticket !== request) return;
      state.graph = createWalkGraph(graph);
      update();
    } catch {
      if (ticket !== request) return;
      state.graphUnavailable = true;
      update();
    }
  }
}

function drawMarkers(rows) {
  if (!map) return;
  dots.clearLayers();
  lines.clearLayers();
  originMarker();
  for (const row of rows.slice(0, maxMarkers)) {
    const [color, label] = evidence(row);
    L.circleMarker(position(row), { radius: 6, color: "#fff", weight: 1.5, fillColor: color, fillOpacity: 1 })
      .bindTooltip([esc(label), description(row)].filter(Boolean).join("<br>"))
      .on("click", e => { L.DomEvent.stopPropagation(e); place(position(row)); }).addTo(dots);
  }
}

function place(point) {
  if (!state.data) return;
  state.home = point;
  update();
}

function distanceText(m) {
  return m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(1)} km`;
}

function directory(rows) {
  const { source, sourceCount } = state.data;
  const mapNetwork = state.graph?.from(state.home);
  const ranked = rows.map(row => {
    const point = position(row);
    return { row, direct: metres(state.home, point), network: mapNetwork?.(point) };
  });
  const outsideGraph = ranked.every(entry => entry.network?.method !== "network");
  const sortDistance = entry => entry.network?.outbound ?? entry.direct;
  ranked.sort((a, b) => {
    const aRestricted = Number(restricted(a.row));
    const bRestricted = Number(restricted(b.row));
    return aRestricted - bRestricted || sortDistance(a) - sortDistance(b);
  });
  const countLabel = sourceCount === 1 ? "source record" : "source records";
  const counts = `<p class="small"><b>${sourceCount.toLocaleString()} ${countLabel}</b> in this snapshot.${rows.length > maxMarkers ? ` Map shows at most ${maxMarkers} nearby markers.` : ""}</p>`;
  const zero = "<p>No records matched in this snapshot. Coverage can be incomplete.</p>";
  const graphNote = mapNetwork
    ? `<p class="small">Walk estimates use mapped outdoor paths at ${WALK_SPEED} m/s. Approach, entrances and access may differ.${outsideGraph ? " No mapped walk was found for these records." : ""}</p>`
    : `<p class="small">Distances are straight-line estimates.${state.graphUnavailable ? " The pedestrian pilot did not load." : ""}</p>`;
  const list = ranked.slice(0, 12).map(({ row, direct, network }) => {
    const [color, label] = evidence(row);
    let travel = `${distanceText(direct)} straight line`;
    if (network?.method === "network") {
      const minutes = Math.round(network.outbound / WALK_SPEED / 60);
      travel = `${distanceText(network.outbound)} mapped walk · ${minutes < 1 ? "<1" : minutes} min`;
      if (Number.isFinite(network.inbound)) travel += ` · ${distanceText(network.outbound + network.inbound)} round trip`;
      else travel += " · return path unavailable";
    }
    if (network?.method === "no_connection") travel += " · no connection in the pilot graph";
    if (restricted(row)) travel = `${distanceText(direct)} straight line · access restricted`;
    const details = description(row);
    const osmUrl = source?.id === "osm" && /^(node|way)\/\d+$/.test(row.id)
      ? `https://www.openstreetmap.org/${row.id}` : null;
    return `<li style="--c:${color}"><h4>${esc(travel)}</h4>${esc(label)}${details ? `<br>${details}` : ""}
      ${osmUrl ? `<br>${sourceLink(osmUrl, "Open map record")}` : ""}</li>`;
  }).join("");
  out.innerHTML = counts + (notes[state.item] ? `<p class="small">${esc(notes[state.item])}</p>` : "") +
    (list ? graphNote + `<ol class="route">${list}</ol>` : zero) + sourceNote(source);
}

const mins = secondsValue => {
  const whole = Math.round(secondsValue);
  return whole >= 720 ? "12+ min" : `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
};

function modelDemo(rows) {
  const devices = rows.filter(row => !restricted(row)).map(row => ({
    ...row, pos: position(row), p: chance(row, state.time),
  }));
  if (!devices.length) return directory(rows);
  const usual = nearest(state.home, devices, DEPTH);
  const baseline = state.helpers === 1 ? [usual] : [usual, usual];
  const ours = plan(state.home, devices, state.helpers);
  const a = score(state.home, baseline), b = score(state.home, ours);
  const colors = ["#E4432D", "#2456C9"];
  out.innerHTML = `<div class="verdict">
    <p class="eyebrow">Simulated time until one is back</p>
    <div class="versus">
      <div><span class="small">${state.helpers === 2 ? "Both go to nearest" : "Nearest first"}</span><b>${mins(a)}</b></div>
      <div><span class="small">Fastest Reach</span><b>${mins(b)}</b></div>
    </div>
  </div>` + ours.map((route, i) => `<label class="f">Helper ${i + 1} tries, in order</label><ol class="route">${route.map(row =>
    `<li style="--c:${colors[i]}"><h4>${Math.round(seconds(state.home, row.pos))} s away · ${Math.round(row.p * 100)}% simulation input</h4>
    ${esc(evidence(row)[1])}${row.where ? `<br>${esc(row.where)}` : ""}</li>`).join("")}</ol>`).join("") + sourceNote();
  if (!map) return;
  ours.forEach((route, i) => L.polyline([state.home, ...route.map(row => row.pos)], {
    color: colors[i], weight: 4, opacity: .8, dashArray: "3 8",
  }).bindTooltip("Straight-line simulation").addTo(lines));
}

function update() {
  if (!state.home || !state.data) return;
  const rows = state.data.rows.map(row => [metres(state.home, position(row)), row])
    .sort((a, b) => a[0] - b[0]).map(([, row]) => row);
  drawMarkers(rows);
  if (state.data.model) modelDemo(rows);
  else directory(rows);
}

for (const id of ["time", "helpers"]) document.getElementById(id).addEventListener("click", e => {
  const button = e.target.closest("button");
  if (!button) return;
  for (const option of button.parentElement.children) option.setAttribute("aria-pressed", String(option === button));
  state[id] = id === "helpers" ? Number(button.dataset.v) : button.dataset.v;
  update();
});

const bar = document.getElementById("item");
bar.innerHTML = Object.keys(ITEMS).map(key =>
  `<button data-k="${key}" aria-pressed="${key === state.item}" title="${ITEMS[key].name}">${icon(key, 30)}<span>${key === "aed" ? "AED" : ITEMS[key].label ?? ITEMS[key].name.split(" ")[0]}</span></button>`,
).join("");
bar.addEventListener("click", e => {
  const button = e.target.closest("button");
  if (!button) return;
  state.item = button.dataset.k;
  for (const option of bar.children) option.setAttribute("aria-pressed", String(option === button));
  fillAreas();
  open();
});
select.addEventListener("change", () => { state.area = select.value; open(); });
if (map) map.on("click", e => place([e.latlng.lat, e.latlng.lng]));

Promise.allSettled([getData("region-index"), getData("areas")]).then(([index, older]) => {
  if (index.status === "fulfilled") regionalIndex = index.value.regions;
  if (older.status === "fulfilled") legacyAreas = older.value;
  fillAreas();
  open();
});
