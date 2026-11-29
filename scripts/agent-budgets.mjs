// Offline instruction-size check. Estimates context size, not model-specific token usage.
import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const limits = {
  index: 6000,
  skill: 4000,
  catalog: 4000,
  component: 3000,
  snippet: 1000,
  reference: 6000,
};
export const estimateTokens = (text) => Math.ceil(text.length / 4);

export function agentBudgetReport(root) {
  const targets = [
    ["dist/llms.txt", limits.index],
    ["skills/uniform-design/SKILL.md", limits.skill],
    ["skills/format/SKILL.md", limits.skill],
    ["skills/component-demo/SKILL.md", limits.skill],
    ["dist/catalog/index.json", limits.catalog],
    ["docs/agents-snippet.md", limits.snippet],
  ];
  const errors = [];
  try {
    const catalog = JSON.parse(readFileSync(join(root, "dist/catalog.json"), "utf8"));
    if (!Array.isArray(catalog.components)) throw Error("components must be an array");
    for (const { id } of catalog.components) {
      if (typeof id !== "string" || !/^[a-z][a-z0-9-]*$/.test(id)) throw Error("invalid component id");
      targets.push([`dist/catalog/${id}.json`, limits.component]);
    }
  } catch (error) {
    errors.push({ path: "dist/catalog.json", error: error.message });
  }
  function walk(directory) {
    for (const entry of readdirSync(join(root, directory), { withFileTypes: true })) {
      const path = `${directory}/${entry.name}`;
      if (entry.isDirectory()) walk(path);
      else if (entry.isFile() && entry.name.endsWith(".md")) targets.push([path, limits.reference]);
    }
  }
  for (const references of [
    "skills/uniform-design/references",
    "skills/format/references",
    "skills/component-demo/references",
  ]) {
    try {
      walk(references);
    } catch (error) {
      errors.push({ path: references, error: error.message });
    }
  }
  const contributors = ".claude/skills";
  try {
    for (const entry of readdirSync(join(root, contributors), { withFileTypes: true })) {
      // Symlinked Format adapters already point at the canonical, budgeted bundle.
      if (entry.isDirectory()) targets.push([`${contributors}/${entry.name}/SKILL.md`, limits.skill]);
    }
  } catch (error) {
    errors.push({ path: contributors, error: error.message });
  }
  const entries = targets
    .map(([path, limit]) => {
      try {
        const text = readFileSync(join(root, path), "utf8");
        const estimatedTokens = estimateTokens(text);
        return {
          path,
          estimatedTokens,
          limit,
          overBy: Math.max(0, estimatedTokens - limit),
          pass: estimatedTokens <= limit,
        };
      } catch (error) {
        return { path, limit, pass: false, error: error.message };
      }
    })
    .sort((a, b) => a.path.localeCompare(b.path));
  return {
    method: "ceil(JavaScript text.length / 4); estimate only, not a model tokenizer",
    entries,
    errors,
    pass: !errors.length && entries.every((entry) => entry.pass),
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  if (args.length > 1 || args.some((arg) => arg !== "--json")) {
    console.error("Usage: npm run check:agent-budgets [-- --json]");
    process.exitCode = 2;
  } else {
    const report = agentBudgetReport(fileURLToPath(new URL("../", import.meta.url)));
    if (args.includes("--json")) console.log(JSON.stringify(report, null, 2));
    else {
      console.log(`Agent-document budgets: ${report.entries.length} files checked. ${report.method}.`);
      for (const entry of report.entries.filter((entry) => !entry.pass))
        console.log(
          `${entry.path}: ${entry.error || `${entry.estimatedTokens} estimated tokens / ${entry.limit} (${entry.overBy} over)`}`,
        );
      for (const error of report.errors) console.log(`${error.path}: ${error.error}`);
      console.log(
        report.pass
          ? "All files are within budget."
          : "Budget check failed. Split oversized references; do not raise limits to hide growth.",
      );
    }
    process.exitCode = report.pass ? 0 : 1;
  }
}
