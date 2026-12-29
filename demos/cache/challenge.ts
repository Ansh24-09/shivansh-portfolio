/**
 * The game behind the cache demo. The visitor clears a full cache by hand while
 * the trained model, LRU and Belady serve the same requests from the same start.
 * Pure functions, seeded, no DOM.
 */
import { CAPACITY, makeTrace, type WorkloadId } from "./logic.ts";
import { observe, predict, type Usage } from "./model.ts";

export type RivalId = "model" | "lru" | "belady";

/** Requests served before the round, so everyone has some history to go on. */
export const WARM_UP = 24;
export const ROUND_LENGTH = 24;

/** First rounds whose model, LRU and Belady hits sit closest to their averages. */
export const FIRST_ROUND: Record<WorkloadId, number> = { popular: 42, loop: 9, shifting: 74 };

type Usages = Record<string, Usage>;

export interface Challenge {
  /** Warm-up requests followed by the round. */
  trace: string[];
  /** Index into `trace` of the request being served. */
  cursor: number;
  slots: string[];
  usages: Usages;
  /** The visitor's hits so far, one entry per request in the round. */
  hits: boolean[];
  /** True while a missed item waits for the visitor to clear a slot. */
  choosing: boolean;
  /** What the visitor and the model would each have thrown out last time. */
  verdict: { dropped: string; model: string } | null;
  rivals: Record<RivalId, boolean[]>;
}

/** The slot to clear: highest score, and the least recently used one on a tie. */
function pick(slots: string[], usages: Usages, score: (key: string) => number): number {
  let best = 0;
  for (let i = 1; i < slots.length; i++) {
    const difference = score(slots[i]!) - score(slots[best]!);
    if (difference > 0 || (difference === 0 && usages[slots[i]!]!.last < usages[slots[best]!]!.last)) best = i;
  }
  return best;
}

function choose(rival: RivalId, slots: string[], usages: Usages, trace: string[], now: number): number {
  return pick(slots, usages, (key) => {
    if (rival === "model") return predict(usages[key]!, now);
    if (rival === "lru") return now - usages[key]!.last;
    const next = trace.indexOf(key, now + 1);
    return next === -1 ? trace.length : next;
  });
}

function replace(slots: string[], slot: number, key: string): string[] {
  return slots.map((held, i) => (i === slot ? key : held));
}

function play(rival: RivalId, trace: string[], from: number, start: { slots: string[]; usages: Usages }) {
  let { slots, usages } = start;
  const hits: boolean[] = [];
  for (let now = from; now < trace.length; now++) {
    const key = trace[now]!;
    usages = { ...usages, [key]: observe(usages[key], now) };
    const hit = slots.includes(key);
    hits.push(hit);
    if (hit) continue;
    if (slots.length < CAPACITY) slots = [...slots, key];
    else slots = replace(slots, choose(rival, slots, usages, trace, now), key);
  }
  return { slots, usages, hits };
}

export function createChallenge(workload: WorkloadId, seed: number): Challenge {
  const trace = makeTrace(workload, seed).slice(0, WARM_UP + ROUND_LENGTH);
  // LRU runs the warm-up, so nobody starts from a cache their rival prepared.
  const { slots, usages } = play("lru", trace.slice(0, WARM_UP), 0, { slots: [], usages: {} });
  const rival = (id: RivalId) => play(id, trace, WARM_UP, { slots, usages }).hits;
  return arrive({
    trace,
    cursor: WARM_UP,
    slots,
    usages,
    hits: [],
    choosing: false,
    verdict: null,
    rivals: { model: rival("model"), lru: rival("lru"), belady: rival("belady") },
  });
}

/** Records the request under the cursor as a hit, or as a miss that needs a slot. */
function arrive(state: Challenge): Challenge {
  const key = state.trace[state.cursor];
  if (key === undefined) return state;
  const hit = state.slots.includes(key);
  return {
    ...state,
    usages: { ...state.usages, [key]: observe(state.usages[key], state.cursor) },
    hits: [...state.hits, hit],
    choosing: !hit,
  };
}

/** Moves on to the next request. Does nothing while a choice is due or after the end. */
export function advance(state: Challenge): Challenge {
  if (state.choosing || isOver(state)) return state;
  return arrive({ ...state, cursor: state.cursor + 1 });
}

/** The visitor throws out one slot to make room for the missed item. */
export function throwOut(state: Challenge, slot: number): Challenge {
  if (!state.choosing) return state;
  const { slots, usages, trace, cursor } = state;
  return {
    ...state,
    slots: replace(slots, slot, trace[cursor]!),
    choosing: false,
    verdict: { dropped: slots[slot]!, model: slots[choose("model", slots, usages, trace, cursor)]! },
  };
}

export function isOver(state: Challenge): boolean {
  return state.cursor >= state.trace.length;
}

export const score = (hits: boolean[]) => hits.filter(Boolean).length;
