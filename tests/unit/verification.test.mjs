// Each catalog fragment's `verification` names the checks that cover it. A named browser spec must exist and
// must mention the fragment's block (or its element or attribute), so the claim cannot point at a file that
// tests something else. A fragment that still points at the whole suite is listed in GAPS: the list can only
// shrink.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const ROOT = new URL("../..", import.meta.url).pathname;
const fragments = [];
for (const dir of ["foundations", "components", "patterns"])
  for (const file of readdirSync(join(ROOT, "catalog", dir)).filter((f) => f.endsWith(".json")))
    fragments.push(JSON.parse(readFileSync(join(ROOT, "catalog", dir, file), "utf8")));

const SUITE = "npm run test:a11y";
const SPEC = /^npx playwright test (\S+\.spec\.mjs)$/;

// Fragments no browser spec names yet. Add a spec that exercises the block, then remove the entry.
const GAPS = new Set(["component-states", "identity", "map-preview", "status-dashboard"]);

// Attributes a spec may use to reach a pattern that has no block of its own.
const ALSO = { "multi-step-intake": ["data-u-step"] };

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const mentions = (text, fragment) =>
  [
    ...(fragment.blocks ?? []).map((b) => escape(b)),
    `(?:data-)?u-${escape(fragment.id)}`,
    ...(ALSO[fragment.id] ?? []).map(escape),
    // The fragment's behavior parts are mounted by data-u-<part> (data-u-stepper).
    ...(fragment.behavior ?? []).map((b) => `data-u-${escape(b.replace(/^.*\/|\.js$/g, ""))}`),
    escape(fragment.id),
  ].some((name) => new RegExp(`(?<![\\w-])${name}(?![A-Za-z0-9-])`).test(text));

test("every named spec exists and mentions the fragment's block", () => {
  const problems = [];
  for (const fragment of fragments)
    for (const command of fragment.verification ?? []) {
      const match = SPEC.exec(command);
      if (!match) continue;
      const path = join(ROOT, match[1]);
      if (!existsSync(path)) problems.push(`${fragment.id}: ${match[1]} does not exist`);
      else if (!mentions(readFileSync(path, "utf8"), fragment))
        problems.push(
          `${fragment.id}: ${match[1]} never mentions ${(fragment.blocks ?? [fragment.id]).join(", ")}`,
        );
    }
  assert.deepEqual(problems, []);
});

test("verification names specific specs, not the whole suite", () => {
  const whole = fragments.filter((f) => (f.verification ?? []).includes(SUITE)).map((f) => f.id);
  assert.deepEqual(
    whole.filter((id) => !GAPS.has(id)),
    [],
    "name the spec files that cover it",
  );
  // A fragment that gained a spec leaves the gap list.
  for (const id of GAPS) {
    const fragment = fragments.find((f) => f.id === id);
    assert.ok(fragment, `${id} is not a fragment`);
    assert.ok(
      (fragment.verification ?? []).includes(SUITE) && !fragment.verification.some((c) => SPEC.test(c)),
      `${id} names specs now: remove it from GAPS`,
    );
  }
  for (const fragment of fragments.filter((f) => f.verification && f.kind !== "foundation"))
    assert.ok(
      fragment.verification.some((c) => SPEC.test(c) || c === SUITE),
      `${fragment.id} names no browser check`,
    );
});
