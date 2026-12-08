import { readFileSync } from "node:fs";
import { contains, createWalkGraph, metres, WALK_SPEED } from "../site/assets/js/walk.js";

const read = name => JSON.parse(readFileSync(new URL(`../site/data/${name}.json`, import.meta.url)));
const cases = {
  redlands: {
    region: "inland_osm",
    origins: [[34.0556, -117.1825], [34.0605, -117.1742], [34.0493, -117.1937]],
  },
  dc: {
    region: "dc_registry",
    origins: [[38.9072, -77.0369], [38.9008, -77.0328], [38.8996, -77.0479]],
  },
};

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  if (!sorted.length) return null;
  return Math.round((sorted[Math.floor(sorted.length / 2)] + sorted[Math.floor((sorted.length - 1) / 2)]) / 2);
}

function compare(key, { region, origins }) {
  const graph = read(`walk-${key}`);
  const resource = read(`regions/${region}`);
  const walk = createWalkGraph(graph);
  const points = new Map();
  for (const row of resource.records) {
    const point = [row.lat, row.lon];
    if (row.kind === "aed" && contains(graph.bounds, point) && !["private", "no"].includes(row.access)) {
      points.set(point.join(","), point);
    }
  }
  const candidateCoordinates = [...points.values()];
  const matched = [];
  let outboundOnly = 0;
  let noConnection = 0;
  let originsWithoutSnap = 0;
  for (const origin of origins) {
    const from = walk.from(origin);
    if (!from) {
      originsWithoutSnap += 1;
      continue;
    }
    for (const point of candidateCoordinates) {
      const result = from(point);
      if (result.method !== "network") {
        noConnection += 1;
        continue;
      }
      if (!Number.isFinite(result.inbound)) outboundOnly += 1;
      matched.push({
        network: result.outbound,
        heuristic: 1.3 * metres(origin, point),
      });
    }
  }
  return {
    region,
    method: "mapped outdoor graph compared with 1.3 × straight-line distance",
    walkingMetresPerSecond: WALK_SPEED,
    coverage: "Graph and mapped AED coordinates only. Entrances and physical walk durations are unverified.",
    origins: origins.length,
    originsWithoutSnap,
    candidateCoordinates: candidateCoordinates.length,
    pairsWithNetworkDistance: matched.length,
    outboundOnly,
    noConnection,
    medianNetworkMetres: median(matched.map(row => row.network)),
    medianHeuristicMetres: median(matched.map(row => row.heuristic)),
    medianAbsoluteDifferenceMetres: median(matched.map(row => Math.abs(row.network - row.heuristic))),
  };
}

console.log(JSON.stringify(Object.fromEntries(Object.entries(cases).map(([key, spec]) => [key, compare(key, spec)])), null, 2));
