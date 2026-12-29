"use client";

import { AnimatePresence, motion, useInView } from "motion/react";
import { useEffect, useRef, useState } from "react";
import {
  OBJECTS,
  TYPICAL_SEED,
  createCache,
  hitRate,
  inject,
  isDone,
  step,
  type CacheState,
  type Lane,
  type PolicyId,
  type WorkloadId,
} from "./logic";
import { useReducedMotion } from "./useReducedMotion";

const STEP_MS = 850;
const WARM_UP = 24;
const TRAIL = 14;
/** Older trail columns are hidden when the demo is narrow. */
const NARROW_TRAIL = 8;

const PRESETS: { id: WorkloadId; label: string; note: string }[] = [
  { id: "popular", label: "Popular", note: "A few items get most requests." },
  { id: "loop", label: "Loop", note: "Six items take turns in four slots." },
  { id: "shifting", label: "Shifting", note: "Favourites change every 40 requests." },
];

const POLICY: Record<PolicyId, { name: string; rule: string; color: string }> = {
  lru: { name: "LRU", rule: "drops the longest unused", color: "var(--cool)" },
  lfu: { name: "LFU", rule: "drops the least used", color: "var(--cool)" },
  predictor: { name: "Predicted", rule: "drops the one expected back last", color: "var(--ember)" },
  belady: { name: "Belady", rule: "sees the future, the upper limit", color: "var(--peach)" },
};

/** Hits and misses for the last requests, oldest first, kept beside the simulation. */
type Trail = { index: number; key: string; hits: Record<PolicyId, boolean> }[];
type Run = { cache: CacheState; trail: Trail };

function record(run: Run, cache: CacheState): Run {
  if (cache === run.cache) return run;
  const index = cache.cursor - 1;
  const hits = Object.fromEntries(
    cache.lanes.map((lane) => [lane.policy, lane.last?.kind === "hit"]),
  ) as Record<PolicyId, boolean>;
  return { cache, trail: [...run.trail, { index, key: cache.trace[index]!, hits }].slice(-TRAIL) };
}

function openRun(workload: WorkloadId): Run {
  let run: Run = { cache: createCache(workload, TYPICAL_SEED[workload], WARM_UP - TRAIL), trail: [] };
  for (let i = 0; i < TRAIL; i++) run = record(run, step(run.cache));
  return run;
}

function describe(lane: Lane, key: string): string {
  const { name } = POLICY[lane.policy];
  if (lane.last?.kind === "evict") return `${name} dropped ${lane.last.evicted} (${lane.last.reason}).`;
  return lane.last?.kind === "hit" ? `${name} already had ${key}.` : `${name} had a free slot for ${key}.`;
}

const hiddenWhenNarrow = (column: number) => (column < TRAIL - NARROW_TRAIL ? "hidden @xl:flex" : "flex");

