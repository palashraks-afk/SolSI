import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { chance, CEILING } from "../site/assets/js/chance.js";
import { ALL } from "../site/assets/js/icons.js";
import { plan, score, CAP } from "../site/assets/js/route.js";
import { createWalkGraph, metres } from "../site/assets/js/walk.js";

const source = name => readFileSync(new URL(`../site/data/${name}.json`, import.meta.url));
const json = name => JSON.parse(source(name));

test("every shipped region reconciles its counts, resource IDs and provenance", () => {
  const index = json("region-index");
  assert.equal(index.schema_version, 1);
  assert.ok(index.regions.length >= 30);
  assert.equal(new Set(index.regions.map(entry => entry.key)).size, index.regions.length);
  for (const entry of index.regions) {
    const snapshot = json(`regions/${entry.path ?? entry.key}`);
    assert.equal(snapshot.schema_version, 1);
    assert.equal(snapshot.source.id, entry.source_id);
    assert.match(snapshot.source.license_url, /^https:/);
    assert.match(snapshot.source.fetched_on, /^\d{4}-\d{2}-\d{2}$/);
    assert.deepEqual(snapshot.counts, entry.counts);
    assert.deepEqual(snapshot.center, entry.center);
    const ids = new Set();
    const actual = {};
    for (const row of snapshot.records) {
      assert.ok(Object.hasOwn(ALL, row.kind));
      const id = `${row.kind}:${row.id}`;
      assert.ok(!ids.has(id), `${entry.key} duplicate ${id}`);
      ids.add(id);
      assert.ok(Number.isFinite(row.lat) && Math.abs(row.lat) <= 90);
      assert.ok(Number.isFinite(row.lon) && Math.abs(row.lon) <= 180);
      if (row.kind === "naloxone" && entry.source_id.startsWith("naloxone-")) assert.equal(row.provider_listed, true);
      if (entry.source_id.startsWith("equipment-")) {
        assert.equal(row.reported_equipment, true);
        assert.ok(["aed", "bleed"].includes(row.kind));
      }
      actual[row.kind] = (actual[row.kind] ?? 0) + 1;
    }
    assert.deepEqual(actual, entry.counts);
    if (entry.walk) assert.ok(json(`walk-${entry.walk}`).edges.length > 0);
  }
});

test("walk distances honor shortest directed paths, disconnected nodes and graph bounds", () => {
  const graph = createWalkGraph({
    bounds: [-.01, -.01, .01, .01],
    nodes: [[0, 0], [0, .001], [0, .002], [.004, .005]],
    edges: [[0, 1, 125], [1, 2, 125], [0, 2, 550], [1, 0, 180]],
  });
  const from = graph.from([0, 0]);
  assert.deepEqual(from([0, .001]), { method: "network", outbound: 125, inbound: 180 });
  assert.deepEqual(from([0, .002]), { method: "network", outbound: 250, inbound: Infinity });
  assert.equal(from([.004, .005]).method, "no_connection");
  assert.equal(from([.009, .009]).method, "no_connection");
  assert.equal(from([1, 1]).method, "straight_line");
  assert.equal(graph.from([1, 1]), null);
  assert.ok(Math.abs(metres([0, 0], [0, .001]) - 111.2) < 1);
});

test("both published walk graphs have valid edges and cover their pilot start", () => {
  for (const [key, center] of [["redlands", [34.0556, -117.1825]], ["dc", [38.9072, -77.0369]]]) {
    const graph = json(`walk-${key}`);
    assert.ok(graph.edges.every(([a, b, d]) => graph.nodes[a] && graph.nodes[b] && d > 0));
    assert.equal(typeof createWalkGraph(graph).from(center), "function");
  }
});

test("coverage analysis matches shipped snapshots and has monotone radius counts", () => {
  const data = json("coverage-dc");
  assert.equal(data.census.population, 689545);
  assert.equal(data.method, "census_block_internal_point_straight_line");
  for (const [key, snapshot] of Object.entries(data.snapshots)) {
    assert.equal(createHash("sha256").update(source(`regions/${key}`)).digest("hex"), snapshot.snapshot_sha256);
    let previous = 0;
    for (const row of snapshot.thresholds) {
      assert.ok(row.residents >= previous && row.residents <= data.census.population);
      assert.ok(Math.abs(row.share - row.residents / data.census.population) < 1e-6);
      previous = row.residents;
    }
  }
});

test("simulated unlisted AEDs stay capped and no candidates is an empty plan", () => {
  const point = [34, -117];
  for (const time of ["day", "night"]) {
    assert.ok(chance({ p247: .98, hours: "" }, time) <= CEILING);
    assert.ok(chance({ p247: .98, hours: "24/7" }, time) > CEILING);
  }
  assert.deepEqual(plan(point, [], 2), []);
  assert.equal(score(point, []), CAP);
});
