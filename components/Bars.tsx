"use client";

import { useRef } from "react";
import type { Bar, Project } from "@/content/projects";
import { useReveal } from "@/lib/reveal";
import { CountUp } from "./CountUp";

const nothing = () => {};

export function Bars({ chart }: { chart: Project["chart"] }) {
  const max = Math.max(...chart.bars.map((b) => b.value));
  return (
    <figure>
      <figcaption className="mb-4 font-semibold">{chart.title}</figcaption>
      <ul className="grid gap-4">
        {chart.bars.map((b) => (
          <Row key={b.label} bar={b} max={max} />
        ))}
      </ul>
      <p className="mt-4 text-[15px] text-muted">{chart.note}</p>
    </figure>
  );
}

function Row({ bar: b, max }: { bar: Bar; max: number }) {
  const track = useRef<HTMLDivElement>(null);
  useReveal(track, nothing, nothing); // the drawing itself is .bar-fill in globals.css
  return (
    <li>
      <div className="mb-1.5 flex items-baseline justify-between gap-4 text-base">
        <span className={b.mine ? "font-semibold text-ink" : "text-muted"}>{b.label}</span>
        <span className={`display shrink-0 text-right text-xl ${b.mine ? "text-ember" : "text-cool"}`}>
          <CountUp text={b.display} />
        </span>
      </div>
      <div ref={track} className="h-3 bg-line/60">
        <div
          className={`bar-fill h-full ${b.mine ? "bg-ember" : "bg-cool"}`}
          style={{ width: `${Math.max(1, (b.value / max) * 100)}%` }}
        />
      </div>
    </li>
  );
}
