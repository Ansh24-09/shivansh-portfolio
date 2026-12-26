/**
 * One shared "where is the visitor" signal for every effect on the page.
 *
 * x and y run from 0 to 1 across the viewport. They come from the mouse or a
 * finger, from tilting the phone, or, when nobody has moved for a while, from a
 * slow automatic drift so the page is never frozen.
 */
export type Source = "drift" | "pointer" | "tilt";
export type MotionInput = { x: number; y: number; source: Source };

const IDLE_MS = 5000;
const state: MotionInput = { x: 0.55, y: 0.6, source: "drift" };
const target = { x: 0.55, y: 0.6 };
const listeners = new Set<(s: MotionInput, dt: number) => void>();

let frame = 0;
let last = 0;
let lastInput = -Infinity;
let tilting = false;

const clamp = (v: number) => Math.min(1, Math.max(0, v));

/** Map a tilt reading to 0..1. About 25 degrees either way covers the range. */
export function tiltToPosition(beta: number, gamma: number, angle = 0) {
  // beta is front-back and gamma is left-right in portrait. Rotate for landscape.
  let lr = gamma;
  let fb = beta - 45; // people hold phones at roughly 45 degrees
  if (angle === 90) [lr, fb] = [beta, -gamma - 45];
  else if (angle === 270 || angle === -90) [lr, fb] = [-beta, gamma - 45];
  return { x: clamp(0.5 + lr / 50), y: clamp(0.5 + fb / 50) };
}

function onPointer(e: PointerEvent) {
  target.x = clamp(e.clientX / window.innerWidth);
  target.y = clamp(e.clientY / window.innerHeight);
  state.source = "pointer";
  lastInput = performance.now();
}

function onTouch(e: TouchEvent) {
  const t = e.touches[0];
  if (!t) return;
  target.x = clamp(t.clientX / window.innerWidth);
  target.y = clamp(t.clientY / window.innerHeight);
  state.source = "pointer";
  lastInput = performance.now();
}

function onTilt(e: DeviceOrientationEvent) {
  if (e.beta === null || e.gamma === null) return;
  // A finger on the screen wins over tilt for a moment.
  if (state.source === "pointer" && performance.now() - lastInput < 1500) return;
  const p = tiltToPosition(e.beta, e.gamma, screen.orientation?.angle ?? 0);
  target.x = p.x;
  target.y = p.y;
  state.source = "tilt";
  lastInput = performance.now();
}

function tick(now: number) {
  const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
  last = now;
  if (now - lastInput > IDLE_MS) {
    state.source = "drift";
    const t = now / 1000;
    target.x = 0.52 + 0.3 * Math.sin(t * 0.35);
    target.y = 0.6 + 0.18 * Math.sin(t * 0.23 + 1);
  }
  const k = 1 - Math.exp(-dt * (state.source === "drift" ? 1.6 : 9));
  state.x += (target.x - state.x) * k;
  state.y += (target.y - state.y) * k;
  listeners.forEach((fn) => fn(state, dt));
  frame = requestAnimationFrame(tick);
}

function start() {
  window.addEventListener("pointermove", onPointer, { passive: true });
  window.addEventListener("pointerdown", onPointer, { passive: true });
  window.addEventListener("touchmove", onTouch, { passive: true });
  if (tilting || !needsTiltPermission()) startTilt();
  last = performance.now();
  frame = requestAnimationFrame(tick);
}

function stop() {
  cancelAnimationFrame(frame);
  window.removeEventListener("pointermove", onPointer);
  window.removeEventListener("pointerdown", onPointer);
  window.removeEventListener("touchmove", onTouch);
  window.removeEventListener("deviceorientation", onTilt);
}

function startTilt() {
  tilting = true;
  window.addEventListener("deviceorientation", onTilt);
}

/** Run a callback every frame with the smoothed position. Returns an unsubscribe. */
export function onMotion(fn: (s: MotionInput, dt: number) => void) {
  listeners.add(fn);
  if (listeners.size === 1) start();
  return () => {
    listeners.delete(fn);
    if (listeners.size === 0) stop();
  };
}

type PermissionedEvent = { requestPermission?: () => Promise<"granted" | "denied"> };

/** Safari on iPhone and iPad, and recent Chrome, only share tilt after a tap and a prompt. */
export function needsTiltPermission() {
  return (
    typeof DeviceOrientationEvent !== "undefined" &&
    typeof (DeviceOrientationEvent as unknown as PermissionedEvent).requestPermission === "function"
  );
}

/** Must be called from a tap. */
export async function requestTilt(): Promise<boolean> {
  try {
    const ask = (DeviceOrientationEvent as unknown as PermissionedEvent).requestPermission;
    const ok = !ask || (await ask.call(DeviceOrientationEvent)) === "granted";
    if (ok) startTilt();
    return ok;
  } catch {
    return false;
  }
}

export const prefersReducedMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;
