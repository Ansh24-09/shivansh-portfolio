import { useEffect, useLayoutEffect, useState, useSyncExternalStore, type RefObject } from "react";
import { prefersReducedMotion } from "./motion-input";

/** How results draw. globals.css uses the same two values for the bars. */
export const DRAW_SECONDS = 1.2;
export const DRAW_EASE = [0.22, 1, 0.36, 1] as const;

const noop = () => () => {};
const useBeforePaint = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * Hold an element at its starting state while it is off screen, then play it once
 * when it scrolls into view. `hold` and `play` may return a function that undoes them.
 *
 * The server sends the finished state, so it is what shows without JavaScript or
 * with reduced motion. On a full page load, anything already on screen is left
 * alone, because resetting a number someone is reading would look like a glitch.
 * Pass stable functions.
 */
export function useReveal(ref: RefObject<HTMLElement | null>, hold: () => void, play: () => void | (() => void)) {
  // False while taking over server HTML, true when a link inside the site mounts us.
  // State keeps the first answer, since the store turns true once hydration ends.
  const onClient = useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
  const [unpainted] = useState(onClient);

  useBeforePaint(() => {
    const el = ref.current;
    if (!el || el.dataset.reveal || prefersReducedMotion()) return;
    const { top, bottom } = el.getBoundingClientRect();
    if (!unpainted && bottom > 0 && top < window.innerHeight) {
      el.dataset.reveal = "seen";
      return;
    }
    hold();
    el.dataset.reveal = "hold";
    let undo: void | (() => void);
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        el.dataset.reveal = "play";
        undo = play();
      },
      { threshold: 0.5 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      undo?.();
      delete el.dataset.reveal;
    };
  }, [ref, hold, play, unpainted]);
}
