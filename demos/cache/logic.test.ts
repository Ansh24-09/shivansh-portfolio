import assert from "node:assert/strict";
import { test } from "node:test";
import {
  CAPACITY, OBJECTS, POLICIES, TRACE_LENGTH, createCache, inject, isDone, makeTrace, predictWait, step,
  type CacheState, type PolicyId, type WorkloadId,
} from "./logic.ts";

const WORKLOADS: WorkloadId[] = ["popular", "loop", "shifting"];

function finish(state: CacheState): CacheState {
  let current = state;
  while (!isDone(current)) current = step(current);
  return current;
}

function meanHits(workload: WorkloadId, policy: PolicyId): number {
  let total = 0;
  for (let seed = 1; seed <= 100; seed++) {
    total += finish(createCache(workload, seed)).lanes.find((lane) => lane.policy === policy)!.hits;
  }
  return total / 100 / TRACE_LENGTH;
}

/** Fewest misses possible, by exhaustive search over cache contents. */
function optimalHits(trace: string[]): number {
  let best = new Map<string, number>([["", 0]]);
  for (const key of trace) {
    const next = new Map<string, number>();
    const keep = (content: string[], hits: number) => {
      const id = [...content].sort().join("");
      next.set(id, Math.max(next.get(id) ?? -1, hits));
    };
    for (const [id, hits] of best) {
      const content = id.split("").filter(Boolean);
      if (content.includes(key)) keep(content, hits + 1);
      else if (content.length < CAPACITY) keep([...content, key], hits);
      else for (const out of content) keep([...content.filter((k) => k !== out), key], hits);
    }
    best = next;
  }
  return Math.max(...best.values());
}

test("Belady matches an exhaustive search for the optimum", () => {
  for (const workload of WORKLOADS) {
    for (let seed = 1; seed <= 20; seed++) {
      const belady = finish(createCache(workload, seed)).lanes.find((lane) => lane.policy === "belady")!;
      assert.equal(belady.hits, optimalHits(makeTrace(workload, seed)));
    }
  }
});

test("LRU evicts the least recent and LFU the least used", () => {
  let state: CacheState = { ...createCache("popular", 1), trace: "AABBACDE".split("") };
  state = finish(state);
  const last = (policy: PolicyId) => state.lanes.find((lane) => lane.policy === policy)!.last;
  // At E: last uses are B(3) A(4) C(5) D(6); counts are A3 B2 C1 D1.
  assert.equal(last("lru")?.evicted, "B");
  assert.equal(last("lfu")?.evicted, "C");
  assert.equal(last("belady")?.kind, "evict");
});

test("lanes never hold duplicates and always hold the item just requested", () => {
  for (const workload of WORKLOADS) {
    let state = createCache(workload, 3);
    while (!isDone(state)) {
      state = step(state);
      for (const lane of state.lanes) {
        const held = lane.slots.filter((key) => key !== null);
        assert.equal(new Set(held).size, held.length);
        assert.ok(held.includes(state.trace[state.cursor - 1]!));
        assert.deepEqual(Object.keys(lane.uses).sort(), [...held].sort());
      }
    }
  }
});

test("a periodic item is expected back on schedule", () => {
  const periodic = { lastSeen: 10, gap: 6, spread: 0 };
  assert.equal(predictWait(periodic, 12), 4);
  assert.equal(predictWait(periodic, 40), 30);
});

test("the presets show what their labels claim", () => {
  assert.ok(meanHits("loop", "lru") < 0.15, "LRU collapses on the loop");
  assert.ok(meanHits("shifting", "lfu") < meanHits("shifting", "lru"), "LFU clings to old favourites");
});

test("a visitor's request is served next in every lane", () => {
  const before = createCache("popular", 1, 20);
  const after = inject(before, OBJECTS[7]!);
  assert.equal(after.cursor, 21);
  assert.equal(after.trace[20], OBJECTS[7]);
  assert.equal(after.trace.length, TRACE_LENGTH + 1);
  assert.equal(after.lanes.length, POLICIES.length);
  assert.equal(before.trace.length, TRACE_LENGTH);
});
