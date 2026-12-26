import assert from "node:assert/strict";
import { test } from "node:test";
import {
  BASE_JOBS, LONG_ANSWER, addLongJob, averageWait, canAddLongJob, makeJobs, pairAccuracy, schedule,
  sortByPrediction, totalWork,
} from "./logic.ts";

const SEEDS = Array.from({ length: 200 }, (_, i) => i + 1);
const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;

test("average wait matches a hand calculation", () => {
  const jobs = [5, 1, 3].map((length, id) => ({ id, length, noise: 0 }));
  assert.equal(averageWait(schedule(jobs)), (0 + 5 + 6) / 3);
  assert.equal(averageWait(schedule(sortByPrediction(jobs, 0))), (0 + 1 + 4) / 3);
});

test("perfect predictions never wait longer than arrival order", () => {
  for (const seed of SEEDS) {
    const jobs = makeJobs(seed);
    assert.ok(averageWait(schedule(sortByPrediction(jobs, 0))) <= averageWait(schedule(jobs)));
    assert.equal(pairAccuracy(jobs, 0), 1);
  }
});

test("useless predictions give no advantage on average", () => {
  const fcfs = mean(SEEDS.map((seed) => averageWait(schedule(makeJobs(seed)))));
  const random = mean(SEEDS.map((seed) => averageWait(schedule(sortByPrediction(makeJobs(seed), 1)))));
  assert.ok(Math.abs(random - fcfs) / fcfs < 0.08, `${random} vs ${fcfs}`);
  assert.ok(Math.abs(mean(SEEDS.map((seed) => pairAccuracy(makeJobs(seed), 1))) - 0.5) < 0.05);
});

test("both orders run the same jobs back to back", () => {
  for (const seed of SEEDS) {
    const jobs = makeJobs(seed);
    assert.equal(jobs.length, BASE_JOBS);
    const slots = schedule(sortByPrediction(jobs, 0.5));
    assert.equal(slots.at(-1)!.end, totalWork(jobs));
    assert.deepEqual(slots.map((slot) => slot.job.id).sort(), jobs.map((job) => job.id).sort());
  }
});

test("long requests join at the front, with unique ids, up to a limit", () => {
  let jobs = makeJobs(1);
  while (canAddLongJob(jobs)) jobs = addLongJob(jobs);
  assert.equal(jobs.length, BASE_JOBS + 3);
  assert.equal(new Set(jobs.map((job) => job.id)).size, jobs.length);
  assert.equal(jobs[0]!.length, LONG_ANSWER);
});
