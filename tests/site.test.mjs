// Run with: node --test tests/
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { plan, score, expected, nearest } from "../site/assets/js/route.js";
import { match } from "../site/assets/js/match.js";
import { clean } from "../site/assets/js/store.js";
import { prepare, best, layers, spots } from "../site/assets/js/value.js";
import { merge } from "../site/assets/js/chance.js";

let seed = 9; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const world = () => { const home = [47.37, 8.54]; return { home, devices: Array.from({ length: 6 }, () => ({ pos: [47.37 + (rnd() - .5) * .006, 8.54 + (rnd() - .5) * .008], p: .03 + rnd() * .94 })) }; };

test("planner never does worse than nearest-first on its own estimates", () => {
  for (let i = 0; i < 100; i++) {
    const { home, devices } = world(), usual = nearest(home, devices, 3);
    assert.ok(score(home, plan(home, devices, 1)) <= score(home, [usual]) + 1e-6);
    assert.ok(score(home, plan(home, devices, 2)) <= score(home, plan(home, devices, 1)) + 1e-6);
  }
});
test("two helpers are never sent to the same device", () => {
  for (let i = 0; i < 60; i++) { const { home, devices } = world(); const [a, b = []] = plan(home, devices, 2); assert.equal(a.filter(d => b.includes(d)).length, 0); }
});
test("website planner and Python planner give the same expected times", () => {
  const cases = Array.from({ length: 12 }, world);
  const py = `import sys,json; sys.path.insert(0,'model'); from route import plan,expected,outcomes
for c in json.load(sys.stdin):
    r=plan(tuple(c['home']),[{'pos':tuple(d['pos']),'p':d['p']} for d in c['devices']],1)
    print(expected([outcomes(tuple(c['home']),r[0])]))`;
  const out = execFileSync("python", ["-c", py], { input: JSON.stringify(cases) }).toString().trim().split(/\s+/).map(Number);
  cases.forEach((c, i) => assert.ok(Math.abs(score(c.home, plan(c.home, c.devices, 1)) - out[i]) < .5, `case ${i}`));
});
test("nothing to reach counts as the full cap", () => assert.equal(expected([[]]), 720));
test("words pick the right card", () => {
  assert.deepEqual(match("my dad collapsed and is not breathing"), ["aed"]);
  assert.deepEqual(match("her throat is closing after a peanut"), ["epinephrine"]);
  assert.deepEqual(match("deep cut and lots of blood"), ["bleed"]);
  assert.ok(match("I think he overdosed on fentanyl").includes("naloxone"));
});
test("unclear or mixed words never force a single card", () => {
  assert.equal(match("help").length, 0);
  assert.ok(match("overdose and he stopped breathing").length > 1);
});
test("imported field files cannot smuggle bad records", () => {
  assert.equal(clean({ kind: "rocket", reach: "yes", lat: 1, lon: 1 }), null);
  assert.equal(clean({ kind: "aed", reach: "yes", lat: "x", lon: 1 }), null);
  assert.equal(clean({ kind: "aed", reach: "yes", lat: null, lon: "" }), null);
  assert.equal(clean({ kind: "aed", reach: "yes", lat: "34", lon: "-117" }).lat, 34);
  assert.equal(clean({ kind: "aed", reach: "yes", lat: 34, lon: -117, where: "a".repeat(999) }).where.length, 120);
});

