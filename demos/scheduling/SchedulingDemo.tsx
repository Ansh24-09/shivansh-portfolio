"use client";

import { motion, useInView } from "motion/react";
import { useEffect, useId, useRef, useState } from "react";
import {
  addLongJob,
  averageWait,
  canAddLongJob,
  makeJobs,
  pairAccuracy,
  schedule,
  sortByPrediction,
  totalWork,
  type Job,
  type Slot,
} from "./logic";
import { useReducedMotion } from "./useReducedMotion";

/** Close to the average queue: 38 s in arrival order, 31 s when sorted. */
const FIRST_SEED = 4;
/** Puts about 70% of pairs in the right order, like the trained predictor in predserve. */
const REALISTIC_ERROR = 0.55;
const TICK_MS = 100;
const SWEEP_TICKS = 90;

const seconds = (value: number) => `${value.toFixed(value < 10 ? 1 : 0)} s`;

interface LaneProps {
  name: string;
  color: string;
  slots: Slot[];
  total: number;
  clock: number;
  picked: number;
  onPick: (id: number) => void;
  still: boolean;
}

function QueueLane({ name, color, slots, total, clock, picked, onPick, still }: LaneProps) {
  const answered = slots.filter((slot) => slot.end <= clock).length;
  return (
    <section aria-label={name}>
      <div className="flex items-end justify-between gap-3">
        <p className="text-sm text-ink">
          {name}
          <span className="block text-muted tabular-nums">
            {answered} of {slots.length} answered
          </span>
        </p>
        <p className="text-right text-sm text-muted">
          <span className="display block text-3xl leading-none tabular-nums" style={{ color }}>
            {seconds(averageWait(slots))}
          </span>
          average wait
        </p>
      </div>
      <div className="relative mt-2">
        <ol className="flex h-12 w-full">
          {slots.map(({ job, start, end }) => {
            const share = job.length / total;
            const progress = Math.min(1, Math.max(0, (clock - start) / (end - start)));
            return (
              <motion.li
                key={job.id}
                layout={still ? false : "position"}
                transition={{ type: "spring", stiffness: 380, damping: 34 }}
                onPointerEnter={() => onPick(job.id)}
                onPointerDown={() => onPick(job.id)}
                className="h-full shrink-0 px-px"
                style={{ width: `${share * 100}%` }}
              >
                <span
                  className="relative grid h-full place-items-center overflow-hidden rounded-sm border"
                  style={{ borderColor: picked === job.id ? "var(--ink)" : color }}
                >
                  <span
                    aria-hidden="true"
                    className="absolute inset-0 origin-left"
                    style={{
                      background: color,
                      transform: `scaleX(${progress})`,
                      transition: still ? undefined : `transform ${TICK_MS}ms linear`,
                    }}
                  />
                  <span className="sr-only">
                    {job.length} second answer, waits {start} seconds
                  </span>
                  {share > 0.075 && (
                    <span
                      aria-hidden="true"
                      className="relative text-sm font-semibold tabular-nums"
                      style={{ color: progress > 0.5 ? "var(--bg)" : "var(--ink)" }}
                    >
                      {job.length}
                    </span>
                  )}
                </span>
              </motion.li>
            );
          })}
        </ol>
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -inset-y-1 w-0.5 bg-ink"
          style={{
            left: `${(clock / total) * 100}%`,
            // Slides from its left to its right edge so it never pokes out of the lane.
            transform: `translateX(-${(clock / total) * 100}%)`,
            transition: still ? undefined : `left ${TICK_MS}ms linear`,
          }}
        />
      </div>
    </section>
  );
}

const longest = (jobs: Job[]) => jobs.reduce((a, b) => (b.length > a.length ? b : a));

export default function SchedulingDemo() {
  const root = useRef<HTMLDivElement>(null);
  const sliderId = useId();
  const inView = useInView(root, { amount: 0.3 });
  const reduced = useReducedMotion();
  const [seed, setSeed] = useState(FIRST_SEED);
  const [jobs, setJobs] = useState(() => makeJobs(FIRST_SEED));
  const [error, setError] = useState(REALISTIC_ERROR);
  const [tick, setTick] = useState(SWEEP_TICKS * 0.4);
  const [playing, setPlaying] = useState(true);
  const [picked, setPicked] = useState<number | null>(null);

  const done = tick >= SWEEP_TICKS;
  const active = playing && inView && !reduced && !done;

  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => setTick((t) => Math.min(SWEEP_TICKS, t + 1)), TICK_MS);
    return () => clearInterval(timer);
  }, [active]);

  function restart(next: Job[]) {
    setJobs(next);
    setPicked(null);
    setTick(0);
    setPlaying(true);
  }

  function shuffle() {
    setSeed(seed + 1);
    restart(makeJobs(seed + 1));
  }

  function toggle() {
    if (done) restart(jobs);
    else setPlaying((p) => !p);
  }

  const total = totalWork(jobs);
  const clock = reduced ? total : (tick / SWEEP_TICKS) * total;
  const arrival = schedule(jobs);
  const predicted = schedule(sortByPrediction(jobs, error));
  const accuracy = Math.round(pairAccuracy(jobs, error) * 100);

  const focus = jobs.find((job) => job.id === picked) ?? longest(jobs);
  const startOf = (slots: Slot[]) => slots.find((slot) => slot.job.id === focus.id)!.start;
  const lane = { total, clock, picked: focus.id, onPick: setPicked, still: reduced };

  return (
    <div ref={root} className="@container w-full">
      <div className="flex flex-wrap gap-2">
        {!reduced && (
          <button type="button" onClick={toggle} className="btn">
            {done ? "Replay" : playing ? "Pause" : "Play"}
          </button>
        )}
        <button type="button" onClick={shuffle} className="btn">
          Shuffle
        </button>
        <button
          type="button"
          onClick={() => restart(addLongJob(jobs))}
          disabled={!canAddLongJob(jobs)}
          aria-label="Add long request"
          className="btn disabled:cursor-not-allowed disabled:opacity-50"
        >
          <span>
            Add long<span className="hidden @md:inline"> request</span>
          </span>
        </button>
      </div>

      <div className="mt-4 grid gap-4">
        <QueueLane {...lane} name="First come, first served" color="var(--cool)" slots={arrival} />
        <QueueLane {...lane} name="Shortest predicted first" color="var(--ember)" slots={predicted} />
      </div>

      <p className="mt-3 min-h-10 text-sm text-ink">
        The {focus.length} s answer {picked === null && "(the longest) "}waits {startOf(arrival)} s in arrival
        order and {startOf(predicted)} s when sorted.
      </p>

      <div className="mt-2">
        <label htmlFor={sliderId} className="flex justify-between gap-3 text-sm text-ink">
          <span>Prediction error</span>
          <span className="text-right tabular-nums">{accuracy}% of pairs in order</span>
        </label>
        <input
          id={sliderId}
          type="range"
          min={0}
          max={100}
          step={5}
          value={Math.round(error * 100)}
          aria-valuetext={`${accuracy}% of pairs in the right order`}
          onChange={(event) => setError(Number(event.target.value) / 100)}
          className="block h-11 w-full cursor-pointer"
          style={{ accentColor: "var(--ember)" }}
        />
        <div aria-hidden="true" className="-mt-1 flex justify-between text-sm text-muted">
          <span>Perfect</span>
          <span>Useless</span>
        </div>
      </div>

      <p className="mt-2 text-sm text-muted">
        A small toy version: one request at a time. The real engine batches many, and its predictor puts 70% of pairs
        in order.
      </p>
    </div>
  );
}
