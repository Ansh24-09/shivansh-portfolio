"use client";

import { animate, motion, useInView, useMotionValue, useReducedMotion } from "motion/react";
import { useEffect, useId, useRef, useState } from "react";
import {
  WINDOW, decide, healthyBreaker, settle, settled, tick,
  type Decision, type Payment,
} from "./logic";

const TICK_MS = 55;
const ROW = 46;
const MAX_AMOUNT = 12_000;

const money = (n: number) => `$${n.toLocaleString("en-US")}`;
// The amount slider is logarithmic so that $5 and $5,000 are both easy to reach.
const toAmount = (pos: number) => {
  const raw = Math.exp((pos / 100) * Math.log(MAX_AMOUNT));
  const step = raw < 20 ? 1 : raw < 200 ? 5 : raw < 1000 ? 10 : raw < 5000 ? 50 : 100;
  return Math.round(raw / step) * step;
};

const look: Record<Decision, { mark: string; color: string; meaning: string }> = {
  APPROVE: { mark: "✓", color: "var(--cool)", meaning: "Payment goes through" },
  REVIEW: { mark: "?", color: "var(--peach)", meaning: "Ask for extra verification" },
  DECLINE: { mark: "✕", color: "var(--ember)", meaning: "Payment is refused" },
};

export default function FraudDemo({ className = "" }: { className?: string }) {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const inView = useInView(root);
  const reduced = useReducedMotion();
  const [position, setPosition] = useState(58.8);
  const [recent, setRecent] = useState(0);
  const [newMerchant, setNewMerchant] = useState(true);
  const [foreign, setForeign] = useState(true);
  const [slow, setSlow] = useState(false);
  const [breaker, setBreaker] = useState(healthyBreaker);

  const amount = toAmount(position);
  const payment: Payment = { amount, recent, newMerchant, foreign };
  const closed = breaker.state === "closed";
  const result = decide(payment, closed);
  const { stoppedAt, path, score, decision } = result;

  const busy = inView && !reduced && !settled(breaker, slow);
  useEffect(() => {
    if (!busy) return;
    const timer = setInterval(() => setBreaker((b) => tick(b, slow)), TICK_MS);
    return () => clearInterval(timer);
  }, [busy, slow]);

  // The payment travels down the rail and stops where it was decided.
  const y = useMotionValue(stoppedAt * ROW);
  const runKey = `${amount}|${recent}|${newMerchant}|${foreign}|${path}`;
  useEffect(() => {
    if (reduced) {
      y.set(stoppedAt * ROW);
      return;
    }
    if (!inView) return;
    y.set(0);
    const travel = animate(y, stoppedAt * ROW, { duration: 0.2 + stoppedAt * 0.2, ease: "easeInOut" });
    return () => travel.stop();
  }, [runKey, stoppedAt, inView, reduced, y]);

  function toggleSlow() {
    setSlow(!slow);
    if (reduced) setBreaker(settle(breaker, !slow));
  }

  const stages = [
    { name: "Hard rules", note: stoppedAt === 0 ? "Over the $10,000 limit" : "Under the $10,000 limit" },
    {
      name: "Velocity features",
      note: stoppedAt === 1 ? "10 payments in a minute is the cap" : `Payment ${recent + 1} this minute`,
    },
    {
      name: closed ? "Model" : "Rules fallback",
      note:
        score === null
          ? ""
          : `Scores ${score < 0.001 ? "under 0.001" : score.toFixed(3)}, declines at ${result.thresholds?.decline.toFixed(2)}`,
    },
  ];
  const { mark, color, meaning } = look[decision];
  const slowCalls = breaker.calls.filter(Boolean).length;
  const breakerText = !closed
    ? breaker.state === "open"
      ? "Breaker open: the model is skipped"
      : "Breaker half open: testing the model"
    : slowCalls
      ? `Breaker closed: ${slowCalls} of the last ${breaker.calls.length} calls too slow`
      : "Breaker closed: model calls are on time";

  return (
    <div ref={root} className={`@container w-full text-ink ${className}`}>
      <div className="grid gap-x-8 gap-y-3 @min-[560px]:grid-cols-2">
        <div className="flex flex-col gap-3">
          <Slider
            id={`${id}-amount`} label="Amount" value={money(amount)}
            min={0} max={100} step={0.1} position={position} onChange={setPosition}
          />
          <Slider
            id={`${id}-recent`} label="Earlier payments this minute" value={String(recent)}
            min={0} max={10} step={1} position={recent} onChange={setRecent}
          />
          <div className="grid grid-cols-2 gap-2">
            <Toggle on={newMerchant} onClick={() => setNewMerchant(!newMerchant)}>New merchant</Toggle>
            <Toggle on={foreign} onClick={() => setForeign(!foreign)}>Foreign card</Toggle>
            <div className="col-span-2 grid">
              <Toggle on={slow} onClick={toggleSlow}>Slow the model down</Toggle>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <ol className="relative">
            <span aria-hidden className="absolute left-[9px] w-0.5 bg-line" style={{ top: ROW / 2, height: ROW * 3 }} />
            <motion.span
              aria-hidden
              className="absolute left-0 z-10 size-5 rounded-full border-4 border-panel"
              style={{ y, top: ROW / 2 - 10, backgroundColor: color }}
            />
            {stages.map((stage, i) => {
              const skipped = i > stoppedAt;
              return (
                <li key={i} className="flex flex-col justify-center pl-8" style={{ height: ROW }}>
                  <span className={`text-[15px] leading-tight ${skipped ? "text-muted line-through" : ""}`}>
                    {stage.name}
                  </span>
                  <span className="truncate text-[13px] leading-snug text-muted">{skipped ? "Never reached" : stage.note}</span>
                </li>
              );
            })}
            <li className="flex items-center gap-3 pl-8" style={{ height: ROW }}>
              <motion.span
                key={decision}
                initial={{ scale: 0.8 }}
                animate={{ scale: 1 }}
                transition={reduced ? { duration: 0 } : undefined}
                className="display shrink-0 whitespace-nowrap text-2xl leading-none"
                style={{ color }}
              >
                <span aria-hidden>{mark} </span>
                {decision}
              </motion.span>
              <span className="text-[13px] leading-tight text-muted">{meaning}</span>
            </li>
          </ol>

          <div>
            <div aria-hidden className="flex h-3 gap-px">
              {Array.from({ length: WINDOW }, (_, i) => {
                const call = breaker.calls[i];
                return (
                  <span
                    key={i}
                    className={`flex-1 self-end rounded-[1px] ${
                      call === undefined ? "h-1 bg-line" : call ? "h-3 bg-ember" : "h-1.5 bg-cool"
                    }`}
                  />
                );
              })}
            </div>
            <p className="mt-1 text-[13px] text-muted">{breakerText}</p>
          </div>
        </div>
      </div>
      <p className="mt-3 hidden min-h-10 text-sm text-muted @min-[560px]:block">
        Reason codes: <span className="text-ink">{result.reasons.join(", ")}</span>
      </p>
      <p className="sr-only" aria-live="polite">{`${decision}. ${meaning}.`}</p>
      <p className="mt-3 text-sm text-muted">
        A toy scorer with hand-set weights, not the trained model.
      </p>
    </div>
  );
}

function Slider(props: {
  id: string; label: string; value: string; min: number; max: number; step: number;
  position: number; onChange: (n: number) => void;
}) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={props.id} className="text-sm text-muted">{props.label}</label>
        <span className="text-lg leading-tight tabular-nums">{props.value}</span>
      </div>
      <input
        id={props.id} type="range" min={props.min} max={props.max} step={props.step} value={props.position}
        aria-valuetext={props.value} onChange={(e) => props.onChange(Number(e.target.value))}
        className="block h-7 w-full cursor-pointer" style={{ accentColor: "var(--ember)" }}
      />
    </div>
  );
}

function Toggle({ on, onClick, children }: { on: boolean; onClick: () => void; children: string }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className={`btn ${on ? "btn-on" : ""}`}
      style={{ paddingInline: 8, fontSize: 14 }}>
      <span aria-hidden className="mr-1.5 inline-block w-3">{on ? "✓" : "+"}</span>
      {children}
    </button>
  );
}
