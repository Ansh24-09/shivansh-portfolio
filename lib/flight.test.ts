import assert from "node:assert/strict";
import { test } from "node:test";
import { flight, journey, seat } from "./flight.ts";

const floors = [900, 1750, 3100, 4500];

test("bars rest on each stop while its chart is being read", () => {
  assert.equal(journey(0, 900, floors), 0);
  // Floor at 85% of the screen, then at 30%.
  for (let k = 1; k < floors.length; k++) {
    assert.equal(journey(floors[k] - 765, 900, floors), k);
    assert.equal(journey(floors[k] - 271, 900, floors), k);
  }
});

test("the journey never runs backwards, even when stops are close together", () => {
  for (const f of [floors, [900, 1000, 1100]]) {
    let last = 0;
    for (let y = 0; y < 5000; y += 10) {
      const at = journey(y, 900, f);
      assert.ok(at >= last && at <= f.length - 1);
      last = at;
    }
    assert.equal(last, f.length - 1);
  }
});

test("every bar starts and finishes each journey", () => {
  for (const order of [0, 0.5, 1]) {
    assert.equal(flight(0, order), 0);
    assert.equal(flight(1, order), 1);
  }
});

test("bars split evenly into groups with no gaps", () => {
  for (const groups of [2, 3, 4, 5]) {
    const seen = Array.from({ length: groups }, () => 0);
    for (let n = 0; n < 416; n++) {
      const s = seat(n, 416, groups);
      assert.equal(s.index, seen[s.group]++);
      assert.ok(s.index < s.size);
    }
    assert.ok(Math.max(...seen) - Math.min(...seen) <= 1);
  }
});
