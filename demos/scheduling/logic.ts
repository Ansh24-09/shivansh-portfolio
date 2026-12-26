/**
 * Toy queue behind the scheduling demo. Pure functions, seeded, no React.
 *
 * One server answers one request at a time and every request is already waiting
 * at time 0. predserve itself batches requests over a paged KV cache.
 */

export const BASE_JOBS = 9;
export const MAX_EXTRA_JOBS = 3;
export const LONG_ANSWER = 30;

export interface Job {
  id: number;
  /** Seconds the server needs for the answer. */
  length: number;
  /** Fixed random draw in 0..1 that the prediction error blends in. */
  noise: number;
}

export interface Slot {
  job: Job;
  start: number;
  end: number;
}

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Lengths from 2 to 26 seconds, mostly short with a few long, like chat answers. */
export function makeJobs(seed: number): Job[] {
  const random = mulberry32(seed);
  return Array.from({ length: BASE_JOBS }, (_, id) => {
    const skew = random() ** 2.2;
    return { id, length: 2 + Math.round(skew * 24), noise: random() };
  });
}

/** Puts a long request at the head of the line, where it blocks everyone in arrival order. */
export function addLongJob(jobs: Job[]): Job[] {
  const id = jobs.length;
  const noise = mulberry32(id * 7919 + jobs[0]!.length)();
  return [{ id, length: LONG_ANSWER, noise }, ...jobs];
}

export function canAddLongJob(jobs: Job[]): boolean {
  return jobs.length < BASE_JOBS + MAX_EXTRA_JOBS;
}

/** Blends the true length with noise. error 0 is perfect, 1 ignores the length entirely. */
export function predictedScore(job: Job, error: number): number {
  const truth = Math.log(job.length) / Math.log(LONG_ANSWER);
  return (1 - error) * truth + error * job.noise;
}

/** Jobs in the order the predictor would run them, shortest predicted first. */
export function sortByPrediction(jobs: Job[], error: number): Job[] {
  return [...jobs].sort((a, b) => predictedScore(a, error) - predictedScore(b, error) || a.id - b.id);
}

export function schedule(order: Job[]): Slot[] {
  let clock = 0;
  return order.map((job) => {
    const start = clock;
    clock += job.length;
    return { job, start, end: clock };
  });
}

export function averageWait(slots: Slot[]): number {
  return slots.reduce((sum, slot) => sum + slot.start, 0) / slots.length;
}

export function totalWork(jobs: Job[]): number {
  return jobs.reduce((sum, job) => sum + job.length, 0);
}

/** Share of pairs with different lengths that the prediction puts in the right order. */
export function pairAccuracy(jobs: Job[], error: number): number {
  let right = 0;
  let pairs = 0;
  for (const a of jobs) {
    for (const b of jobs) {
      if (a.length >= b.length) continue;
      pairs++;
      if (predictedScore(a, error) < predictedScore(b, error)) right++;
    }
  }
  return pairs === 0 ? 1 : right / pairs;
}
