import test from "node:test";
import assert from "node:assert/strict";
import { declutter } from "../site/assets/js/declutter.js";

test("a pin that would cover a better-ranked pin is hidden", () => {
  const shown = declutter([{ x: 100, y: 100 }, { x: 110, y: 104 }, { x: 300, y: 100 }], 30);
  assert.deepEqual(shown, [true, false, true]);
});

test("the first-ranked pin is always shown", () => {
  const stack = Array.from({ length: 12 }, () => ({ x: 50, y: 50 }));
  const shown = declutter(stack, 30);
  assert.equal(shown[0], true);
  assert.equal(shown.filter(Boolean).length, 1);
});

test("distance is measured only against pins that stay visible", () => {
  // 2 is close to 1, which is hidden by 0, but far enough from 0 to show.
  const shown = declutter([{ x: 0, y: 0 }, { x: 20, y: 0 }, { x: 40, y: 0 }], 30);
  assert.deepEqual(shown, [true, false, true]);
});

test("spread-out pins all show", () => {
  const shown = declutter([{ x: 0, y: 0 }, { x: 0, y: 40 }, { x: 40, y: 0 }], 30);
  assert.deepEqual(shown, [true, true, true]);
});
