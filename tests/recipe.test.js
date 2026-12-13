import { test } from "node:test";
import assert from "node:assert/strict";
import { buildSchedule, validDose } from "../public/recipe.js";

test("dose limits and half-gram steps", () => {
  for (const value of [null, 0, 4.5, 15.1, 60.5, NaN, Infinity]) assert.equal(validDose(value), false);
});

for (const steps of [8, 10]) {
  test(`${steps} pours: every displayed addition agrees with the cumulative scale target`, () => {
    for (let dose = 5; dose <= 60; dose += 0.5) {
      assert.ok(validDose(dose));
      const { schedule, water, total } = buildSchedule({ dose, steps });
      assert.equal(schedule.length, steps);
      assert.equal(total, steps === 8 ? 180 : 210);
      let sum = 0;
      for (const [i, p] of schedule.entries()) {
        assert.equal(p.time, i === 0 ? 0 : (i + 1) * 15);
        sum += Math.round(p.amount * 10);
        assert.equal(sum / 10, p.cumulative);
      }
      assert.equal(sum / 10, dose * 15);
      assert.equal(water, sum / 10);
    }
  });
}
