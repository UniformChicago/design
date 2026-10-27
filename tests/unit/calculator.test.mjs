import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import "../../interactions/format.js";
import { behaviorSource, loadBehavior } from "../support/behaviors.mjs";
import { budgets } from "../../scripts/budgets.mjs";

loadBehavior("calculator");

const { monthlyPayment, breakdown, parseNumber, defaultStrings, PMI_THRESHOLD_PERCENT } =
  globalThis.UniformCalculator;

test("mortgage payment remains finite at zero, tiny rates and long terms", () => {
  assert.ok(Math.abs(monthlyPayment(360000, 6.5, 30) - 2275.44488) < 0.01);
  assert.equal(monthlyPayment(360000, 0, 30), 1000);
  assert.ok(Math.abs(monthlyPayment(360000, 1e-15, 30) - 1000) < 0.01);
  assert.equal(monthlyPayment(360000, 6.5, 0), 0);
  assert.equal(monthlyPayment(-1, 6.5, 30), 0);
  assert.equal(monthlyPayment(NaN, 6.5, 30), 0);
  assert.ok(Number.isFinite(monthlyPayment(1e12, 100, 10000)));
});

const base = {
  price: 450000,
  downPercent: 20,
  rate: 6.5,
  years: 30,
  taxRate: 1.2,
  insurance: 1000,
  pmiRate: 0.5,
  hoa: 250,
  includeTaxes: true,
};

test("the breakdown applies every assumption it is given", () => {
  const result = breakdown(base);
  assert.equal(result.loan, 360000);
  assert.equal(result.parts.pi, 2275);
  assert.equal(result.parts.tax, 450); // 450000 x 1.2% / 12
  assert.equal(result.parts.insurance, 83); // 1000 / 12
  assert.equal(result.parts.hoa, 250);
  assert.equal(result.total, 2275 + 450 + 83 + 0 + 250);
});

test("mortgage insurance applies below 20% down and not at or above it", () => {
  assert.equal(PMI_THRESHOLD_PERCENT, 20);
  const at = breakdown({ ...base, downPercent: 20 });
  const below = breakdown({ ...base, downPercent: 19 });
  const above = breakdown({ ...base, downPercent: 21 });
  assert.equal(at.pmiApplies, false);
  assert.equal(at.parts.pmi, 0);
  assert.equal(below.pmiApplies, true);
  // 19% down on 450000 borrows 364500; 0.5% a year is 151.875 a month.
  assert.equal(below.parts.pmi, Math.round((364500 * 0.5) / 1200));
  assert.equal(above.pmiApplies, false);
  assert.equal(above.parts.pmi, 0);
  assert.equal(breakdown({ ...base, downPercent: 19.99 }).pmiApplies, true);
  assert.equal(breakdown({ ...base, downPercent: 0, pmiRate: 0 }).parts.pmi, 0);
});

test("mortgage insurance does not depend on the tax and insurance switch", () => {
  const off = breakdown({ ...base, downPercent: 10, includeTaxes: false });
  assert.equal(off.parts.tax, 0);
  assert.equal(off.parts.insurance, 0);
  assert.ok(off.parts.pmi > 0);
});

test("the total is the sum of the rounded parts, at zero rate and at large values", () => {
  const zero = breakdown({ ...base, rate: 0 });
  assert.equal(zero.raw.pi, 1000);
  for (const result of [
    zero,
    breakdown({ ...base, price: 0 }),
    breakdown({ ...base, price: 1e12, rate: 100, downPercent: 0 }),
    breakdown({ ...base, price: -5, rate: -5 }),
    breakdown({ ...base, price: NaN }),
  ]) {
    assert.ok(Number.isFinite(result.total));
    assert.equal(
      result.total,
      Object.values(result.parts).reduce((sum, value) => sum + value, 0),
    );
  }
});

const ok = (text, locale, kind) => {
  const result = parseNumber(text, locale, kind, "$");
  assert.equal(result.ok, true, `${text} in ${locale} should parse`);
  return result.value;
};
const reason = (text, locale, kind) => {
  const result = parseNumber(text, locale, kind, "$");
  assert.equal(result.ok, false, `${text} in ${locale} should not parse`);
  return result.reason;
};

