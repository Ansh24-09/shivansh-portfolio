"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import { MAX_NODES, MIN_DELTA_MS, MIN_RATIO, check, queries, type QueryName } from "./logic";

const ROW = 24;
const CELLS = 48;
/** Right edge of the bar chart, in times slower. */
const SCALE = 9.5;
const names = Object.keys(queries) as QueryName[];

const times = (n: number) => `${n.toFixed(n >= 1.995 || n === 1 ? 1 : 2)}×`;

export default function SqlDemo({ className = "" }: { className?: string }) {
  const reduced = useReducedMotion();
  const [name, setName] = useState<QueryName>("customer_order_lines");
  const [dropped, setDropped] = useState(true);
  const query = queries[name];
  const verdict = check(name, dropped);
  const { plan } = verdict;
  const lit = Math.max(1, Math.round(plan.lineitemRead * CELLS));
  const { base, head } = query.predictedMs;
  const move = reduced ? { duration: 0 } : { type: "spring" as const, stiffness: 320, damping: 32 };

  const bars = [
    { label: "Postgres cost", value: verdict.cost, color: "var(--cool)" },
    { label: "Learned model", value: verdict.model, color: "var(--ember)" },
    { label: "Measured", value: verdict.measured, color: "var(--peach)" },
  ];

  return (
    <div className={`@container w-full text-ink ${className}`}>
      <button
        type="button" aria-pressed={dropped} onClick={() => setDropped(!dropped)}
        className={`btn w-full ${dropped ? "btn-on" : ""}`} style={{ fontSize: 14 }}
      >
        <span aria-hidden className="mr-1.5 inline-block w-3">{dropped ? "✓" : "+"}</span>
        Drop lineitem&apos;s primary key
      </button>
      <div role="group" aria-label="Query to check" className="mt-2 grid grid-cols-2 gap-2">
        {names.map((n) => (
          <button
            key={n} type="button" aria-pressed={n === name} onClick={() => setName(n)}
            className={`btn ${n === name ? "btn-on" : ""}`}
            style={{ paddingInline: 4, fontSize: 13, textDecoration: n === name ? "underline" : "none", textUnderlineOffset: 4 }}
          >
            {n}
          </button>
        ))}
      </div>

      <div className="mt-3 grid gap-x-8 gap-y-3 @min-[560px]:grid-cols-2">
        <div>
          <p className="text-[13px] text-muted">{query.about}</p>
          <ul className="relative mt-1" style={{ height: MAX_NODES * ROW }} aria-label="Query plan">
            <AnimatePresence initial={false}>
              {plan.nodes.map((node, i) => (
                <motion.li
                  key={`${name}-${node.id}`}
                  className="absolute left-0 flex items-center whitespace-nowrap text-[14px]"
                  style={{ height: ROW }}
                  initial={{ opacity: 0, y: i * ROW, x: node.depth * 18 + 12 }}
                  animate={{ opacity: 1, y: i * ROW, x: node.depth * 18 }}
                  exit={{ opacity: 0, transition: { duration: reduced ? 0 : 0.12 } }}
                  transition={move}
                >
                  <span aria-hidden className="mr-2 h-3 w-2.5 -translate-y-1 rounded-bl border-b border-l border-muted" />
                  <span className={node.added ? "text-ember" : ""}>{node.op}</span>
                  {node.on && <span className="ml-1.5 text-muted">on {node.on}</span>}
                  {node.added && <span className="ml-1.5 text-[13px] text-ember">(new)</span>}
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
          <div aria-hidden className="mt-1 flex h-3 gap-px">
            {Array.from({ length: CELLS }, (_, i) => (
              <motion.span
                key={i} className="flex-1 rounded-[1px]" initial={false}
                animate={{ backgroundColor: i < lit ? (dropped ? "var(--ember)" : "var(--cool)") : "var(--line)" }}
                transition={{ duration: reduced ? 0 : 0.15, delay: reduced ? 0 : i * 0.012 }}
              />
            ))}
          </div>
          <p className="mt-1 text-[13px] text-muted">
            {dropped
              ? "Reads all 600,000 rows of lineitem"
              : `Reads about ${plan.lineitemRead < 0.01 ? "1%" : `${Math.round(plan.lineitemRead * 100)}%`} of lineitem's 600,000 rows`}
          </p>
        </div>

        <div>
          <p className="text-[13px] text-muted">How much slower? The line marks the {MIN_RATIO}× limit.</p>
          <dl className="mt-1">
            {bars.map((bar) => (
              <div key={bar.label} className="flex h-7 items-center gap-2 text-[13px]">
                <dt className="w-24 shrink-0">{bar.label}</dt>
                <dd className="flex flex-1 items-center gap-2">
                  <span aria-hidden className="relative h-3.5 flex-1 bg-line/50">
                    <motion.span
                      className="absolute inset-0 origin-left" style={{ backgroundColor: bar.color }}
                      initial={false} animate={{ scaleX: bar.value / SCALE }} transition={move}
                    />
                    <span className="absolute -inset-y-1.5 w-0.5 bg-ink" style={{ left: `${(MIN_RATIO / SCALE) * 100}%` }} />
                  </span>
                  <span className="w-11 text-right text-[15px] tabular-nums">{times(bar.value)}</span>
                </dd>
              </div>
            ))}
          </dl>
          <div className="mt-2 min-h-[66px]" aria-live="polite">
            <p className="display text-xl leading-tight" style={{ color: verdict.fails ? "var(--ember)" : "var(--cool)" }}>
              <span aria-hidden>{verdict.fails ? "✕ " : "✓ "}</span>
              {verdict.fails ? "Check fails" : "Check passes"}
            </p>
            <p className="text-[13px] leading-snug text-muted">
              {verdict.fails
                ? `Predicted ${base} to ${head} ms, over both limits (${MIN_RATIO}× and ${MIN_DELTA_MS} ms). Postgres's cost barely moves.`
                : "The plan is the same before and after, so there is nothing to flag."}
            </p>
          </div>
        </div>
      </div>
      <p className="mt-2 text-sm text-muted">
        A toy replay of one recorded run, not the live tool. It did not reproduce on an Apple M3.
      </p>
    </div>
  );
}
