"use client";

import { AnimatePresence, motion, useInView } from "motion/react";
import { useEffect, useRef, useState } from "react";
import {
  FIRST_ROUND,
  ROUND_LENGTH,
  WARM_UP,
  advance,
  createChallenge,
  isOver,
  score,
  throwOut,
  type Challenge,
} from "./challenge";
import type { WorkloadId } from "./logic";
import { useReducedMotion } from "./useReducedMotion";

/** Slow enough to see each hit land, and to read the verdict after a choice. */
const HIT_MS = 420;
const VERDICT_MS = 900;

const PRESETS: { id: WorkloadId; label: string; note: string }[] = [
  { id: "popular", label: "Popular", note: "A few items get most requests." },
  { id: "loop", label: "Loop", note: "Six items take turns in four slots." },
  { id: "shifting", label: "Shifting", note: "Favourites change every 40 requests." },
];

const open = (workload: WorkloadId, round: number) => createChallenge(workload, FIRST_ROUND[workload] + round);

const times = (count: number) => (count === 1 ? "once" : count === 2 ? "twice" : `${count} times`);

function result(you: number, model: number): string {
  const gap = Math.abs(you - model);
  if (gap === 0) return "A tie with the model.";
  return `${you > model ? "You beat the model" : "The model won"} by ${gap} hit${gap === 1 ? "" : "s"}.`;
}