test("checking a device never makes the expected time worse, and the fast scorer matches the planner", () => {
  for (let i = 0; i < 60; i++) {
    const { home, devices } = world(), c = prepare(home, devices), p = c.near.map(j => devices[j].p), now = best(c.orders, p);
    assert.ok(Math.abs(now - Math.min(720, score(home, plan(home, devices, 1)))) < .5);
    p.forEach((v, j) => {
      const at = x => { const q = p.slice(); q[j] = x; return best(c.orders, q); };
      assert.ok(now - (v * at(1) + (1 - v) * at(0)) > -1e-6);
      assert.ok(at(.97) <= now + 1e-6 || v > .97);
    });
  }
});
test("layers only rank the right devices", () => {
  const { home, devices } = world();
  devices.forEach((d, i) => { d.unknown = i < 3; d.shut = i >= 3; });
  const r = layers(devices, spots([home[0] - .004, home[1] - .006, home[0] + .004, home[1] + .006]).points);
  assert.ok(r.check.every(v => devices[v.i].unknown));
  assert.ok(r.open.every(v => devices[v.i].shut));
  assert.ok(r.times.every(t => t > 0 && t <= 720));
});
test("a checked place replaces the map record beside it", () => {
  const out = merge([{ lat: 34, lon: -117 }, { lat: 34.01, lon: -117 }], [{ lat: 34.00001, lon: -117, field: "yes" }]);
  assert.equal(out.length, 2);
  assert.ok(out.some(d => d.field === "yes"));
});
test("other emergencies match their own card, and heat stroke is not a stroke", () => {
  assert.deepEqual(match("grandma's face is drooping and her speech is slurred"), ["stroke"]);
  assert.deepEqual(match("I think it is heat stroke"), ["heat"]);
  assert.deepEqual(match("he is choking"), ["choking"]);
  assert.deepEqual(match("she is having a seizure"), ["seizure"]);
  assert.deepEqual(match("my brother swallowed bleach"), ["poison"]);
  assert.deepEqual(match("bad burn on my arm"), ["burn"]);
});

import { peopleAt } from "../site/assets/js/value.js";
test("population is shared out to spots without losing or inventing people", () => {
  const box = [47.36, 8.52, 47.384, 8.556], grid = spots(box);
  const pop = { north: 47.39, west: 8.51, dlat: 1/1200, dlon: 1/1200, rows: 40, cols: 60, people: Array.from({ length: 2400 }, (_, k) => k % 7) };
  const got = peopleAt(pop, box, grid);
  let inside = 0;
  for (let r = 0; r < pop.rows; r++) for (let c = 0; c < pop.cols; c++){
    const lat = pop.north - (r + .5)*pop.dlat, lon = pop.west + (c + .5)*pop.dlon;
    if (lat >= box[0] && lat < box[0] + Math.round((box[2]-box[0])/grid.dy)*grid.dy && lon >= box[1] && lon < box[1] + grid.points.filter(p => p[0] === grid.points[0][0]).length*grid.dx) inside += pop.people[r*pop.cols + c];
  }
  assert.equal(got.length, grid.points.length);
  assert.ok(got.every(v => v >= 0));
  assert.ok(Math.abs(got.reduce((a, b) => a + b, 0) - inside) < 1e-6);
});

test("the both-to-nearest baseline is never better than one helper going alone", () => {
  for (let i = 0; i < 40; i++){
    const { home, devices } = world(), usual = nearest(home, devices, 3);
    // The Find page compares a split plan with this one-route baseline.
    assert.ok(score(home, plan(home, devices, 2)) <= score(home, [usual]) + 1e-6);
  }
});

import { understand, CUES, TRAIN } from "../site/assets/js/brain.js";
import { ALL_CARDS } from "../site/assets/js/cards.js";
import { report, ACTIONS } from "../site/assets/js/session.js";

test("every card the guide can pick exists and has steps and a source", () => {
  for (const k of [...Object.keys(CUES), ...Object.keys(TRAIN).filter(k => k !== "none"), ...Object.keys(ACTIONS)]) {
    assert.ok(ALL_CARDS[k]?.steps.length, k);
    assert.ok(ALL_CARDS[k].sources.length, k);
  }
});
test("not breathing goes straight to CPR for the right age", () => {
  for (const [said, card] of [["he is not breathing", "aed"], ["my baby is not breathing", "cpr_infant"], ["a 6 year old stopped breathing", "cpr_child"]]) {
    const r = understand(said);
    assert.equal(r.top, card, said);
    assert.ok(r.sure, said);
  }
});
test("handover notes contain only what was recorded", () => {
  const text = report({ started: 0, card: null, said: [], log: [], step: 0, steps: 0 });
  assert.ok(text.includes("Nothing recorded"));
  assert.ok(!text.includes("Card followed"));
});
