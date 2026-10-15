import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ENTRY_CEILING, ENTRY_LIMITS, entryProblems, entryWeights } from "../../scripts/budget-entries.mjs";

// The catalog is held per entry, so one entry cannot use the room of the rest and a failure names it.
const catalog = JSON.parse(readFileSync(new URL("../../dist/catalog.json", import.meta.url), "utf8"));

test("every shipped catalog entry is inside its ceiling", () => {
  assert.deepEqual(entryProblems(catalog), []);
  assert.ok(entryWeights(catalog).length > 40);
});

test("an oversized entry fails and the message names it", () => {
  const fat = structuredClone(catalog);
  fat.components
    .find((c) => c.id === "card")
    .limitations.push(...Array.from({ length: 400 }, (_, i) => `padding ${i} ${Math.random()}`));
  const problems = entryProblems(fat);
  assert.equal(problems.length, 1);
  assert.match(problems[0], /components\/card: \d+ gzip bytes \/ 3000/);
});

test("the limits are the documented ones and the total keeps a backstop", () => {
  assert.equal(ENTRY_CEILING, 3000);
  assert.deepEqual(Object.keys(ENTRY_LIMITS).sort(), ["components/charts", "patterns/map-list"]);
  assert.match(
    readFileSync(new URL("../../scripts/budgets.mjs", import.meta.url), "utf8"),
    /"catalog.json": 80000/,
  );
});
