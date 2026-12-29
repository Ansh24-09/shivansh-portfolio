/**
 * Toy cache simulator behind the eviction demo. Pure functions, seeded, no DOM.
 *
 * This is an illustration of learned-cache-sim, not a port of it. The real
 * project scores objects with a LightGBM model (ported in model.ts for the challenge);
 * `predictWait` below is a small
 * hand-written estimate that plays the same role.
 *
 * Rules shared by every policy:
 * - A missed item is always cached. No policy, Belady included, may skip it
 *   (the real simulator's Belady may).
 * - Free slots fill left to right before anything is evicted.
 * - Equal scores evict the least recently requested item. For LFU that breaks
 *   ties between equal counts, and an item's count restarts when it is evicted.
 */

export type PolicyId = "lru" | "lfu" | "predictor" | "belady";
export type WorkloadId = "popular" | "shifting" | "loop";

export const OBJECTS = "ABCDEFGH".split("");
export const POLICIES: readonly PolicyId[] = ["lru", "lfu", "predictor", "belady"];
export const TRACE_LENGTH = 240;
export const CAPACITY = 4;
/** Requests between taste changes in the shifting preset. */
const SHIFT_EVERY = 40;
/** One more item than the cache holds is already enough to defeat LRU. */
const LOOP_ITEMS = 6;

/** What a policy may know about one object: when it was used and how regularly. */
interface History {
  lastSeen: number;
  /** Smoothed gap between requests; null until the object was seen twice. */
  gap: number | null;
  /** Smoothed distance of each gap from `gap`. Near zero means periodic. */
  spread: number;
}

export interface LaneEvent {
  kind: "hit" | "fill" | "evict";
  slot: number;
  evicted: string | null;
  reason: string;
}

export interface Lane {
  policy: PolicyId;
  slots: (string | null)[];
  /** Uses since each resident object was last loaded. */
  uses: Record<string, number>;
  hits: number;
  last: LaneEvent | null;
}

export interface CacheState {
  trace: string[];
  /** Number of requests served so far, and the index of the next one. */
  cursor: number;
  history: Record<string, History>;
  lanes: Lane[];
}

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/** Picks an index with probability proportional to 1 / (rank + 1). */
function zipf(count: number, random: () => number): number {
  let total = 0;
  for (let i = 0; i < count; i++) total += 1 / (i + 1);
  let target = random() * total;
  for (let i = 0; i < count; i++) {
    target -= 1 / (i + 1);
    if (target <= 0) return i;
  }
  return count - 1;
}

/** Seeds whose final hit rates sit closest to the average over 300 seeds. */
export const TYPICAL_SEED: Record<WorkloadId, number> = { popular: 102, loop: 132, shifting: 55 };

export function makeTrace(workload: WorkloadId, seed: number): string[] {
  const random = mulberry32(seed);
  let ranking = shuffled(OBJECTS, random);
  const trace: string[] = [];
  let loopPosition = 0;
  for (let i = 0; i < TRACE_LENGTH; i++) {
    if (workload === "shifting" && i > 0 && i % SHIFT_EVERY === 0) {
      ranking = shuffled(OBJECTS, random);
    }
    if (workload === "loop" && random() > 0.08) {
      trace.push(ranking[loopPosition % LOOP_ITEMS]!);
      loopPosition++;
    } else {
      trace.push(ranking[zipf(ranking.length, random)]!);
    }
  }
  return trace;
}

/** `served` requests are played up front so the demo can open mid-run. */
export function createCache(workload: WorkloadId, seed: number, served = 0): CacheState {
  let state: CacheState = {
    trace: makeTrace(workload, seed),
    cursor: 0,
    history: {},
    lanes: POLICIES.map((policy) => ({
      policy,
      slots: Array.from({ length: CAPACITY }, () => null),
      uses: {},
      hits: 0,
      last: null,
    })),
  };
  while (state.cursor < served) state = step(state);
  return state;
}

