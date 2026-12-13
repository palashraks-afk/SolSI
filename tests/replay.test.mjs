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

test("each strategy assigns separate cabinets to two helpers before outcomes are known", () => {
  const closing = buildReplay(SCENARIOS.closing, 2);
  const event = buildReplay(SCENARIOS.event, 2);
  const assigned = replay => replay.runs.map(team => team.helpers.map(helper => helper.stops.map(site => site.id)));
  assert.deepEqual(assigned(closing), assigned(event));
  for (const team of closing.runs) {
    assert.equal(team.helpers.length, 2);
    assert.ok(team.helpers.every(helper => helper.stops.length > 0));
    const stops = team.helpers.flatMap(helper => helper.stops.map(site => site.id));
    assert.equal(new Set(stops).size, stops.length);
  }
});

test("two-helper teams finish on the first return or when they finish searching", () => {
  const event = buildReplay(SCENARIOS.event, 2);
  for (const team of event.runs) {
    const returns = team.helpers.filter(helper => helper.returned);
    assert.ok(returns.length > 0);
    assert.equal(team.returned, true);
    assert.equal(team.end, Math.min(...returns.map(helper => helper.end)));
  }
  const closed = { access: { A: false, B: false, C: false } };
  for (const team of buildReplay(closed, 2).runs) {
    assert.equal(team.returned, false);
    assert.equal(team.end, Math.max(...team.helpers.map(helper => helper.end)));
  }
});

test("changing one access estimate changes Lifegrid's first stop without changing baselines or observed access", () => {
  for (const helperCount of [1, 2]) {
    const original = buildReplay(SCENARIOS.closing, helperCount);
    const edited = buildReplay(SCENARIOS.closing, helperCount, { siteId: "A", probability: 1 });
    assert.deepEqual(edited.runs.slice(0, 2), original.runs.slice(0, 2));
    const lifegrid = replay => replay.runs.find(run => run.id === "lifegrid");
    const firstStops = replay => lifegrid(replay).helpers.map(helper => helper.stops[0].id).sort();
    assert.deepEqual(firstStops(original), helperCount === 1 ? ["C"] : ["A", "C"]);
    assert.deepEqual(firstStops(edited), helperCount === 1 ? ["A"] : ["A", "B"]);
    const visits = lifegrid(edited).helpers.flatMap(helper => helper.attempts);
    assert.equal(visits.find(visit => visit.site.id === "A").reachable, false);
    assert.ok(visits.every(visit => visit.reachable === SCENARIOS.closing.access[visit.site.id]));
  }
});

test("invalid or unknown estimates keep the example plan", () => {
  const original = buildReplay(SCENARIOS.closing);
  for (const edit of [{ siteId: "A", probability: 1.1 }, { siteId: "A", probability: NaN }, { siteId: "D", probability: .8 }]) {
    assert.deepEqual(buildReplay(SCENARIOS.closing, 1, edit), original);
  }
});
