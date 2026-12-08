import test from "node:test";
import assert from "node:assert/strict";
import { ALIASES, findEquipment } from "../site/assets/js/aliases.js";
import { ALL } from "../site/assets/js/icons.js";

const keys = text => findEquipment(text).map(m => m.key);

test("every alias key is a Find item", () => {
  for (const key of Object.keys(ALIASES)) assert.ok(Object.hasOwn(ALL, key), key);
});

test("brand and everyday names find the right equipment", () => {
  assert.equal(keys("Narcan")[0], "naloxone");
  assert.equal(keys("defibrillator")[0], "aed");
  assert.equal(keys("defib")[0], "aed");
  assert.equal(keys("EpiPen Jr")[0], "epinephrine");
  assert.equal(keys("epi-pen")[0], "epinephrine");
  assert.equal(keys("adrenaline")[0], "epinephrine");
  assert.equal(keys("tourniquet")[0], "bleed");
  assert.equal(keys("Stop the Bleed")[0], "bleed");
  assert.equal(keys("life buoy")[0], "lifering");
  assert.equal(keys("A&E")[0], "er");
});

test("partial names suggest while typing", () => {
  assert.deepEqual(keys("defi"), ["aed"]);
  assert.ok(keys("na").includes("naloxone"));
  assert.ok(keys("ep").includes("epinephrine"));
});

test("names inside a sentence still match", () => {
  assert.equal(keys("where is the nearest narcan")[0], "naloxone");
});

test("short names match only exactly", () => {
  assert.ok(!keys("fire extinguisher").includes("er"));
  assert.ok(!keys("e").length);
  assert.equal(keys("er")[0], "er");
});

test("nothing matched returns an empty list, and keys can be limited", () => {
  assert.deepEqual(keys("banana"), []);
  assert.deepEqual(findEquipment("pharmacy", ["aed", "naloxone"]), []);
});
