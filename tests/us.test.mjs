import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { coordinateInput, findPlaces, nearbyResourceRows, statesNear } from "../site/assets/js/us-location.js";
import { triage } from "../site/assets/js/triage.js";

const json = name => JSON.parse(readFileSync(new URL(`../site/data/${name}.json`, import.meta.url)));
const { features } = json("us-states");
const { regions } = json("region-index");
const codes = "AK AL AR AS AZ CA CO CT DC DE FL GA GU HI IA ID IL IN KS KY LA MA MD ME MI MN MO MP MS MT NC ND NE NH NJ NM NV NY OH OK OR PA PR RI SC SD TN TX UT VA VI VT WA WI WV WY".split(" ");

test("all 50 states, DC, and five inhabited territories have indexed resource snapshots", () => {
  const packs = regions.filter(row => /^us-[a-z]{2}$/.test(row.key));
  assert.deepEqual(packs.map(row => row.jurisdiction).sort(), codes);
  for (const row of packs) if (row.jurisdiction !== "AS") assert.ok(Object.values(row.counts).some(n => n > 0), row.key);
  assert.deepEqual(features.map(row => row.properties.STUSAB).sort(), codes);
});

test("hospital directory has sourced facility points in all 50 states and DC", () => {
  const hospitalPacks = regions.filter(row => row.source_id === "cms-usgs");
  assert.deepEqual(hospitalPacks.map(row => row.jurisdiction).sort(), codes);
  for (const row of hospitalPacks) {
    if (!["AS", "GU", "MP", "VI", "PR"].includes(row.jurisdiction)) assert.ok(row.counts.hospital > 0, row.key);
    const pack = json(`regions/${row.path ?? row.key}`);
    assert.equal(pack.records.length + pack.coverage.without_unique_address_match, pack.coverage.reporting_emergency_services);
    assert.ok(pack.records.every(device => ["facility_point", "address_geocode"].includes(device.coordinate_kind)));
  }
});

test("national fire and EMS coverage includes an attributed feed in every jurisdiction", () => {
  const stations = regions.filter(row => row.source_id === "usgs");
  assert.deepEqual(stations.map(row => row.jurisdiction).sort(), codes);
  for (const row of stations) assert.ok(row.counts.station > 0, row.key);
});

test("Census boundaries resolve local, noncontiguous, territory and near-border coordinates", () => {
  for (const [point, expected] of [
    [[34.0556, -117.1825], "ca"], [[61.2181, -149.90], "ak"], [[52.85, 173.18], "ak"], [[21.307, -157.858], "hi"],
    [[18.4655, -66.1057], "pr"], [[13.48, 144.75], "gu"], [[-14.28, -170.69], "as"], [[18.3411, -64.9307], "vi"],
    [[15.214, 145.718], "mp"], [[38.9072, -77.0369], "dc"],
  ]) assert.equal(statesNear(features, point, 10_000)[0]?.code, expected);
  assert.ok(statesNear(features, [40.73, -74], 40_000).some(entry => entry.code === "nj"));
  assert.deepEqual(statesNear(features, [51.5072, -.1276], 40_000), []);
});

test("city ambiguity, state qualification, ZIP files and coordinate limits", () => {
  const aliases = new Map([["il", "il"], ["ma", "ma"], ["illinois", "il"]]);
  const { places } = json("us-places");
  assert.ok(findPlaces(places, "Springfield", aliases).length > 1);
  assert.ok(findPlaces(places, "Springfield, Illinois", aliases).every(row => row[1] === "IL"));
  assert.deepEqual(findPlaces(places, "Springfield, unknown", aliases), []);
  assert.ok(json("us-zips").zips["92373"]);
  assert.ok(json("us-zips").zips["99501"]);
  assert.deepEqual(coordinateInput("34.056, -117.18"), [34.056, -117.18]);
  assert.equal(coordinateInput("91, -180"), null);
  assert.equal(coordinateInput("Houston, TX"), null);
  const near = { lat: 40.73, lon: -74.01 };
  assert.deepEqual(nearbyResourceRows([near, { lat: 50, lon: -100 }], [40.73, -74], 2000), [near]);
});

test("text triage suggests a first-aid card only when supported by the description", () => {
  for (const [text, card] of [
    ["My dad fell and is not breathing.", "aed"],
    ["She has slurred speech and one arm is weak.", "stroke"],
    ["Hives and then the throat is swelling.", "epinephrine"],
    ["I have a deep cut and blood is spurting.", "bleed"],
    ["There is food stuck in his throat.", "choking"],
    ["He swallowed bleach.", "poison"],
    ["Heat stroke after playing outside.", "heat"],
  ]) assert.deepEqual(triage(text), { status: "possible", cards: [card] });
});

test("text triage escalates urgent mixed cases, infants, conflicting signs and unsupported symptoms", () => {
  for (const text of [
    "Unconscious but breathing normally", "Chest pain and pressure", "My newborn isn't breathing",
    "My 5-month-old is choking", "My 7-year-old is not breathing", "Took fentanyl and stopped breathing",
    "They stopped breathing but are breathing normally now",
  ]) assert.equal(triage(text).status, "dispatcher", text);
  assert.equal(triage("She has heavy bleeding after a seizure.").status, "ambiguous");
  assert.equal(triage("He is not choking.").status, "unclear");
  assert.equal(triage("Sore knee and a cough").status, "unclear");
  assert.equal(triage("").status, "empty");
});
