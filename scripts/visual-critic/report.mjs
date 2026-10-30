#!/usr/bin/env node
// Merges design-critic findings (JSON lines) into one markdown report grouped by rule.
//   node scripts/visual-critic/report.mjs findings1.jsonl [findings2.jsonl ...] [--out report.md]
// Reads stdin when no file is given. Lines that are not valid findings are listed at the end.
import { readFileSync, writeFileSync } from "node:fs";

const SEVERITY = ["high", "medium", "low"];
const FIELDS = ["page", "width", "theme", "severity", "rule", "where", "what", "fix"];

export function parse(text) {
  const findings = [];
  const rejected = [];
  for (const line of text.split("\n")) {
    const raw = line.trim();
    if (!raw || raw.startsWith("```")) continue;
    try {
      const f = JSON.parse(raw);
      const missing = FIELDS.filter((k) => f[k] === undefined || f[k] === "");
      if (missing.length) rejected.push(`${raw.slice(0, 100)} (missing ${missing.join(", ")})`);
      else findings.push(f);
    } catch {
      rejected.push(raw.slice(0, 100));
    }
  }
  return { findings, rejected };
}

const cell = (s) => String(s).replace(/\|/g, "\\|").replace(/\n/g, " ");
const count = (items, key) => {
  const m = new Map();
  for (const i of items) m.set(i[key], (m.get(i[key]) ?? 0) + 1);
  return m;
};
const rank = (f) => SEVERITY.indexOf(f.severity);

export function render({ findings, rejected }) {
  const lines = ["# Visual critic report", ""];
  const bySeverity = count(findings, "severity");
  lines.push(
    `${findings.length} findings on ${new Set(findings.map((f) => f.page)).size} pages: ` +
      SEVERITY.map((s) => `${bySeverity.get(s) ?? 0} ${s}`).join(", ") +
      ".",
    "",
  );
  const rules = [...new Set(findings.map((f) => f.rule))].sort(
    (a, b) =>
      findings.filter((f) => f.rule === b).length - findings.filter((f) => f.rule === a).length ||
      a.localeCompare(b),
  );
  for (const rule of rules) {
    const group = findings.filter((f) => f.rule === rule).sort((a, b) => rank(a) - rank(b));
    lines.push(`## ${rule} (${group.length})`, "");
    const perPage = [...count(group, "page")].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    lines.push("Pages: " + perPage.map(([p, n]) => `\`${p}\` ${n}`).join(", "), "");
    lines.push(
      "| Severity | Page | Width | Theme | Where | What | Fix |",
      "| --- | --- | --- | --- | --- | --- | --- |",
    );
    for (const f of group)
      lines.push(
        `| ${cell(f.severity)} | \`${cell(f.page)}\` | ${cell(f.width)} | ${cell(f.theme)} | ${cell(f.where)} | ${cell(f.what)} | ${cell(f.fix)} |`,
      );
    lines.push("");
  }
  const pages = [...new Set(findings.map((f) => f.page))].sort();
  if (pages.length) {
    lines.push(
      "## Findings per page",
      "",
      "| Page | High | Medium | Low | Total |",
      "| --- | --- | --- | --- | --- |",
    );
    const rows = pages.map((page) => {
      const own = findings.filter((f) => f.page === page);
      const n = (s) => own.filter((f) => f.severity === s).length;
      return { page, high: n("high"), medium: n("medium"), low: n("low"), total: own.length };
    });
    rows.sort((a, b) => b.total - a.total || a.page.localeCompare(b.page));
    for (const r of rows) lines.push(`| \`${r.page}\` | ${r.high} | ${r.medium} | ${r.low} | ${r.total} |`);
    lines.push("");
  }
  if (rejected.length) {
    lines.push(
      "## Lines that were not findings",
      "",
      ...rejected.map((r) => `- \`${r.replace(/`/g, "'")}\``),
      "",
    );
  }
  return lines.join("\n");
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const argv = process.argv.slice(2);
  const out = argv.includes("--out") ? argv.splice(argv.indexOf("--out"), 2)[1] : null;
  const text = argv.length ? argv.map((f) => readFileSync(f, "utf8")).join("\n") : readFileSync(0, "utf8");
  const md = render(parse(text));
  if (out) writeFileSync(out, md);
  else process.stdout.write(md);
}
