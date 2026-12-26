"use client";

import { useEffect, useRef } from "react";
import { onMotion, prefersReducedMotion } from "@/lib/motion-input";

const REST = 84;

/** A heading whose letters widen near the pointer, using the font's width axis. */
export function StretchName({ words }: { words: string[] }) {
  const ref = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || prefersReducedMotion()) return;
    const letters = [...el.querySelectorAll<HTMLElement>("[data-l]")];
    const lines = [...el.querySelectorAll<HTMLElement>("[data-w]")];
    const widths = letters.map(() => REST);
    let visible = true;
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    io.observe(el);
    const off = onMotion((s) => {
      if (!visible) return;
      // Read once per frame, then write, so the browser lays out a single time.
      const boxes = lines.map((l) => l.getBoundingClientRect());
      const px = s.x * window.innerWidth;
      letters.forEach((l, i) => {
        const line = Number(l.dataset.line);
        const box = boxes[line];
        const at = box.left + ((Number(l.dataset.l) + 0.5) / words[line].length) * box.width;
        const d = (at - px) / (box.width * 0.17);
        const goal = 62 + 88 * Math.exp(-d * d);
        widths[i] += (goal - widths[i]) * 0.2;
        l.style.fontStretch = `${widths[i].toFixed(1)}%`;
      });
    });
    return () => {
      off();
      io.disconnect();
    };
  }, [words]);

  return (
    <h1 ref={ref} className="display text-[clamp(56px,20vw,120px)] whitespace-nowrap md:text-[clamp(64px,9.6vw,150px)]">
      <span className="sr-only">{words.join(" ")}</span>
      {words.map((w, line) => (
        <span key={w} aria-hidden data-w className="mr-[0.24em] block w-fit md:inline-block">
          {[...w].map((c, i) => (
            <span key={i} data-l={i} data-line={line} style={{ fontStretch: `${REST}%` }}>
              {c}
            </span>
          ))}
        </span>
      ))}
    </h1>
  );
}
