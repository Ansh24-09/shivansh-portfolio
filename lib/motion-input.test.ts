import assert from "node:assert/strict";
import { test } from "node:test";
import { tiltToPosition } from "./motion-input.ts";

test("a phone held normally sits in the middle", () => {
  assert.deepEqual(tiltToPosition(45, 0), { x: 0.5, y: 0.5 });
});
test("tilting right moves right, and stops at the edge", () => {
  assert.ok(tiltToPosition(45, 10).x > 0.5);
  assert.equal(tiltToPosition(45, 90).x, 1);
  assert.equal(tiltToPosition(45, -90).x, 0);
});
test("landscape swaps the axes", () => {
  assert.ok(tiltToPosition(10, -45, 90).x > 0.5);
  assert.ok(tiltToPosition(-10, 45, 270).x > 0.5);
  assert.equal(tiltToPosition(0, -45, 90).y, 0.5);
});
