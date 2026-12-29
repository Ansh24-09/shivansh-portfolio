"use client";

import { useEffect, useRef } from "react";
import { setFieldStatus } from "@/lib/field-status";
import { prefersReducedMotion } from "@/lib/motion-input";

/** The 3D bars. They stand behind the whole home page and move between [data-stage] elements. */
export function BarField() {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let dispose: (() => void) | undefined;
    let gone = false;
    // three.js loads after the words are on screen.
    import("@/lib/field")
      .then(({ mountField }) => {
        if (gone) return;
        dispose = mountField(el, prefersReducedMotion());
        setFieldStatus("on");
      })
      .catch(() => {
        // No WebGL: the charts keep their flat bars.
        if (!gone) setFieldStatus("off");
      });
    return () => {
      gone = true;
      dispose?.();
      setFieldStatus("loading");
    };
  }, []);

  return <div ref={host} className="pointer-events-none fixed inset-x-0 top-0 -z-1 h-lvh" aria-hidden />;
}
