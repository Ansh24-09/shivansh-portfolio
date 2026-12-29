import assert from "node:assert/strict";
import { test } from "node:test";
import {
  FIRST_ROUND, ROUND_LENGTH, WARM_UP, advance, createChallenge, isOver, score, throwOut, type Challenge,
} from "./challenge.ts";
import type { WorkloadId } from "./logic.ts";
import { observe, predict, type Usage } from "./model.ts";

const WORKLOADS: WorkloadId[] = ["popular", "loop", "shifting"];

function finish(start: Challenge, choose: (state: Challenge) => number): Challenge {
  let state = start;
  while (!isOver(state)) state = state.choosing ? throwOut(state, choose(state)) : advance(state);
  return state;
}

/** Drops whatever `rival` would, using the verdict the game reports. */
const likeModel = (state: Challenge) => state.slots.indexOf(throwOut(state, 0).verdict!.model);
const likeBelady = (state: Challenge) => {
  const next = state.slots.map((key) => {
    const at = state.trace.indexOf(key, state.cursor + 1);
    return at === -1 ? Infinity : at;
  });
  return next.indexOf(Math.max(...next));
};

test("the port scores items exactly as the C++ simulator does", () => {
  // Printed by src/learned.hpp with the first 20 trees of model_onpolicy.txt.
  const cases = [
    { gaps: [], age: 0, expected: 19.838412671609614 },
    { gaps: [], age: 900, expected: 18.879748948003005 },
    { gaps: [1, 1, 1], age: 0, expected: 12.794568754159656 },
    { gaps: [1, 1, 1, 1], age: 900, expected: 12.342536882019273 },
    { gaps: [100, 2000, 3, 50, 7000], age: 900, expected: 12.586538156978737 },
    { gaps: [100, 2000, 3, 50, 7000, 12], age: 4, expected: 11.520259035736226 },
  ];
  for (const { gaps, age, expected } of cases) {
    let now = 5;
    let usage: Usage = observe(undefined, now);
    for (const gap of gaps) usage = observe(usage, (now += gap));
    assert.ok(Math.abs(predict(usage, now + age) - expected) < 1e-9);
  }
});

test("playing the model's choices earns the model's score", () => {
  for (const workload of WORKLOADS) {
    for (let seed = 1; seed <= 20; seed++) {
      const end = finish(createChallenge(workload, seed), likeModel);
      assert.deepEqual(end.hits, end.rivals.model);
    }
  }
});

test("nobody beats the best possible score, and a visitor can reach it", () => {
  for (const workload of WORKLOADS) {
    for (let seed = 1; seed <= 50; seed++) {
      const start = createChallenge(workload, seed);
      const best = score(start.rivals.belady);
      assert.equal(score(finish(start, likeBelady).hits), best);
      for (const slot of [0, 1, 2, 3]) assert.ok(score(finish(start, () => slot).hits) <= best);
      assert.ok(score(start.rivals.model) <= best && score(start.rivals.lru) <= best);
    }
  }
});

test("a round serves every request once and only waits on a miss", () => {
  const start = createChallenge("popular", FIRST_ROUND.popular);
  assert.equal(start.trace.length, WARM_UP + ROUND_LENGTH);
  const end = finish(start, () => 0);
  assert.equal(end.hits.length, ROUND_LENGTH);
  assert.equal(advance(end), end);
  assert.equal(throwOut(end, 0), end);
  let state = start;
  while (!state.choosing) state = advance(state);
  assert.equal(advance(state), state, "waits for a choice");
  const cleared = throwOut(state, 2);
  assert.equal(cleared.slots[2], state.trace[state.cursor]);
  assert.equal(throwOut(cleared, 1), cleared, "a second tap is ignored");
});

test("the trained model beats LRU on average for every pattern", () => {
  for (const workload of WORKLOADS) {
    let lead = 0;
    for (let seed = 1; seed <= 300; seed++) {
      const { rivals } = createChallenge(workload, seed);
      lead += score(rivals.model) - score(rivals.lru);
    }
    assert.ok(lead > 0, workload);
  }
});
