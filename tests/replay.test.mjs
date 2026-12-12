import test from "node:test";
import assert from "node:assert/strict";
import { CAP, seconds } from "../site/assets/js/route.js";
import { buildReplay, doorAt, HOME, replayFrame, SITES, SCENARIOS } from "../site/assets/js/replay-model.js";

test("the shared route strategies make three distinct first choices", () => {
  const closing = buildReplay(SCENARIOS.closing);
  const event = buildReplay(SCENARIOS.event);
  const stops = comparison => comparison.runs.map(run => run.stops.map(site => site.id));
  assert.deepEqual(stops(closing).map(route => route[0]), ["A", "B", "C"]);
  assert.deepEqual(stops(closing), stops(event));
  assert.equal(closing.duration, Math.ceil(Math.max(...closing.runs.map(run => run.end))));
});

test("a failed door adds the onward leg and success includes travel back to the start", () => {
  const { runs: [closest, rule, lifegrid] } = buildReplay(SCENARIOS.closing);
  assert.deepEqual(closest.attempts.map(item => item.reachable), [false, false, true]);
  assert.equal(lifegrid.attempts.length, 1);
  const [library, court, communityCenter] = closest.stops;
  assert.equal(closest.end, seconds(HOME, library.pos) + seconds(library.pos, court.pos) +
    seconds(court.pos, communityCenter.pos) + seconds(communityCenter.pos, HOME));
  assert.ok(lifegrid.end < closest.end && lifegrid.end < rule.end);
  const { runs: [eventClosest, , eventLifegrid] } = buildReplay(SCENARIOS.event);
  assert.equal(eventClosest.attempts.length, 1);
  assert.ok(eventClosest.end < eventLifegrid.end);
});

test("replay positions and statuses follow the shared clock", () => {
  const { runs: [closest] } = buildReplay(SCENARIOS.closing);
  assert.deepEqual(replayFrame(closest, 0), { position: HOME, status: "Ready", done: false });
  const firstDoor = closest.attempts[0];
  assert.deepEqual(replayFrame(closest, firstDoor.arrival).position, firstDoor.site.pos);
  const lastDoor = closest.attempts.at(-1);
  assert.equal(replayFrame(closest, lastDoor.arrival).status, "Returning with an AED");
  const finished = replayFrame(closest, CAP);
  assert.equal(finished.status, "Returned with an AED");
  assert.ok(finished.done);
  finished.position.forEach((value, i) => assert.ok(Math.abs(value - HOME[i]) < 1e-14));
});

test("a route can finish without claiming an AED", () => {
  const { runs, duration } = buildReplay({ access: { A: false, B: false, C: false } });
  for (const run of runs) {
    assert.equal(run.returned, false);
    assert.equal(replayFrame(run, duration).status, "No AED retrieved");
  }
});

test("each map pin reveals the matching door across all planner representations", () => {
  const { runs, duration } = buildReplay(SCENARIOS.closing);
  const communityCenter = SITES.find(site => site.id === "C");
  for (const run of runs) {
    assert.equal(doorAt(run, communityCenter.id, 0), undefined);
    assert.equal(doorAt(run, communityCenter.id, duration).reachable, true);
  }
});
