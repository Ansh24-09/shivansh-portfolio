"use client";

import { animate } from "motion/react";
import { useCallback, useMemo, useRef } from "react";
import { counter } from "@/lib/count";
import { DRAW_EASE, DRAW_SECONDS, useReveal } from "@/lib/reveal";

/**
 * A result that counts up when it scrolls into view. The real text is always in
 * the page, for screen readers and search, and it holds the space so nothing
 * shifts. The moving copy sits on top and is removed at the end.
 */
export function CountUp({ text }: { text: string }) {
  const root = useRef<HTMLSpanElement>(null);
  const final = useRef<HTMLSpanElement>(null);
  const now = useRef<HTMLSpanElement>(null);
  const at = useMemo(() => counter(text), [text]);

  const hold = useCallback(() => {
    if (!now.current || !final.current) return;
    // Mid-count text can be wider than the result, so only let it wrap if the result does.
    now.current.style.whiteSpace = final.current.getClientRects().length > 1 ? "" : "nowrap";
    now.current.textContent = at(0);
  }, [at]);

  const play = useCallback(() => {
    const finish = () => {
      if (now.current) now.current.textContent = "";
      if (root.current) root.current.dataset.reveal = "done";
    };
    const run = animate(0, 1, {
      duration: DRAW_SECONDS,
      ease: DRAW_EASE,
      onUpdate: (v) => {
        if (now.current) now.current.textContent = at(v);
      },
      onComplete: finish,
    });
    return () => run.stop();
  }, [at]);

  useReveal(root, hold, play);

  return (
    <span ref={root} className="count">
      <span ref={final} className="count-final">
        {text}
      </span>
      <span ref={now} className="count-now" aria-hidden />
    </span>
  );
}
