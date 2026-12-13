import test from "node:test";
import assert from "node:assert/strict";
import { createWalkGraph } from "../site/assets/js/walk.js";

const a = [34, -117];
const b = [34, -116.999];
const c = [34.001, -116.999];
const disconnected = [34.002, -116.999];
const graph = createWalkGraph({
  nodes: [a, b, c, disconnected],
  edges: [[0, 1, 92], [1, 2, 111]],
  bounds: [33.999, -117.002, 34.003, -116.998],
});

test("route geometry follows the directed pedestrian edges", () => {
  const estimate = graph.from(a);
  assert.deepEqual(estimate.pathTo(c), [a, a, b, c, c]);
  assert.deepEqual(estimate(c), { method: "network", outbound: 203, inbound: Infinity });
  assert.equal(graph.from(c).pathTo(a), null);
});

test("outside or disconnected listings never get a walking route line", () => {
  assert.equal(graph.from(a).pathTo(disconnected), null);
  assert.equal(graph.from(a).pathTo([35, -118]), null);
  assert.deepEqual(graph.from(a).pathTo(a), [a, a]);
});
