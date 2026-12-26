import assert from "node:assert/strict";
import { test } from "node:test";
import {
  COOLDOWN_TICKS, PROBES, WINDOW, decide, healthyBreaker, modelScore, ruleScore, settle, tick,
  type Breaker, type Payment,
} from "./logic.ts";

const usual: Payment = { amount: 40, recent: 0, newMerchant: false, foreign: false };
const run = (b: Breaker, slow: boolean, n: number) => {
  for (let i = 0; i < n; i++) b = tick(b, slow);
  return b;
};

test("an ordinary payment is approved by the model and by the rules", () => {
  assert.equal(decide(usual, true).decision, "APPROVE");
  assert.equal(decide(usual, false).decision, "APPROVE");
});

test("hard limits decline before scoring, whichever scorer is active", () => {
  for (const available of [true, false]) {
    const amount = decide({ ...usual, amount: 10_001 }, available);
    assert.deepEqual([amount.decision, amount.path, amount.stoppedAt, amount.score], ["DECLINE", "hard_rule", 0, null]);
    const velocity = decide({ ...usual, recent: 9 }, available);
    assert.deepEqual([velocity.decision, velocity.path, velocity.stoppedAt], ["DECLINE", "hard_rule", 1]);
  }
});

test("limits are exact: $10,000 and the ninth payment still get scored", () => {
  assert.equal(decide({ ...usual, amount: 10_000 }, true).path, "model");
  assert.equal(decide({ ...usual, recent: 8 }, true).path, "model");
});

test("the opening payment is REVIEW with the model and APPROVE on fallback", () => {
  const p = { amount: 250, recent: 0, newMerchant: true, foreign: true };
  assert.equal(decide(p, true).decision, "REVIEW");
  assert.equal(decide(p, false).decision, "APPROVE");
});

test("a burst of tiny charges is declined by the model", () => {
  assert.equal(decide({ amount: 2, recent: 4, newMerchant: true, foreign: false }, true).decision, "DECLINE");
});

test("rule points match the repo", () => {
  // 1 foreign + 1 large abroad + 1 elevated + 1 high-risk + 1.5 spike + 1 new large + 1.5 new spike = 8
  const r = ruleScore({ amount: 900, recent: 0, newMerchant: true, foreign: true });
  assert.ok(Math.abs(r.score - 1 / (1 + Math.exp(-4))) < 1e-12);
  assert.equal(r.reasons.length, 7);
});

test("more recent payments, a new merchant or a foreign card never lower the model score", () => {
  for (const amount of [1, 9, 60, 800, 9000])
    for (let recent = 0; recent < 9; recent++)
      for (const newMerchant of [false, true])
        for (const foreign of [false, true]) {
          const p = { amount, recent, newMerchant, foreign };
          const s = modelScore(p);
          assert.ok(s > 0 && s < 1);
          assert.ok(modelScore({ ...p, recent: recent + 1 }) >= s);
          assert.ok(modelScore({ ...p, newMerchant: true }) >= s);
          assert.ok(modelScore({ ...p, foreign: true }) >= s);
        }
});

test("the breaker opens at half slow calls, not before", () => {
  assert.equal(run(healthyBreaker, true, WINDOW / 2 - 1).state, "closed");
  assert.equal(run(healthyBreaker, true, WINDOW / 2).state, "open");
});

test("a fresh window needs 50 calls before it can open", () => {
  const fresh: Breaker = { state: "closed", calls: [], waited: 0, probesOk: 0 };
  assert.equal(run(fresh, true, WINDOW - 1).state, "closed");
  assert.equal(run(fresh, true, WINDOW).state, "open");
});

test("the breaker probes after the cooldown, reopens if still slow, closes after good probes", () => {
  const half = run(run(healthyBreaker, true, WINDOW / 2), true, COOLDOWN_TICKS);
  assert.equal(half.state, "half_open");
  assert.equal(tick(half, true).state, "open");
  assert.equal(run(half, false, PROBES).state, "closed");
});

test("settling reaches an open breaker when slow and a healthy one when fast", () => {
  const open = settle(healthyBreaker, true);
  assert.equal(open.state, "open");
  assert.deepEqual(settle(open, false), healthyBreaker);
});
