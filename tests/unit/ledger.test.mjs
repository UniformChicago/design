import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// One ledger grammar: every host reads the shared edge scale and marker from theme.css, and none keeps its own.
const css = (name) =>
  readFileSync(new URL(`../../components/src/${name}.css`, import.meta.url), "utf8").replace(
    /\/\*[\s\S]*?\*\//g,
    "",
  );
const theme = css("theme");
const HOSTS = [
  ["tag", ".u-tag", "inline"],
  ["facts", ".u-facts dd", "inline"],
  ["callout", ".u-callout", "block"],
  ["panel", ".u-panel", "block"],
  ["field", ".u-field__error", "block"],
  ["field", ".u-error-summary", "block"],
  ["file", ".u-file-row", "block"],
];
const markerList = () => /([^{}]+)\{\s*content: "";/.exec(theme)[1];
const rule = (selector) =>
  [...theme.matchAll(/([^{}]+)\{([^{}]*)\}/g)].find((m) =>
    m[1]
      .split(/,\s*(?![^(]*\))/)
      .map((x) => x.trim())
      .includes(selector),
  )?.[2];

test("the edge scale is declared once, in theme.css: 2px inline, 3px block", () => {
  assert.match(theme, /--u-ledger-edge-inline:\s*2px;/);
  assert.match(theme, /--u-ledger-edge-block:\s*3px;/);
  assert.equal((theme.match(/--u-ledger-edge-(inline|block):/g) || []).length, 2);
});

test("every ledger host draws its edge from the scale, never a literal width", () => {
  for (const [file, host, size] of HOSTS) {
    const edges = [...css(file).matchAll(/border-inline-start:\s*([^;]+);/g)].map((m) => m[1]);
    assert.ok(
      edges.some((e) => e.includes(`var(--u-ledger-edge-${size})`) && e.includes("var(--u-status-color)")),
      `${host} (${file}.css) uses the ${size} edge and the status color`,
    );
    for (const edge of edges) assert.doesNotMatch(edge, /^\d+px/, `${file}.css: literal edge width ${edge}`);
  }
});

test("every marker host is in the shared marker rule, and none draws its own", () => {
  const list = markerList();
  for (const host of [
    ".u-panel:is(.u-panel--info",
    ".u-field__error::before",
    ".u-error-summary::before",
    ".u-file-row:is(",
    ".u-callout::before",
    ".u-tag:is(",
  ])
    assert.ok(list.includes(host), host);
  for (const file of ["tag", "facts", "callout", "panel", "field", "file"])
    assert.doesNotMatch(css(file), /clip-path|--u-status-shape:|--u-status-color:|content: "/, file);
});

test("states map to roles in theme.css: warning row, danger rows, neutral without a marker", () => {
  assert.match(rule('.u-field__error[data-u-state="warning"]'), /--u-color-warning/);
  assert.match(rule(".u-field__error"), /--u-color-danger/);
  assert.match(rule(".u-error-summary"), /--u-color-danger/);
  assert.match(rule('.u-file-row[data-u-state="rejected"]'), /--u-color-danger/);
  assert.match(rule('.u-file-row[data-u-state="in-review"]'), /--u-color-warning/);
  assert.match(rule('.u-file-row[data-u-state="done"]'), /--u-color-success/);
  assert.match(rule('.u-file-row[data-u-state="uploaded"]'), /--u-color-info/);
  for (const sel of [
    ".u-tag--neutral",
    '.u-file-row[data-u-state="needed"]',
    '.u-facts dd[data-u-state="withheld"]',
  ]) {
    const body = rule(sel);
    assert.match(body, /--u-color-on-surface-muted/, sel);
    assert.doesNotMatch(body, /--u-status-shape/, sel);
  }
  assert.doesNotMatch(markerList(), /neutral|needed|facts/);
});
