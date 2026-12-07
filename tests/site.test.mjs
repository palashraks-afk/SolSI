// Run with: node --test tests/
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { plan, score, expected, nearest } from "../site/assets/js/route.js";
import { match } from "../site/assets/js/match.js";
import { clean } from "../site/assets/js/store.js";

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
  assert.equal(clean({ kind: "aed", reach: "yes", lat: 34, lon: -117, where: "a".repeat(999) }).where.length, 120);
});