export default function WatchCache() {
  const root = useRef<HTMLDivElement>(null);
  const inView = useInView(root, { amount: 0.3 });
  const reduced = useReducedMotion();
  const [workload, setWorkload] = useState<WorkloadId>("popular");
  const [run, setRun] = useState<Run>(() => openRun("popular"));
  const [playing, setPlaying] = useState(true);

  const { cache, trail } = run;
  const done = isDone(cache);
  const active = playing && inView && !reduced && !done;

  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => setRun((r) => record(r, step(r.cache))), STEP_MS);
    return () => clearInterval(timer);
  }, [active]);

  function choose(next: WorkloadId) {
    setWorkload(next);
    setRun(openRun(next));
    setPlaying(true);
  }

  function request(key: string) {
    // Hold still afterwards, so the visitor can see what their request did.
    setPlaying(false);
    setRun((r) => record(r, inject(r.cache, key)));
  }

  function advance() {
    if (done) choose(workload);
    else if (reduced) setRun((r) => record(r, step(r.cache)));
    else setPlaying((p) => !p);
  }

  const latest = trail.at(-1)!;
  const lane = (policy: PolicyId) => cache.lanes.find((l) => l.policy === policy)!;
  const controlLabel = done ? "Restart" : reduced ? "Next" : playing ? "Pause" : "Play";

  return (
    <div ref={root} className="@container w-full">
      <div className="grid grid-cols-4 gap-1.5 @xl:flex @xl:gap-2">
        {PRESETS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            aria-pressed={workload === id}
            onClick={() => choose(id)}
            className={`btn px-1! @xl:px-4! ${workload === id ? "btn-on" : ""}`}
          >
            {label}
          </button>
        ))}
        <button type="button" onClick={advance} className="btn px-1! @xl:ml-auto @xl:px-4!">
          {controlLabel}
        </button>
      </div>

      <div role="group" aria-label="Request an item" className="mt-3 grid grid-cols-8 gap-1">
        {OBJECTS.map((key) => (
          <button
            key={key}
            type="button"
            aria-label={`Request item ${key}`}
            onClick={() => request(key)}
            className="h-11 cursor-pointer rounded-md border border-line text-ink transition-colors hover:border-peach focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-peach"
          >
            {key}
          </button>
        ))}
      </div>

      <div className="mt-3 flex items-end justify-between gap-3 text-sm text-muted">
        <span>
          Tap <span className="hidden @xl:inline">an item </span>to request
        </span>
        <div aria-hidden="true" className="flex gap-1">
          {trail.map(({ index, key }, column) => (
            <span
              key={index}
              className={`${hiddenWhenNarrow(column)} w-4 justify-center ${column === TRAIL - 1 ? "font-semibold text-ink" : ""}`}
            >
              {key}
            </span>
          ))}
        </div>
      </div>

      <ul className="mt-1">
        {cache.lanes.map(({ policy, slots, hits, last, ...rest }) => {
          const { name, rule, color } = POLICY[policy];
          const rate = Math.round(hitRate({ policy, slots, hits, last, ...rest }, cache.cursor) * 100);
          return (
            <li
              key={policy}
              className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 border-t border-line py-0.5 @xl:py-1.5 @xl:grid-cols-[1fr_auto_auto]"
            >
              <p className="col-span-2 flex items-baseline gap-2 @xl:col-span-1 @xl:block">
                <span className="font-semibold text-ink">{name}</span>{" "}
                <span className="font-semibold tabular-nums @xl:ml-1" style={{ color }}>
                  {rate}% hits
                </span>
                <span className="hidden text-sm text-muted @md:inline @xl:block">{rule}</span>
              </p>

              <div className="flex gap-1">
                <span className="sr-only">Holds {slots.filter(Boolean).join(", ")}</span>
                {slots.map((key, slot) => (
                  <span
                    key={slot}
                    aria-hidden="true"
                    className="relative size-7 overflow-hidden rounded-md border @xl:size-9"
                    style={{ borderColor: last?.slot === slot ? color : "var(--line)" }}
                  >
                    <AnimatePresence initial={false}>
                      {key && (
                        <motion.span
                          key={key}
                          initial={reduced ? false : { y: "-100%" }}
                          animate={{ y: 0 }}
                          exit={reduced ? { opacity: 0 } : { y: "100%" }}
                          transition={{ duration: reduced ? 0 : 0.28, ease: "easeOut" }}
                          className="absolute inset-0 grid place-items-center text-ink"
                        >
                          {key}
                        </motion.span>
                      )}
                    </AnimatePresence>
                  </span>
                ))}
              </div>

              <div aria-hidden="true" className="flex gap-1 justify-self-end">
                {trail.map(({ index, hits: hit }, column) => (
                  <span key={index} className={`${hiddenWhenNarrow(column)} h-5 w-4 items-center justify-center`}>
                    <span
                      className={hit[policy] ? "h-5 w-4 rounded-sm" : "h-1 w-2 rounded-full bg-line"}
                      style={hit[policy] ? { background: color } : undefined}
                    />
                  </span>
                ))}
              </div>
            </li>
          );
        })}
      </ul>

      <p className="mt-2 min-h-10 text-sm text-ink @xl:min-h-5">
        {describe(lane("lru"), latest.key)} {describe(lane("predictor"), latest.key)}
      </p>
      <p className="mt-1 min-h-10 text-sm text-muted @xl:min-h-5">
        Tall is a hit, dash is a miss. {PRESETS.find((p) => p.id === workload)!.note}
      </p>
      <p className="mt-1 text-sm text-muted">
        A small toy version. Predicted is a hand-written estimate here. The trained model plays in the other tab.
      </p>
    </div>
  );
}
