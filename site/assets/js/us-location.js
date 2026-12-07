import { metres } from "./walk.js";

const normalize = value => value.trim().normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
const normalizeCity = value => normalize(value).replace(/[.']/g, "").replace(/\s+/g, " ").replace(/^urban /, "").replace(/ city$/, "");

function insideRing(lon, lat, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [x1, y1] = ring[i], [x2, y2] = ring[j];
    if ((y1 > lat) !== (y2 > lat) && lon < (x2 - x1) * (lat - y1) / (y2 - y1) + x1) inside = !inside;
  }
  return inside;
}

function polygons(shape) {
  return shape.type === "Polygon" ? [shape.coordinates] : shape.coordinates;
}

function containsPoint(shape, [lat, lon]) {
  return polygons(shape).some(([outer, ...holes]) => insideRing(lon, lat, outer) &&
    !holes.some(hole => insideRing(lon, lat, hole)));
}

function ringDistance(point, ring) {
  const [lat, lon] = point;
  const longitudeScale = Math.cos(lat * Math.PI / 180);
  let best = Infinity;
  for (let i = 1; i < ring.length; i++) {
    const [lon1, lat1] = ring[i - 1], [lon2, lat2] = ring[i];
    const x = (lon1 - lon) * longitudeScale, y = lat1 - lat;
    const dx = (lon2 - lon1) * longitudeScale, dy = lat2 - lat1;
    const length = dx * dx + dy * dy;
    const ratio = length ? Math.max(0, Math.min(1, -(x * dx + y * dy) / length)) : 0;
    const candidate = Math.hypot(x + ratio * dx, y + ratio * dy);
    if (candidate < best) best = candidate;
  }
  return best * 111_195;
}

export function statesNear(features, point, radius = 0) {
  const matches = [];
  for (const feature of features) {
    const code = feature.properties.STUSAB.toLowerCase();
    if (containsPoint(feature.geometry, point)) {
      matches.push({ code, distance: 0 });
      continue;
    }
    if (!radius) continue;
    const distance = Math.min(...polygons(feature.geometry).map(([outer]) => ringDistance(point, outer)));
    if (distance <= radius) matches.push({ code, distance });
  }
  return matches.sort((a, b) => a.distance - b.distance || a.code.localeCompare(b.code));
}

export function coordinateInput(text) {
  const match = text.trim().match(/^([+-]?\d{1,2}(?:\.\d+)?)\s*,\s*([+-]?\d{1,3}(?:\.\d+)?)$/);
  if (!match) return null;
  const point = match.slice(1).map(Number);
  return Math.abs(point[0]) <= 90 && Math.abs(point[1]) <= 180 ? point : null;
}

export function findPlaces(rows, input, stateAliases) {
  const [city, jurisdiction, ...extra] = normalize(input).split(",").map(value => value.trim());
  if (!city || extra.length || (jurisdiction && !stateAliases.has(jurisdiction))) return [];
  const state = stateAliases.get(jurisdiction);
  const eligible = rows.filter(row => !state || row[1].toLowerCase() === state);
  const name = normalizeCity(city);
  const exact = eligible.filter(row => normalizeCity(row[0]) === name);
  if (exact.length) return exact.slice(0, 20);
  if (name.length < 3) return [];
  return eligible.filter(row => normalizeCity(row[0]).startsWith(name)).slice(0, 20);
}

export function nearbyResourceRows(rows, point, radius) {
  return rows.filter(row => metres(point, [row.lat, row.lon]) <= radius);
}