export default function PlayCache() {
  const root = useRef<HTMLDivElement>(null);
  const again = useRef<HTMLButtonElement>(null);
  const board = useRef<HTMLDivElement>(null);
  const inView = useInView(root, { amount: 0.3 });
  const reduced = useReducedMotion();
  const [workload, setWorkload] = useState<WorkloadId>("popular");
  const [round, setRound] = useState(0);
  const [game, setGame] = useState<Challenge>(() => open("popular", 0));

  const { trace, cursor, slots, usages, hits, choosing, verdict, rivals } = game;
  const over = isOver(game);
  const served = hits.length;
  const key = trace[cursor];
  const justChose = !choosing && hits.at(-1) === false;

  useEffect(() => {
    if (choosing || over || !inView) return;
    const timer = setTimeout(() => {
      const next = advance(game);
      // The slots are about to be replaced by the scores, so hand focus on.
      if (isOver(next) && board.current?.contains(document.activeElement)) {
        again.current?.focus({ preventScroll: true });
      }
      setGame(next);
    }, justChose ? VERDICT_MS : HIT_MS);
    return () => clearTimeout(timer);
  }, [game, choosing, over, inView, justChose]);

  function start(nextWorkload: WorkloadId, nextRound: number) {
    setWorkload(nextWorkload);
    setRound(nextRound);
    setGame(open(nextWorkload, nextRound));
  }

  const you = score(hits);
  const model = score(rivals.model.slice(0, served));
  const headline = over
    ? result(you, model)
    : choosing
      ? `${key} is missing. Throw one out.`
      : justChose
        ? `You threw out ${verdict!.dropped}.`
        : `${key} was in the cache. Hit.`;
  const detail = over
    ? "Best possible is Belady, which knows every future request."
    : verdict
      ? verdict.dropped === verdict.model
        ? `The model would also have thrown out ${verdict.model}.`
        : `The model would have thrown out ${verdict.model}, not ${verdict.dropped}.`
      : "Keep the items that will be asked for again soonest.";

  const totals = [
    { name: "You", hits: you, color: "var(--ink)" },
    { name: "Model", hits: model, color: "var(--ember)" },
    { name: "LRU", hits: score(rivals.lru), color: "var(--cool)" },
    { name: "Best possible", hits: score(rivals.belady), color: "var(--peach)" },
  ];
  const rows = [
    { name: "You", hits, color: "var(--ink)", total: you },
    { name: "Model", hits: rivals.model.slice(0, served), color: "var(--ember)", total: model },
  ];

  return (
    <div ref={root} className="@container w-full">
      <div className="grid grid-cols-[repeat(3,auto)_1fr] gap-1.5 @xl:gap-2">
        {PRESETS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            aria-pressed={workload === id}
            onClick={() => start(id, 0)}
            className={`btn px-2! @xl:px-4! ${workload === id ? "btn-on" : ""}`}
          >
            {label}
          </button>
        ))}
        <button
          ref={again}
          type="button"
          onClick={() => start(workload, round + 1)}
          className={`btn justify-self-end px-2! whitespace-nowrap @xl:px-4! ${over ? "btn-on" : ""}`}
        >
          <span>
            New<span className="hidden @sm:inline"> round</span>
          </span>
        </button>
      </div>

      <div aria-live="polite" className="mt-5 min-h-24 @xl:min-h-16">
        <p className="text-xl font-semibold text-ink">{headline}</p>
        <p className="mt-1 text-muted">{detail}</p>
      </div>

      <div ref={board} className="mt-3 grid grid-cols-4 gap-1.5 @xl:gap-3">
        {over
          ? totals.map(({ name, hits: total, color }) => (
              <div key={name} className="flex h-32 flex-col justify-end rounded-lg border border-line p-2 @xl:p-3">
                <span className="display text-4xl leading-none tabular-nums" style={{ color }}>
                  {total}
                </span>
                <span className="mt-2 h-10 text-sm leading-tight text-ink">{name}</span>
              </div>
            ))
          : slots.map((held, slot) => {
              const usage = usages[held]!;
              const hit = held === key && !choosing;
              return (
                <button
                  key={slot}
                  type="button"
                  aria-disabled={!choosing}
                  aria-label={`Throw out ${held}, last used ${cursor - usage.last} ago, used ${times(usage.count)}`}
                  onClick={() => setGame((g) => throwOut(g, slot))}
                  className={`relative h-32 overflow-hidden rounded-lg border text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-peach ${
                    choosing
                      ? "cursor-pointer border-muted hover:border-ember hover:bg-line/50"
                      : hit
                        ? "cursor-default border-peach"
                        : "cursor-default border-line"
                  }`}
                >
                  <AnimatePresence initial={false}>
                    <motion.span
                      key={held}
                      initial={reduced ? false : { y: "-100%" }}
                      animate={{ y: 0 }}
                      exit={reduced ? { opacity: 0 } : { y: "100%" }}
                      transition={{ duration: reduced ? 0 : 0.28, ease: "easeOut" }}
                      className="absolute inset-0 flex flex-col justify-between p-2 @xl:p-3"
                    >
                      <span className="display text-4xl leading-none text-ink">{held}</span>
                      <span className="text-sm leading-tight whitespace-nowrap text-muted">
                        {hit ? "just now" : `${cursor - usage.last} ago`}
                        <br />
                        {usage.count} use{usage.count === 1 ? "" : "s"}
                      </span>
                    </motion.span>
                  </AnimatePresence>
                </button>
              );
            })}
      </div>

      <div className="mt-5">
        <p className="text-sm text-muted">
          Latest requests: <span className="text-ink">{trace.slice(0, WARM_UP + served).slice(-10).join(" ")}</span>
        </p>
        <div aria-hidden="true" className="mt-3 grid grid-cols-[3.5rem_1fr_1.75rem] items-center gap-x-2 gap-y-1.5">
          {/* Letters need wider columns than a phone has. The line above covers it there. */}
          <div className="col-span-3 hidden grid-cols-subgrid @xl:grid">
            <span className="text-sm text-muted">Asked</span>
            <Track>
              {(i) => (i < served ? <span className="text-[13px] leading-none text-ink">{trace[WARM_UP + i]}</span> : null)}
            </Track>
          </div>
          {rows.map((row) => (
            <Row key={row.name} {...row} />
          ))}
        </div>
        <p className="sr-only">
          {served} of {ROUND_LENGTH} requests served. You have {you} hits, the model has {model}.
        </p>
      </div>

      <p className="mt-4 text-sm text-muted">
        Tall is a hit, dash is a miss. {PRESETS.find((p) => p.id === workload)!.note}
      </p>
      <p className="mt-1 text-sm text-muted">
        This is the real trained model on a toy cache. It learned from traces with thousands of items, not eight, so here
        it leans mostly on how often each item was used.
      </p>
    </div>
  );
}

function Track({ children }: { children: (index: number) => React.ReactNode }) {
  return (
    <div className="grid h-5 grid-cols-[repeat(24,1fr)] gap-px @xl:gap-1">
      {Array.from({ length: ROUND_LENGTH }, (_, i) => (
        <span key={i} className="flex items-center justify-center">
          {children(i)}
        </span>
      ))}
    </div>
  );
}

function Row({ name, hits, color, total }: { name: string; hits: boolean[]; color: string; total: number }) {
  return (
    <>
      <span className="text-sm font-semibold text-ink">{name}</span>
      <Track>
        {(i) =>
          i >= hits.length ? (
            <span className="size-0.5 rounded-full bg-line" />
          ) : (
            <span
              className={hits[i] ? "h-5 w-full rounded-sm" : "h-1 w-2/3 rounded-full bg-muted/60"}
              style={hits[i] ? { background: color } : undefined}
            />
          )
        }
      </Track>
      <span className="text-right font-semibold tabular-nums" style={{ color }}>
        {total}
      </span>
    </>
  );
}
