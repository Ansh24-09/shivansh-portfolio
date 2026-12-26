import assert from "node:assert/strict";
import { test } from "node:test";
import { MAX_NODES, MIN_RATIO, check, fails, queries, type QueryName } from "./logic.ts";

const names = Object.keys(queries) as QueryName[];

test("dropping the key fails the gate for both queries, and both really got slower", () => {
  for (const name of names) {
    const v = check(name, true);
    assert.equal(v.fails, true);
    assert.ok(fails(queries[name].measuredMs.base, queries[name].measuredMs.head));
  }
});

test("Postgres's own cost estimate stays under the gate's ratio", () => {
  for (const name of names) assert.ok(check(name, true).cost < MIN_RATIO);
});

test("without the change nothing moves and the gate passes", () => {
  for (const name of names) {
    const v = check(name, false);
    assert.deepEqual([v.cost, v.model, v.measured, v.fails], [1, 1, 1, false]);
    assert.equal(v.plan, queries[name].before);
  }
});

test("the gate needs both a big enough ratio and a big enough delta", () => {
  assert.equal(fails(10, 15), true);
  assert.equal(fails(10, 14.9), false);
  assert.equal(fails(0.01, 4.43), false); // hundreds of times slower, still under 5 ms
  assert.equal(fails(100, 140), false);
});

test("published ratios agree with the published timings after rounding", () => {
  for (const name of names) {
    const q = queries[name];
    assert.ok(Math.abs(q.predictedMs.head / q.predictedMs.base - q.modelRatio) < 0.02);
  }
});

test("plans are well formed and swap the index scan for a sequential scan", () => {
  for (const name of names) {
    const { before, after } = queries[name];
    for (const { nodes } of [before, after]) {
      assert.equal(new Set(nodes.map((n) => n.id)).size, nodes.length);
      assert.equal(nodes[0].depth, 0);
      nodes.slice(1).forEach((n, i) => assert.ok(n.depth >= 1 && n.depth <= nodes[i].depth + 1));
      assert.ok(nodes.length <= MAX_NODES);
    }
    const scan = (p: typeof before) => p.nodes.find((n) => n.id === "lineitem")?.op;
    assert.deepEqual([scan(before), scan(after)], ["Index Scan", "Seq Scan"]);
    assert.ok(before.lineitemRead < 0.2 && after.lineitemRead === 1);
  }
});
