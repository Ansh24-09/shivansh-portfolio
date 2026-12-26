// Data and gate logic for the SQL demo. Every timing and ratio is from the README of
// github.com/Ansh24-09/sql-regression-detector (one Linux machine, lineitem's primary key dropped).

export type QueryName = "customer_order_lines" | "shipping_priority";
export type PlanNode = {
  /** Stable across plans, so a node that survives moves instead of being redrawn. */
  id: string;
  depth: number;
  op: string;
  on?: string;
  /** Only present in the plan after the change. */
  added?: boolean;
};
export type Plan = {
  nodes: PlanNode[];
  /** Share of lineitem's rows the scan has to read, 0 to 1. */
  lineitemRead: number;
};
export type Query = {
  name: QueryName;
  about: string;
  predictedMs: { base: number; head: number };
  measuredMs: { base: number; head: number };
  /** Slowdown the learned model predicts and Postgres's own cost implies, as published. */
  modelRatio: number;
  costRatio: number;
  before: Plan;
  after: Plan;
};

export const MIN_RATIO = 1.5;
export const MIN_DELTA_MS = 5;

const LINEITEM_ROWS = 600_000;

export const queries: Record<QueryName, Query> = {
  customer_order_lines: {
    name: "customer_order_lines",
    about: "Every line item one big customer has ordered",
    predictedMs: { base: 4.13, head: 32.18 },
    measuredMs: { base: 3.99, head: 35.92 },
    modelRatio: 7.78,
    costRatio: 1.11,
    before: {
      lineitemRead: 4_400 / LINEITEM_ROWS,
      nodes: [
        { id: "join", depth: 0, op: "Nested Loop" },
        { id: "orders", depth: 1, op: "Bitmap Heap Scan", on: "orders" },
        { id: "lineitem", depth: 1, op: "Index Scan", on: "lineitem" },
      ],
    },
    after: {
      lineitemRead: 1,
      nodes: [
        { id: "join", depth: 0, op: "Hash Join", added: true },
        { id: "lineitem", depth: 1, op: "Seq Scan", on: "lineitem", added: true },
        { id: "hash", depth: 1, op: "Hash", added: true },
        { id: "orders", depth: 2, op: "Bitmap Heap Scan", on: "orders" },
      ],
    },
  },
  shipping_priority: {
    name: "shipping_priority",
    about: "The ten most valuable orders still to ship",
    predictedMs: { base: 34.82, head: 83.73 },
    measuredMs: { base: 41.28, head: 69.61 },
    modelRatio: 2.4,
    costRatio: 1.09,
    before: {
      // About 14,400 matching orders with 4 line items each.
      lineitemRead: (14_415 * 4) / LINEITEM_ROWS,
      nodes: [
        { id: "top", depth: 0, op: "Sort and limit" },
        { id: "join", depth: 1, op: "Nested Loop" },
        { id: "orders", depth: 2, op: "Hash Join", on: "orders, customer" },
        { id: "lineitem", depth: 2, op: "Index Scan", on: "lineitem" },
      ],
    },
    after: {
      lineitemRead: 1,
      nodes: [
        { id: "top", depth: 0, op: "Sort and limit" },
        { id: "join", depth: 1, op: "Hash Join", added: true },
        { id: "lineitem", depth: 2, op: "Seq Scan", on: "lineitem", added: true },
        { id: "hash", depth: 2, op: "Hash", added: true },
        { id: "orders", depth: 3, op: "Hash Join", on: "orders, customer" },
      ],
    },
  },
};

export const MAX_NODES = Math.max(...Object.values(queries).flatMap((q) => [q.before.nodes.length, q.after.nodes.length]));

/** The gate's rule: slower by enough of a factor and by enough milliseconds. */
export function fails(baseMs: number, headMs: number, ratio = headMs / baseMs): boolean {
  return ratio >= MIN_RATIO && headMs - baseMs >= MIN_DELTA_MS;
}

export type Verdict = {
  plan: Plan;
  /** Slowdown factors: 1 means no change. */
  cost: number;
  model: number;
  measured: number;
  fails: boolean;
};

export function check(name: QueryName, keyDropped: boolean): Verdict {
  const q = queries[name];
  if (!keyDropped) return { plan: q.before, cost: 1, model: 1, measured: 1, fails: false };
  return {
    plan: q.after,
    cost: q.costRatio,
    model: q.modelRatio,
    measured: q.measuredMs.head / q.measuredMs.base,
    fails: fails(q.predictedMs.base, q.predictedMs.head, q.modelRatio),
  };
}
