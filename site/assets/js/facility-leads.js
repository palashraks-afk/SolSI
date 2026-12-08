import { metres } from "./walk.js";

export const LAW = "required";
export const CONDITIONAL = "conditional";
export const POSSIBLE = "possible";
export const FACILITY_RADIUS = 80_000;

export function leadLabel(level) {
  return {
    [LAW]: "Law-based lead",
    [CONDITIONAL]: "Check if the requirement applies",
    [POSSIBLE]: "Possible facility lead",
  }[level];
}

export function nearbyFacilities(policy, packs, item, point, mode, radius = FACILITY_RADIUS) {
  const today = new Date().toISOString().slice(0, 10);
  const matchers = new Map(policy.laws.filter(rule => rule.item === item &&
    (!rule.effectiveOn || rule.effectiveOn <= today)).map(rule => [`${rule.state}:${rule.type}`, rule]));
  const possible = policy.possible[item] ?? {};
  const found = { required: [], conditional: [], possible: [] };
  for (const pack of packs) {
    for (const row of pack.rows) {
      const [type, lat, lon, name, hours, source, id, hoursId] = row;
      const rule = matchers.get(`${pack.jurisdiction}:${type}`);
      if (!rule && !Object.hasOwn(possible, type)) continue;
      if (!rule && mode !== "all") continue;
      const distance = metres(point, [lat, lon]);
      if (distance > radius) continue;
      const level = rule?.level ?? POSSIBLE;
      found[level].push({
        type, lat, lon, name, hours, source, id, hoursId, level, distance, rule, jurisdiction: pack.jurisdiction,
        prompt: possible[type] ?? "Ask the facility about availability, access and current hours.",
      });
    }
  }
  for (const family of Object.values(found)) {
    family.sort((a, b) => a.distance - b.distance || a.name.localeCompare(b.name));
  }
  return found;
}
