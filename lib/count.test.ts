import assert from "node:assert/strict";
import { test } from "node:test";
import { projects } from "../content/projects.ts";
import { counter } from "./count.ts";

test("every figure on the site ends on exactly its own text", () => {
  for (const p of projects) {
    const figures = [p.headline.value, ...p.results.map((r) => r.figure), ...p.chart.bars.map((b) => b.display)];
    for (const f of figures) assert.equal(counter(f)(1), f);
  }
});
test("numbers count from zero and keep their sign, unit and decimals", () => {
  assert.equal(counter("+11%")(0), "+0%");
  assert.equal(counter("5.9 ms")(0.5), "3.0 ms");
  assert.equal(counter("86 to 89%")(0), "0 to 0%");
  assert.equal(counter("9x vs 1.11x")(0), "0x vs 0.00x");
});
test("a total does not count", () => {
  assert.equal(counter("9 of 15")(0), "0 of 15");
  assert.equal(counter("+11% of +14%")(0), "+0% of +14%");
});
test("a drop falls from its starting number", () => {
  assert.equal(counter("11 s to 1 s")(0), "11 s to 11 s");
  assert.equal(counter("95% to 0.04%")(0), "95% to 95.00%");
});
