import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { performance } from "node:perf_hooks";
import { additionalJurisdiction, addListing, listingEvidence, listingVariants, NEARBY_RADIUS, rankListings } from "../site/assets/js/directory-evidence.js";
import { statesNear } from "../site/assets/js/us-location.js";
import { metres } from "../site/assets/js/walk.js";

const asOf = process.argv[2];
const now = new Date(asOf + "T23:59:59Z");
if (!/^\d{4}-\d{2}-\d{2}$/.test(asOf ?? "") || !Number.isFinite(+now) || now.toISOString().slice(0, 10) !== asOf) {
  throw new Error("Pass an ISO date, for example node data_pipeline/audit_directory.mjs 2026-12-07");
}

const root = new URL("../site/data/", import.meta.url);
const bytes = path => readFileSync(new URL(path + ".json", root));
const read = path => JSON.parse(bytes(path));
const sha = data => createHash("sha256").update(data).digest("hex");
const tally = (totals, key) => { totals[key] = (totals[key] ?? 0) + 1; };

const totals = { kinds: {}, evidence: {}, observedAge: {}, coordinateKinds: {}, access: {} };
const { regions } = read("region-index");
const regionRows = new Map();
const stableIdentities = new Set();
const snapshots = [];
const jurisdictions = {};
let sourceRows = 0;
for (const entry of regions) {
  const path = "regions/" + (entry.path ?? entry.key);
  const content = bytes(path);
  const { source, records, coverage } = JSON.parse(content);
  const counts = {}, evidenceTypes = {}, datedRows = {}, coordinateKinds = {};
  const code = entry.jurisdiction ?? "unassigned";
  const byJurisdiction = jurisdictions[code] ??= {};
  for (const row of records) {
    const evidence = listingEvidence({ ...row, recordSource: { ...source, refresh_status: entry.refresh?.status } }, now);
    tally(counts, row.kind);
    tally(evidenceTypes, evidence.type);
    tally(coordinateKinds, evidence.coordinateKind);
    tally(datedRows, evidence.observedOn ?? "unknown");
    tally(byJurisdiction, row.kind);
    tally(totals.kinds, row.kind);
    tally(totals.evidence, evidence.type);
    tally(totals.observedAge, evidence.observedOn ? evidence.freshness : "unknown");
    tally(totals.coordinateKinds, evidence.coordinateKind);
    tally(totals.access, evidence.access);
    // Archived fallback IDs and source-local exports are not a count of unique physical sites.
    const namespace = source.id === "osm" && !/^(node|way|relation)\/\d+$/.test(row.id) ? entry.key : source.id;
    stableIdentities.add(JSON.stringify([namespace, row.kind, row.id]));
  }
  const consistent = Object.keys(counts).length === Object.keys(entry.counts).length &&
    Object.entries(entry.counts).every(([key, value]) => counts[key] === value);
  if (!consistent || source.id !== entry.source_id || !source.url || !source.license_url) {
    throw new Error("Invalid snapshot/index provenance: " + entry.key);
  }
  sourceRows += records.length;
  regionRows.set(entry.key, { records, source });
  snapshots.push({
    key: entry.key,
    jurisdiction: entry.jurisdiction ?? null,
    source: { id: source.id, url: source.url, license: source.license, licenseUrl: source.license_url,
      fetchedOn: source.fetched_on ?? null, extractOn: source.extract_timestamp?.slice(0, 10) ?? null },
    sourceRows: coverage?.source_rows ?? null,
    servedRows: records.length, counts, evidenceTypes, coordinateKinds, observedDates: datedRows, sha256: sha(content),
  });
}

const boundaries = read("us-states");
const CASES = {
  "Redlands, CA": [34.0556, -117.1825],
  "Los Angeles, CA": [34.0522, -118.2437],
  "San Diego, CA": [32.7157, -117.1611],
  "El Centro, CA": [32.792, -115.563],
  "New York, NY": [40.7128, -74.006],
  "Washington, DC": [38.9072, -77.0369],
  "Worcester, MA": [42.2626, -71.8023],
  "Austin, TX": [30.2672, -97.7431],
  "Windsor Locks, CT": [41.9293, -72.6284],
  "Loving County, TX": [31.849, -103.575],
  "Honolulu, HI": [21.3099, -157.8581],
  "Adak, AK": [51.88, -176.65],
  "Attu Island, AK": [52.85, 173.18],
  "Utqiaġvik, AK": [71.2906, -156.7886],
  "Hagåtña, GU": [13.4757, 144.7489],
  "San Juan, PR": [18.4663, -66.1057],
  "Garapan, MP": [15.214, 145.718],
  "Pago Pago, AS": [-14.2756, -170.702],
  "Charlotte Amalie, VI": [18.3419, -64.9307],
};

let largestQueryRows = [], largestQueryPoint;
const samples = Object.entries(CASES).map(([label, point]) => {
  const nearby = statesNear(boundaries.features, point, NEARBY_RADIUS).map(({ code }) => code.toUpperCase());
  const loaded = regions.filter(entry => nearby.includes(
    entry.key.startsWith("us-") ? entry.jurisdiction : additionalJurisdiction(entry, true),
  ) || (entry.key === "dc_registry" && nearby.includes("DC")));
  const identities = new Map();
  for (const entry of loaded) {
    const { records, source } = regionRows.get(entry.key);
    for (const row of records) {
      if (["aed", "naloxone", "epinephrine", "bleed"].includes(row.kind)) {
        addListing(identities, source.id + ":" + row.id, { ...row, recordSource: source });
      }
    }
  }
  const candidates = listingVariants(identities);
  if (candidates.length > largestQueryRows.length) {
    largestQueryRows = candidates;
    largestQueryPoint = point;
  }
  const counts = { aed: 0, naloxone: 0, epinephrine: 0, bleed: 0 };
  for (const row of candidates) {
    if (metres(point, [row.lat, row.lon]) <= NEARBY_RADIUS) tally(counts, row.kind);
  }
  return { label, jurisdictions: nearby, radiusMetres: NEARBY_RADIUS, counts };
});
const started = performance.now();
rankListings(largestQueryRows, largestQueryPoint, { radius: NEARBY_RADIUS, now });
const queryMillis = performance.now() - started;

let facilityLeads = null;
try {
  const { states } = read("facility-index");
  facilityLeads = {
    jurisdictions: states.length, rows: states.reduce((sum, state) =>
      sum + Object.values(state.counts).reduce((subtotal, count) => subtotal + count, 0), 0),
    rowsWithFacilityHours: states.reduce((sum, state) => sum + state.withHours, 0),
  };
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}

console.error(`Local ranking sample: ${largestQueryRows.length} input rows in ${queryMillis.toFixed(1)} ms after parsing`);
console.log(JSON.stringify({
  schemaVersion: 1, asOf, indexSha256: sha(bytes("region-index")),
  regionalDirectory: {
    snapshots: snapshots.length, servedRows: sourceRows, distinctSourceScopedIdentities: stableIdentities.size,
    estimatedUniqueSites: null, fieldVerifiedDevices: null, ...totals,
  },
  notes: [
    "These counts cover indexed regions. Legacy map extracts and model demonstrations are other datasets.",
    "Identities can overlap across publishers or refer to multiple devices. Unknown is not zero.",
    "Nearby examples count source rows, collapsing identical records with the same source ID. Census and mapping coverage vary.",
    "Field observations stay in individual browsers and are excluded from this public audit.",
  ],
  facilityLeads, jurisdictions, samples, snapshots,
}, null, 2));
