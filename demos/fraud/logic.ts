// Pure logic for the fraud demo. Pipeline order, hard limits, rule points, thresholds
// and breaker behaviour follow github.com/Ansh24-09/fraud-scoring-gateway.
// `modelScore` is a hand-set toy formula standing in for the LightGBM model.

export type Payment = {
  amount: number;
  /** Earlier payments on this card in the last minute, each at a different merchant. */
  recent: number;
  newMerchant: boolean;
  foreign: boolean;
};
export type Decision = "APPROVE" | "REVIEW" | "DECLINE";
export type Path = "hard_rule" | "model" | "rules_fallback";
export type Outcome = {
  decision: Decision;
  path: Path;
  /** Index in the pipeline where the payment stopped: 0 hard rules, 1 velocity, 3 decision. */
  stoppedAt: 0 | 1 | 3;
  /** Null when a hard rule declined before anything was scored. */
  score: number | null;
  thresholds: { review: number; decline: number } | null;
  reasons: string[];
};

export const AMOUNT_CAP = 10_000;
export const VELOCITY_CAP = 10;
/** The demo card's average payment. */
export const USUAL_AMOUNT = 60;
/** Set on validation data in the repo: 1% and 0.1% false-positive rate. */
export const MODEL_THRESHOLDS = { review: 0.0373, decline: 0.2574 };
export const RULE_THRESHOLDS = { review: 0.5, decline: 0.88 };

const sigmoid = (x: number) => 1 / (1 + Math.exp(-x));

export function modelScore(p: Payment): number {
  let z = -8;
  z += 0.6 * Math.log10(p.amount / USUAL_AMOUNT);
  z += 1.2 * p.recent;
  if (p.recent >= 4) z += 3;
  if (p.newMerchant) z += 1.7;
  if (p.foreign) z += 3.5;
  // Tiny charges in quick succession look like someone testing a stolen card.
  if (p.amount < 10 && p.recent >= 1) z += 3;
  return sigmoid(z);
}

/** The repo's additive rules, for an online electronics purchase in the afternoon. */
export function ruleScore(p: Payment): { score: number; reasons: string[] } {
  let points = 0;
  const reasons: string[] = [];
  const hit = (reason: string, value: number) => {
    points += value;
    reasons.push(reason);
  };
  const ratio = p.amount / USUAL_AMOUNT;

  if (p.amount > 2000) hit("large amount", 2);
  else if (p.amount > 800) hit("elevated amount", 1);
  if (p.foreign) {
    hit("foreign country", 1);
    if (p.amount > 500) hit("large amount abroad", 1);
  }
  hit("high-risk category online", 1);
  if (p.recent >= 4) hit("many payments this hour", 2);
  if (p.recent >= 2) hit("many payments this minute", 2);
  if (ratio > 5) hit("far above usual amount", 1.5);
  if (p.recent >= 3) hit("many merchants this hour", 1);
  if (p.newMerchant) {
    if (p.amount > 500) hit("large amount at a new merchant", 1);
    if (ratio > 3) hit("spike at a new high-risk merchant", 1.5);
  }
  return { score: sigmoid(points - 4), reasons };
}

export function decide(p: Payment, modelAvailable: boolean): Outcome {
  const hard = (stoppedAt: 0 | 1, reason: string): Outcome => ({
    decision: "DECLINE",
    path: "hard_rule",
    stoppedAt,
    score: null,
    thresholds: null,
    reasons: [reason],
  });
  if (p.amount > AMOUNT_CAP) return hard(0, "over the $10,000 hard limit");
  if (p.recent + 1 >= VELOCITY_CAP) return hard(1, "10 payments in one minute");

  const rules = ruleScore(p);
  const score = modelAvailable ? modelScore(p) : rules.score;
  const thresholds = modelAvailable ? MODEL_THRESHOLDS : RULE_THRESHOLDS;
  return {
    decision: score >= thresholds.decline ? "DECLINE" : score >= thresholds.review ? "REVIEW" : "APPROVE",
    path: modelAvailable ? "model" : "rules_fallback",
    stoppedAt: 3,
    score,
    thresholds,
    reasons: rules.reasons,
  };
}

// Circuit breaker, advanced one model call at a time.

export const WINDOW = 50;
export const FAILURE_RATE = 0.5;
export const PROBES = 3;
/** Ticks to wait before probing again; stands in for the 2 second cooldown. */
export const COOLDOWN_TICKS = 16;

export type Breaker = {
  state: "closed" | "open" | "half_open";
  /** Recent calls, oldest first. True means the call ran over its time budget. */
  calls: boolean[];
  waited: number;
  probesOk: number;
};

export const healthyBreaker: Breaker = {
  state: "closed",
  calls: Array<boolean>(WINDOW).fill(false),
  waited: 0,
  probesOk: 0,
};

const tripped: Breaker = { state: "open", calls: [], waited: 0, probesOk: 0 };

export function tick(b: Breaker, slow: boolean): Breaker {
  if (b.state === "open") {
    const waited = b.waited + 1;
    return waited >= COOLDOWN_TICKS ? { ...b, state: "half_open", waited: 0, probesOk: 0 } : { ...b, waited };
  }
  if (b.state === "half_open") {
    if (slow) return tripped;
    const probesOk = b.probesOk + 1;
    return probesOk >= PROBES ? { state: "closed", calls: [], waited: 0, probesOk: 0 } : { ...b, probesOk };
  }
  const calls = [...b.calls, slow].slice(-WINDOW);
  const failures = calls.filter(Boolean).length;
  return calls.length >= WINDOW && failures / calls.length >= FAILURE_RATE ? tripped : { ...b, calls };
}

/** True when more ticks would not change what the visitor sees. */
export function settled(b: Breaker, slow: boolean): boolean {
  if (slow) return b.state === "open";
  return b.state === "closed" && b.calls.length === WINDOW && !b.calls.includes(true);
}

export function settle(b: Breaker, slow: boolean): Breaker {
  let next = b;
  while (!settled(next, slow)) next = tick(next, slow);
  return next;
}
