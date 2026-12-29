"use client";

import { motion, useMotionValue, useReducedMotion, useSpring } from "motion/react";
import type { PointerEvent, ReactNode } from "react";

/** Handlers and styles that make an element lean toward the cursor. */
export function useTilt(degrees = 14) {
  const still = useReducedMotion();
  const rx = useMotionValue(0);
  const ry = useMotionValue(0);
  const rotateX = useSpring(rx, { stiffness: 220, damping: 18 });
  const rotateY = useSpring(ry, { stiffness: 220, damping: 18 });

  return {
    onPointerMove(e: PointerEvent<HTMLElement>) {
      if (still || e.pointerType !== "mouse") return;
      const b = e.currentTarget.getBoundingClientRect();
      ry.set(((e.clientX - b.left) / b.width - 0.5) * degrees);
      rx.set((0.5 - (e.clientY - b.top) / b.height) * degrees);
    },
    onPointerLeave() {
      rx.set(0);
      ry.set(0);
    },
    style: { rotateX, rotateY, transformPerspective: 900 },
  };
}

/** A card that leans toward the cursor. */
export function TiltCard({ href, children }: { href: string; children: ReactNode }) {
  const tilt = useTilt();
  return (
    <motion.a
      href={href}
      {...tilt}
      className="block h-full rounded-xl bg-panel p-7 transition-colors duration-300 hover:bg-line"
    >
      {children}
    </motion.a>
  );
}