test("whole amounts parse with the locale's grouping", () => {
  assert.equal(ok("450000", "en"), 450000);
  assert.equal(ok("450,000", "en"), 450000);
  assert.equal(ok(" $450,000 ", "en"), 450000);
  assert.equal(ok("450.000", "de"), 450000);
  assert.equal(ok("1.234.567", "de"), 1234567);
  assert.equal(ok("1 234 567", "fr"), 1234567);
  assert.equal(ok("12,34,567", "en-IN"), 1234567);
});

test("whole amounts that cannot be read are refused, not guessed", () => {
  assert.equal(reason("", "en"), "empty");
  assert.equal(reason("   ", "en"), "empty");
  assert.equal(reason("abc", "en"), "invalid");
  assert.equal(reason("450,00", "en"), "invalid");
  assert.equal(reason("4,50,000", "en"), "invalid");
  assert.equal(reason("1,2,3", "en"), "invalid");
  assert.equal(reason("450k", "en"), "invalid");
  assert.equal(reason("1.5", "en"), "invalid");
  assert.equal(reason("1.2.3", "en"), "invalid");
});

test("text that reads as two different numbers is flagged as ambiguous", () => {
  assert.equal(reason("450.000", "en"), "ambiguous");
  assert.equal(reason("1.234.567", "en"), "invalid");
  assert.equal(reason("1.234", "en"), "ambiguous");
  assert.equal(reason("450,000", "de"), "ambiguous");
});

test("rates parse as plain decimals and flag a foreign decimal separator", () => {
  assert.equal(ok("6.5", "en", "rate"), 6.5);
  assert.equal(ok(".5", "en", "rate"), 0.5);
  assert.equal(ok("0", "en", "rate"), 0);
  assert.equal(ok("6,5", "de", "rate"), 6.5);
  assert.equal(ok("0.000000000000001", "en", "rate"), 1e-15);
  assert.equal(reason("6,5", "en", "rate"), "ambiguous");
  assert.equal(reason("6.5.5", "en", "rate"), "invalid");
  assert.equal(ok("6.5%", "en", "rate"), 6.5);
  assert.equal(reason(".", "en", "rate"), "invalid");
});

test("a minus sign parses as a negative value for the range check to refuse", () => {
  assert.equal(ok("-5", "en"), -5);
  assert.equal(ok("-6.5", "en", "rate"), -6.5);
});

test("every user-visible string has an English default", () => {
  for (const [key, value] of Object.entries(defaultStrings)) assert.ok(value.length > 0, key);
});

test("the calculator behavior ships in the package, and the catalog says how to load it", () => {
  const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");
  assert.equal(read("dist/calculator.js"), behaviorSource("calculator"));
  assert.ok(
    "calculator.js" in JSON.parse(read("dist/manifest.json")).files,
    "calculator.js is in the manifest",
  );
  const fragment = JSON.parse(read("catalog/patterns/calculator.json"));
  assert.ok(fragment.dependencies.includes("calculator.js"));
  assert.ok(fragment.dependencies.includes("format.js"));
  assert.ok(!fragment.dependencies.some((item) => item.startsWith("interactions.js")));
  assert.ok(Number.isInteger(budgets["calculator.js"]));
  // The workflow page only loads the shipped files; the behavior is not in it.
  const preview = read("workflows/calculator-preview.js")
    .replace(/\/\/.*$/gm, "")
    .trim();
  assert.equal(preview, 'import "../dist/format.js";\nimport "../dist/calculator.js";');
  const { UniformCalculator } = globalThis;
  for (const name of ["connect", "breakdown", "monthlyPayment", "parseNumber"])
    assert.equal(typeof UniformCalculator[name], "function", name);
});

test("parsing allows a trailing percent sign and a leading dollar sign, and keeps ambiguous input flagged", () => {
  assert.deepEqual(parseNumber("6.5%", "en-US", "rate", "$"), { ok: true, value: 6.5 });
  assert.deepEqual(parseNumber(" $450,000 ", "en-US", "whole", "$"), { ok: true, value: 450000 });
  assert.equal(parseNumber("6,5", "en-US", "rate", "$").reason, "ambiguous");
  assert.equal(parseNumber("450.000", "en-US", "whole", "$").reason, "ambiguous");
});

test("a 100% down payment leaves no loan", () => {
  assert.equal(breakdown({ ...base, downPercent: 100 }).parts.pi, 0);
});
