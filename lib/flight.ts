/**
 * The scroll maths behind the bars, kept apart from three.js so it can be tested.
 *
 * Stops are the places the bars settle: the opening screen, then each project's
 * chart. Journey k runs between stop k and stop k + 1.
 */
const clamp = (v: number) => Math.min(1, Math.max(0, v));
export const smooth = (v: number) => v * v * (3 - 2 * v);

/** Share of a journey over which departures are spread. */
const SPREAD = 0.55;

/**
 * Where the visitor is along the stops, from 0 to floors.length - 1.
 * `floors` are page positions of the ground each stop stands on. Bars leave once
 * their floor has climbed to 30% of the screen, and have landed by the time the
 * next floor has risen to 85%.
 */
export function journey(scrollY: number, view: number, floors: number[]) {
  let at = 0;
  for (let k = 0; k + 1 < floors.length; k++) {
    const landed = floors[k + 1] - 0.85 * view;
    const leave = Math.min(floors[k] - 0.3 * view, landed - 0.3 * view);
    at += clamp((scrollY - leave) / (landed - leave));
  }
  return at;
}

/** One bar's progress on a journey, given when it sets off (order 0 first, 1 last). */
export const flight = (t: number, order: number) => smooth(clamp((t - order * SPREAD) / (1 - SPREAD)));

/** Which group a bar joins, and its place in that group, when `total` bars split evenly. */
export function seat(n: number, total: number, groups: number) {
  const group = Math.min(groups - 1, Math.floor((n * groups) / total));
  const first = Math.ceil((group * total) / groups);
  const next = Math.ceil(((group + 1) * total) / groups);
  return { group, index: n - first, size: next - first };
}
