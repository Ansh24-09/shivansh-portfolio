"use client";

import { useEffect, useRef } from "react";
import { onMotion, prefersReducedMotion } from "@/lib/motion-input";

export function Glow() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (prefersReducedMotion()) return;
    return onMotion((s) => {
      if (ref.current)
        ref.current.style.transform = `translate3d(${s.x * window.innerWidth}px, ${s.y * window.innerHeight}px, 0)`;
    });
  }, []);
  return <div ref={ref} className="glow" aria-hidden />;
}
