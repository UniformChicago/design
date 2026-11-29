import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { lintSource, scannedFiles } from "../../scripts/lint-sinks.mjs";

const fixture = (name) => readFileSync(new URL(`../fixtures/sinks/${name}`, import.meta.url), "utf8");

test("the sink lint reports every injection sink in the bad fixture, one per line", () => {
  const lines = lintSource(fixture("bad.js")).map((p) => p.line);
  const expected = [];
  for (let line = 2; line <= 17; line++) expected.push(line);
  assert.deepEqual([...new Set(lines)], expected);
});

test("the sink lint ignores comments, string contents, regex bodies and look-alike names", () => {
  assert.deepEqual(lintSource(fixture("clean.js")), []);
});

test("kit scripts contain no injection sinks", () => {
  const files = scannedFiles();
  assert.ok(files.length >= 8, "interactions, atmosphere and agent scripts are scanned");
  for (const file of files) assert.deepEqual(lintSource(readFileSync(file, "utf8")), [], file);
});
