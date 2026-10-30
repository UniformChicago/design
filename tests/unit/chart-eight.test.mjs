import { test } from "node:test";
import assert from "node:assert/strict";
import { loadSources, resolveTheme, cvdDistance } from "../../build/theme.mjs";
import { contrast, deltaE } from "../../build/color.mjs";

const sources = loadSources(new URL("../..", import.meta.url).pathname);
const model = resolveTheme(sources);
const { dataviz } = sources.system;

test("the eight-color system plan meets unchanged rendered-color accessibility floors", () => {
  assert.equal(dataviz.count, 8);
  assert.equal(dataviz.minDifference, 0.075);
  assert.equal(dataviz.minDifferenceWithOther, 0.07);
  assert.equal(dataviz.minStatusDifference, 0.05);
  assert.equal(dataviz.minStatusCvdDifference, 0.005);
  for (const brand of Object.values(model.combos))
    for (const modes of Object.values(brand))
      for (const combo of Object.values(modes)) {
        const colors = Array.from({ length: 8 }, (_, i) => combo[`chart-${i + 1}`].rgb);
        for (const [i, color] of colors.entries()) {
          for (const bg of [combo.surface.rgb, combo["surface-raised"].rgb])
            assert.ok(contrast(color, bg) >= 4.5);
          for (const other of colors.slice(i + 1)) assert.ok(cvdDistance(color, other) >= 0.075);
          assert.ok(cvdDistance(color, combo["chart-other"].rgb) >= 0.07);
          for (const status of ["success", "warning", "danger", "info"]) {
            assert.ok(deltaE(color, combo[status].rgb) >= 0.05);
            assert.ok(cvdDistance(color, combo[status].rgb) >= 0.005);
          }
        }
      }
  assert.deepEqual(model.dataviz.plan, dataviz.plan);
});

test("malformed or inaccessible authored chart plans fail with an explanation", () => {
  const bad = (change, expected) => {
    const copy = structuredClone(sources);
    change(copy.system.dataviz);
    assert.throws(() => resolveTheme(copy), expected);
  };
  bad((c) => {
    delete c.plan;
  }, /larger palettes require a validated system plan/);
  bad((c) => {
    c.plan = null;
  }, /expected a light\/dark plan/);
  bad((c) => c.plan.light.pop(), /invalid system plan: light needs 8 colors/);
  bad((c) => {
    c.plan.light[0][0] = NaN;
  }, /finite OKLCH/);
  bad((c) => {
    c.plan.light[0][2] = 12;
  }, /outside configured candidates/);
  bad((c) => {
    c.plan.light[1] = c.plan.light[0];
  }, /series difference/);
  bad((c) => c.plan.dark.reverse(), /same order/);
  bad((c) => {
    c.plan.light[0][0] = 0.61;
  }, /surface contrast/);
  bad((c) => {
    c.minDifferenceWithOther = 0.5;
  }, /other-series difference/);
  bad((c) => {
    c.minStatusDifference = 0.5;
  }, /status difference/);
  bad((c) => {
    c.minStatusCvdDifference = 0.5;
  }, /simulated status difference/);
});
