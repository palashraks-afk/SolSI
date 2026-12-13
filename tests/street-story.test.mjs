import test from "node:test";
import assert from "node:assert/strict";
import { buildReplay, SCENARIOS } from "../site/assets/js/replay-model.js";
import { streetFrame } from "../site/assets/js/street-story.js";

test("the scroll walkthrough progresses continuously between the same route events as the replay", () => {
  const replay = buildReplay(SCENARIOS.closing, 2);
  const start = streetFrame(replay, 0);
  const approach = streetFrame(replay, 1 / 6);
  const closest = streetFrame(replay, 1 / 3);
  const planned = streetFrame(replay, 2 / 3);
  const finish = streetFrame(replay, 1);
  assert.equal(start.baselineTime, 0);
  assert.ok(approach.baselineTime > 0 && approach.baselineTime < closest.baselineTime);
  assert.equal(closest.baselineTime, closest.closestDoor.arrival);
  assert.equal(closest.plannedTime, 0);
  assert.equal(planned.plannedTime, planned.plannedDoor.arrival);
  assert.equal(finish.baselineTime, finish.nearest.end);
  assert.equal(finish.plannedTime, finish.lifegrid.end);
});

test("opening a cabinet in the scenario changes the corresponding story event", () => {
  const closing = streetFrame(buildReplay(SCENARIOS.closing), 1 / 3);
  const event = streetFrame(buildReplay(SCENARIOS.event), 1 / 3);
  assert.equal(closing.closestDoor.site.id, event.closestDoor.site.id);
  assert.equal(closing.closestDoor.reachable, false);
  assert.equal(event.closestDoor.reachable, true);
});