/** Estimated number of requests until an object is needed again. */
export function predictWait(history: History | undefined, now: number): number {
  if (!history) return TRACE_LENGTH;
  const age = now - history.lastSeen;
  // Seen once: assume it is rare, and rarer the longer it stays away.
  if (history.gap === null) return OBJECTS.length + age;
  // Overdue: the old rhythm no longer holds, so trust the silence instead.
  if (age > history.gap * 2) return age;
  // Periodic objects are due at gap - age. For irregular ones age says little.
  const irregularity = Math.min(1, history.spread / (history.gap * 0.4));
  return Math.max(1, history.gap - age * (1 - irregularity));
}

function nextUse(trace: string[], from: number, key: string): number {
  const index = trace.indexOf(key, from);
  return index === -1 ? Infinity : index;
}

function plural(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? "" : "s"}`;
}

/** Scores every resident; the highest score is evicted. Ties go to the least recent. */
function chooseVictim(lane: Lane, state: CacheState): { slot: number; reason: string } {
  const now = state.cursor;
  const lastSeen = (key: string) => state.history[key]?.lastSeen ?? -1;
  const score = (key: string): number => {
    switch (lane.policy) {
      case "lru":
        return now - lastSeen(key);
      case "lfu":
        return -(lane.uses[key] ?? 0);
      case "predictor":
        return predictWait(state.history[key], now);
      case "belady":
        return nextUse(state.trace, now + 1, key);
    }
  };

  let slot = 0;
  let victim = lane.slots[0]!;
  let best = score(victim);
  lane.slots.forEach((key, i) => {
    if (i === 0 || key === null) return;
    const value = score(key);
    if (value > best || (value === best && lastSeen(key) < lastSeen(victim))) {
      [slot, victim, best] = [i, key, value];
    }
  });

  const reason = {
    lru: () => `unused for ${best}`,
    lfu: () => `used only ${plural(-best, "time")}`,
    predictor: () => `back in about ${Math.round(best)}`,
    belady: () =>
      best === Infinity ? "never requested again" : `next needed in ${plural(best - now, "request")}`,
  }[lane.policy]();
  return { slot, reason };
}

function serveLane(lane: Lane, key: string, state: CacheState): Lane {
  const resident = lane.slots.indexOf(key);
  if (resident !== -1) {
    return {
      ...lane,
      hits: lane.hits + 1,
      uses: { ...lane.uses, [key]: (lane.uses[key] ?? 0) + 1 },
      last: { kind: "hit", slot: resident, evicted: null, reason: "already in cache" },
    };
  }

  const slots = [...lane.slots];
  const uses = { ...lane.uses, [key]: 1 };
  const empty = slots.indexOf(null);
  if (empty !== -1) {
    slots[empty] = key;
    return { ...lane, slots, uses, last: { kind: "fill", slot: empty, evicted: null, reason: "free slot" } };
  }

  const { slot, reason } = chooseVictim(lane, state);
  const evicted = slots[slot]!;
  delete uses[evicted];
  slots[slot] = key;
  return { ...lane, slots, uses, last: { kind: "evict", slot, evicted, reason } };
}

function observe(history: History | undefined, now: number): History {
  if (!history) return { lastSeen: now, gap: null, spread: 0 };
  const observed = now - history.lastSeen;
  if (history.gap === null) return { lastSeen: now, gap: observed, spread: observed * 0.4 };
  return {
    lastSeen: now,
    gap: history.gap + 0.35 * (observed - history.gap),
    spread: history.spread + 0.35 * (Math.abs(observed - history.gap) - history.spread),
  };
}

export function isDone(state: CacheState): boolean {
  return state.cursor >= state.trace.length;
}

/** Serves the next request in every lane. Returns the same state once the trace ends. */
export function step(state: CacheState): CacheState {
  const key = state.trace[state.cursor];
  if (key === undefined) return state;
  return {
    ...state,
    lanes: state.lanes.map((lane) => serveLane(lane, key, state)),
    history: { ...state.history, [key]: observe(state.history[key], state.cursor) },
    cursor: state.cursor + 1,
  };
}

/** Puts a visitor's request at the front of the queue and serves it. */
export function inject(state: CacheState, key: string): CacheState {
  const trace = [...state.trace];
  trace.splice(state.cursor, 0, key);
  return step({ ...state, trace });
}

export function hitRate(lane: Lane, served: number): number {
  return served === 0 ? 0 : lane.hits / served;
}
