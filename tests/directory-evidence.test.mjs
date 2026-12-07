import assert from "node:assert/strict";
import test from "node:test";
import { addListing, listingEvidence, listingVariants, rankListings, reportedSchedule } from "../site/assets/js/directory-evidence.js";

const now = new Date("2026-12-07T18:00:00Z"); // Monday, 10:00 in California
const point = { kind: "aed", lat: 34, lon: -117, coordinate_kind: "mapped_point" };
const source = { id: "osm", fetched_on: "2026-12-07", extract_timestamp: "2026-12-06T21:21:20Z" };

test("reported schedules require a date, time zone and a checked local holiday status", () => {
  const schedule = {
    raw: "Mo-Fr 09:00-17:00", timezone: "America/Los_Angeles", freshness: "recent", isHoliday: false,
  };
  assert.equal(reportedSchedule(schedule, now), "reported-open");
  assert.equal(reportedSchedule({ ...schedule, timezone: "Pacific/Honolulu" }, now), "reported-closed");
  for (const update of [
    { timezone: null }, { timezone: "bad" }, { freshness: "stale" }, { isHoliday: true },
    { isHoliday: undefined }, { raw: "24/7; PH off" }, { raw: "Mo 23:00-03:00" }, { raw: "friday afternoon" },
  ]) assert.equal(reportedSchedule({ ...schedule, ...update }, now), "unknown");
  assert.equal(reportedSchedule({ ...schedule, raw: "24/7" }, now), "reported-open");
});

test("source, schedule, placement, stock and date come from independent evidence", () => {
  const raw = { ...point, access: "yes", hours: "24/7", recordSource: source };
  assert.deepEqual(listingEvidence(raw, now), {
    type: "mapped-equipment", sourceId: "osm", sourceUrl: null, observedOn: null,
    snapshotOn: "2026-12-06", sourceCheckedOn: "2026-12-07", freshness: "recent",
    coordinateKind: "mapped_point", access: "source-reported-public", stock: null,
    schedule: { raw: "24/7", timezone: null, sourceId: "osm" }, routeEligible: true,
  });
  const provider = { ...raw, kind: "naloxone", provider_listed: true, coordinate_kind: "registry_point",
    provider_reported_on: "2024-11-01" };
  const evidence = listingEvidence(provider, now);
  assert.equal(evidence.stock, "unknown");
  assert.equal(evidence.freshness, "stale");
  assert.equal(evidence.snapshotOn, "2026-12-06");
  assert.equal(evidence.routeEligible, false);
  assert.equal(listingEvidence({ ...raw, recordSource: { ...source, refresh_status: "stale" } }, now).routeEligible, false);
  assert.equal(listingEvidence({ ...raw, coordinate_kind: "feature_center" }, now).routeEligible, false);
  assert.equal(listingEvidence({ ...raw, access: "" }, now).routeEligible, false);
});

test("exact duplicate identities collapse and contradictory rows keep both observations", () => {
  const byIdentity = new Map();
  addListing(byIdentity, "osm:node/1", { ...point, access: "yes", recordSource: source });
  addListing(byIdentity, "osm:node/1", { ...point, access: "yes", recordSource: source });
  addListing(byIdentity, "osm:node/1", { ...point, access: "private", recordSource: source });
  addListing(byIdentity, "city:1", { ...point, access: "yes", recordSource: source });
  const rows = listingVariants(byIdentity);
  assert.equal(rows.length, 3);
  assert.deepEqual(rows.map(row => listingEvidence(row, now).access),
    ["conflicting", "conflicting", "source-reported-public"]);
});

test("ranking prioritizes recent access evidence, excludes leads, and reports route failures", () => {
  const field = { ...point, lat: 34.002, field: "yes", checked: "2026-12-04 12:01", coordinate_kind: "field_point" };
  const listed = { ...point, lat: 34.001, access: "yes", recordSource: source };
  const unknown = { ...point, lat: 34.0001 };
  const distant = { ...point, lat: 35 };
  const lead = { ...point, level: "required" };
  const restricted = { ...point, access: "customers", recordSource: source };
  const ranked = rankListings([lead, unknown, distant, restricted, listed, field], [34, -117], {
    now, radius: 40_000, walkFrom: ([lat]) => lat === field.lat
      ? { method: "network", outbound: 280, inbound: Infinity } : { method: "no_connection" },
  });
  assert.deepEqual(ranked.map(row => row.row), [field, listed, unknown, restricted]);
  assert.deepEqual(ranked.map(row => row.routeMethod), ["network", "no_connection", "straight_line", "straight_line"]);
  assert.equal(ranked[0].network.inbound, null);
  assert.equal(listingEvidence({ ...field, checked: "2026-11-01" }, now).access, "unknown");
  assert.equal(listingEvidence({ ...field, access: "private" }, now).access, "conflicting");
});
