import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { nearbyFacilities } from "../site/assets/js/facility-leads.js";

const json = path => JSON.parse(readFileSync(new URL(`../site/data/${path}.json`, import.meta.url)));
const policy = json("facility-policy");
const index = json("facility-index");
const pack = (state, rows) => ({ jurisdiction: state, rows });
const facility = (kind, name, lat = 40.72, hours = "", source = "nces") => [kind, lat, -73.99, name, hours, source, name];

test("law-based, conditional and possible leads remain separate", () => {
  const results = nearbyFacilities(policy, [
    pack("NY", [
      facility("public_school", "Covered school", 40.72, "Mo-Fr 08:00-15:00"),
      facility("gym", "Club"),
      facility("library", "Library"),
    ]),
    pack("NJ", [facility("public_school", "Adjacent school")]),
  ], "aed", [40.72, -73.99], "all");
  assert.deepEqual(results.required.map(row => row.name), ["Covered school"]);
  assert.deepEqual(results.conditional.map(row => row.name), ["Club"]);
  assert.deepEqual(results.possible.map(row => row.name), ["Adjacent school", "Library"]);
  const [row] = results.required;
  assert.equal(row.hours, "Mo-Fr 08:00-15:00");
  assert.equal(row.rule.citation, "New York Education Law § 917");
  assert.equal(Object.hasOwn(row, "available"), false);
  assert.equal(Object.hasOwn(row, "p247"), false);
});

test("law only mode filters ordinary leads and drops distant facilities", () => {
  const results = nearbyFacilities(policy, [
    pack("CA", [
      facility("public_school", "California school", 34.06),
      facility("pharmacy", "Pharmacy", 34.062),
      facility("public_school", "Far outside search", 36.0),
    ]),
  ], "epinephrine", [34.06, -73.99], "law");
  assert.deepEqual(results.required.map(row => row.name), ["California school"]);
  assert.equal(results.possible.length, 0);
});

test("a law requiring an opioid antagonist does not create medication inventory", () => {
  const result = nearbyFacilities(policy, [
    pack("IL", [facility("public_school", "School"), facility("pharmacy", "Retail")]),
  ], "naloxone", [40.72, -73.99], "all");
  assert.match(result.required[0].rule.scope, /exact product, supply and access are unknown/);
  assert.equal(result.possible[0].hours, "");
  assert.match(result.possible[0].prompt, /currently in stock/);
});

test("federal and OSM facility packs cover all jurisdictions and retain schedule provenance", () => {
  assert.equal(index.states.length, 56);
  const types = new Set();
  for (const state of index.states) {
    const dataset = json(`facilities/${state.code.toLowerCase()}`);
    const counts = {};
    const ids = new Set();
    let hours = 0;
    assert.equal(dataset.jurisdiction, state.code);
    for (const row of dataset.rows) {
      const [type, lat, lon, , schedule, source, id, hoursId] = row;
      assert.ok(policy.types[type], type);
      assert.ok(index.sources[source].url.startsWith("https:"));
      assert.ok(Number.isFinite(lat) && Math.abs(lat) <= 90);
      assert.ok(Number.isFinite(lon) && Math.abs(lon) <= 180);
      const key = `${type}:${source}:${id}`;
      assert.ok(!ids.has(key), key);
      ids.add(key);
      if (schedule) {
        hours++;
        if (source !== "osm") assert.match(hoursId, /^(node|way)\/\d+$/);
      }
      counts[type] = (counts[type] ?? 0) + 1;
      types.add(type);
    }
    assert.deepEqual(counts, state.counts);
    assert.equal(hours, state.withHours);
  }
  assert.ok(types.size >= 25);
  assert.ok(index.states.reduce((n, row) => n + row.withHours, 0) >= 10_000);
});

test("Pennsylvania pharmacy directory is a facility source only", () => {
  const pa = json("facilities/pa");
  assert.ok(pa.rows.filter(row => row[5] === "pa").length > 3000);
  assert.ok(pa.rows.filter(row => row[5] === "pa").every(row => row[0] === "pharmacy"));
  const { regions } = json("region-index");
  assert.ok(!regions.some(row => row.source_id === "pa"));
});
