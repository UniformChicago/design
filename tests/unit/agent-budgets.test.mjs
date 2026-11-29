import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { agentBudgetReport, estimateTokens } from "../../scripts/agent-budgets.mjs";

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), "uniform-agent-budget-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const put = (path, text) => {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  };
  for (const path of [
    "dist/llms.txt",
    "skills/uniform-design/SKILL.md",
    "skills/format/SKILL.md",
    "skills/component-demo/SKILL.md",
    "skills/component-demo/references/uniform.md",
    "skills/format/references/review.md",
    ".claude/skills/example/SKILL.md",
    "dist/catalog/index.json",
    "docs/agents-snippet.md",
    "dist/catalog/button.json",
    "skills/uniform-design/references/components/button.md",
  ])
    put(path, "small");
  put("dist/catalog.json", JSON.stringify({ components: [{ id: "button" }] }));
  return { root, put };
}

test("token estimates round up text length without claiming tokenizer precision", () => {
  assert.equal(estimateTokens(""), 0);
  assert.equal(estimateTokens("abcd"), 1);
  assert.equal(estimateTokens("abcde"), 2);
  assert.equal(estimateTokens("é😀"), 1);
});

test("exact budget passes, one extra character fails with the measured overage", (t) => {
  const { root, put } = fixture(t);
  put("skills/uniform-design/SKILL.md", "x".repeat(16000));
  assert.equal(agentBudgetReport(root).pass, true);
  put("skills/uniform-design/SKILL.md", "x".repeat(16001));
  const report = agentBudgetReport(root);
  assert.equal(report.pass, false);
  assert.deepEqual(
    report.entries
      .filter((entry) => !entry.pass)
      .map(({ path, estimatedTokens, limit, overBy }) => ({ path, estimatedTokens, limit, overBy })),
    [{ path: "skills/uniform-design/SKILL.md", estimatedTokens: 4001, limit: 4000, overBy: 1 }],
  );
});

test("new nested references and catalog component summaries cannot escape discovery", (t) => {
  const { root, put } = fixture(t);
  put("skills/uniform-design/references/patterns/deep/recipe.md", "x".repeat(24001));
  put("dist/catalog/button.json", "x".repeat(12001));
  const report = agentBudgetReport(root);
  assert.equal(report.pass, false);
  assert.equal(report.entries.filter((entry) => !entry.pass).length, 2);
  assert.equal(report.entries.find((entry) => entry.path.endsWith("recipe.md")).limit, 6000);
  // Deliberately complete, on-demand machine/bulk references have no instruction budget.
  put("dist/llms-full.txt", "x".repeat(50000));
  assert.equal(agentBudgetReport(root).entries.length, report.entries.length);
});

test("Format references and contributor skills use the same maintained budgets", (t) => {
  const { root, put } = fixture(t);
  put("skills/format/references/review.md", "x".repeat(24001));
  put(".claude/skills/example/SKILL.md", "x".repeat(16001));
  const report = agentBudgetReport(root);
  assert.equal(report.pass, false);
  assert.deepEqual(
    report.entries.filter((entry) => !entry.pass).map((entry) => entry.path),
    [".claude/skills/example/SKILL.md", "skills/format/references/review.md"],
  );
});

test("missing generated files, reference directories and invalid catalog fail visibly", (t) => {
  const { root, put } = fixture(t);
  rmSync(join(root, "dist/llms.txt"));
  rmSync(join(root, "skills/uniform-design/references"), { recursive: true });
  put("dist/catalog.json", "bad JSON");
  const report = agentBudgetReport(root);
  assert.equal(report.pass, false);
  assert.equal(report.errors.length, 2);
  assert.ok(report.entries.find((entry) => entry.path === "dist/llms.txt").error);
});
