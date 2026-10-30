import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { ENTRY_CEILING, ENTRY_LIMITS, entryProblems, entryWeights } from "../../scripts/budget-entries.mjs";
import { budgets, budgetFor, PART_CEILING } from "../../scripts/budgets.mjs";

// The catalog is held per entry, so one entry cannot use the room of the rest and a failure names it.
const catalog = JSON.parse(readFileSync(new URL("../../dist/catalog.json", import.meta.url), "utf8"));

test("every shipped catalog entry is inside its ceiling", () => {
  assert.deepEqual(entryProblems(catalog), []);
  assert.ok(entryWeights(catalog).length > 40);
});

test("an oversized entry fails and the message names it", () => {
  const fat = structuredClone(catalog);
  fat.components
    .find((c) => c.id === "tabs")
    .limitations.push(...Array.from({ length: 400 }, (_, i) => `padding ${i} ${Math.random()}`));
  const problems = entryProblems(fat);
  assert.equal(problems.length, 1);
  assert.match(problems[0], /components\/tabs: \d+ gzip bytes \/ 3100/);
});

test("the limits are the documented ones and the total keeps a backstop", () => {
  assert.equal(ENTRY_CEILING, 3100);
  assert.deepEqual(Object.keys(ENTRY_LIMITS).sort(), [
    "components/card",
    "components/charts",
    "components/field",
    "components/review",
    "patterns/calculator",
    "patterns/map-list",
    "patterns/multi-step-intake",
    "patterns/property-detail",
    "patterns/searchable-collection",
    "patterns/status-dashboard",
  ]);
  assert.equal(budgets["catalog.json"], 118150);
});

// The behavior layer: every file in dist/behaviors/ has a budget (its own line, or the part ceiling for a part
// that does not have one yet), the core stays small, and the all-in file keeps its generous one.
test("every behavior file is held to a budget, and the core is the smallest", () => {
  const files = readdirSync(new URL("../../dist/behaviors/", import.meta.url)).map((f) => `behaviors/${f}`);
  assert.ok(files.includes("behaviors/core.js") && files.length > 10);
  for (const file of files) assert.ok(Number.isInteger(budgetFor(file)), file);
  assert.ok(budgets["behaviors/core.js"] <= 2500);
  assert.equal(budgetFor("behaviors/not-yet-listed.js"), PART_CEILING);
  assert.equal(budgetFor("not-a-kit-file.js"), undefined);
  assert.ok(budgets["interactions.js"] > budgets["behaviors/core.js"] * 4);
});
