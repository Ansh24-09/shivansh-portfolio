"use client";

import { useSyncExternalStore } from "react";
import type { Project } from "@/content/projects";
import { getFieldStatus, onFieldStatus } from "@/lib/field-status";

/**
 * A project's result, drawn by the 3D bars from the opening screen. The words and
 * numbers are plain HTML; lib/field.ts reads the bar heights from data-value.
 * Flat bars stand in until, or unless, the 3D ones are running.
 */
export function ResultStage({ chart }: { chart: Project["chart"] }) {
  const flat = useSyncExternalStore(onFieldStatus, getFieldStatus, () => "loading" as const) !== "on";
  const max = Math.max(...chart.bars.map((b) => b.value));
  const cols = { gridTemplateColumns: `repeat(${chart.bars.length}, minmax(0, 1fr))` };

  return (
    <figure className="wrap mb-[clamp(48px,6vw,88px)]">
      <figcaption className="text-center text-xl font-semibold">{chart.title}</figcaption>
      <div data-stage className="mt-8 grid h-[clamp(200px,40svh,400px)] items-end" style={cols} aria-hidden>
        {chart.bars.map((b) => (
          <div
            key={b.label}
            data-value={b.value / max}
            data-mine={b.mine}
            className="flex h-full items-end justify-center"
          >
            {flat && (
              <div
                className={`w-[62%] max-w-[200px] ${b.mine ? "bg-ember" : "bg-cool"}`}
                style={{ height: `${(b.value / max) * 100}%` }}
              />
            )}
          </div>
        ))}
      </div>
      <ul className="grid pt-5 text-center" style={cols}>
        {chart.bars.map((b) => (
          <li key={b.label} className="px-1">
            <span className={`display block text-[clamp(22px,3vw,40px)] ${b.mine ? "text-ember" : "text-cool"}`}>
              {b.display}
            </span>
            <span className={`mt-1 block text-[13px] leading-snug sm:text-base ${b.mine ? "font-semibold" : "text-muted"}`}>
              {b.short ? (
                <>
                  <span className="sm:hidden">{b.short}</span>
                  <span className="max-sm:hidden">{b.label}</span>
                </>
              ) : (
                b.label
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="mx-auto mt-5 max-w-[80ch] text-center text-balance text-[15px] text-muted">{chart.note}</p>
    </figure>
  );
}
