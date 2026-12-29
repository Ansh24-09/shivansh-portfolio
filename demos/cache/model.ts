/**
 * learned-cache-sim's trained eviction model, ported from src/learned.hpp.
 * Same features and same trees as the C++; model.test.ts compares the two.
 */
import { TREES } from "./model-data.ts";

const SHORT_HALF_LIFE = 4096;
const LONG_HALF_LIFE = 131072;

/** What the model knows about one item. Kept for every item, cached or not. */
export interface Usage {
  last: number;
  count: number;
  /** The last three gaps between requests, newest first. 0 means unknown. */
  gaps: readonly [number, number, number];
  /** Request counters that fade with time, one fast and one slow. */
  short: number;
  long: number;
}

type Node = { value: number } | { feature: number; threshold: number; left: Node; right: Node };

function parse(line: string): Node {
  const tokens = line.split(" ").values();
  const read = (): Node => {
    const token = tokens.next().value!;
    const feature = "abcdefgh".indexOf(token[0]!);
    if (feature === -1) return { value: Number(token) };
    return { feature, threshold: Number(token.slice(1)), left: read(), right: read() };
  };
  return read();
}

const trees = TREES.trim().split("\n").map(parse);

const decay = (elapsed: number, halfLife: number) => 2 ** (-elapsed / halfLife);

/** Call on every request for the item, hit or miss. */
export function observe(usage: Usage | undefined, now: number): Usage {
  if (!usage) return { last: now, count: 1, gaps: [0, 0, 0], short: 1, long: 1 };
  const gap = now - usage.last;
  return {
    last: now,
    count: usage.count + 1,
    gaps: [gap, usage.gaps[0], usage.gaps[1]],
    short: usage.short * decay(gap, SHORT_HALF_LIFE) + 1,
    long: usage.long * decay(gap, LONG_HALF_LIFE) + 1,
  };
}

function features(usage: Usage, now: number): number[] {
  const age = now - usage.last;
  const logAge = Math.log2(1 + age);
  const [gap1, gap2, gap3] = usage.gaps.map((gap) => (gap ? Math.log2(1 + gap) : -1)) as [number, number, number];
  return [
    logAge,
    gap1,
    gap2,
    gap3,
    Math.log2(1 + usage.count),
    usage.short * decay(age, SHORT_HALF_LIFE),
    usage.long * decay(age, LONG_HALF_LIFE),
    usage.gaps[0] ? logAge - gap1 : 0,
  ].map(Math.fround); // the C++ computes in float32
}

/** Predicted log2(1 + requests until the item is needed again). Highest is evicted. */
export function predict(usage: Usage, now: number): number {
  const row = features(usage, now);
  let total = 0;
  for (const tree of trees) {
    let node = tree;
    while ("left" in node) node = row[node.feature]! <= node.threshold ? node.left : node.right;
    total += node.value;
  }
  return total;
}
