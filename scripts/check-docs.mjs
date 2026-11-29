#!/usr/bin/env node
// Fails when hand-written docs disagree with package.json or claim more than the tests verify.
//   - every version number in the README, docs/*.md and the docs-site sources equals package.json's
//     (exceptions: 1.0.0, the first npm release named by ADR 0006, and the vendored MapLibre version)
//   - package-lock.json, dist/catalog.json and the newest CHANGELOG section match package.json
//   - no text claims accessibility conformance, certification or axe-tested compliance
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const read = (p) => readFileSync(join(ROOT, p), "utf8");
const { version } = JSON.parse(read("package.json"));
const errors = [];

const lock = JSON.parse(read("package-lock.json"));
if (lock.version !== version) errors.push(`package-lock.json version ${lock.version} != ${version}`);
if (lock.packages?.[""]?.version !== version)
  errors.push(`package-lock.json packages[""] version ${lock.packages?.[""]?.version} != ${version}`);
if (existsSync(join(ROOT, "dist/catalog.json"))) {
  const catalog = JSON.parse(read("dist/catalog.json"));
  if (catalog.version !== version) errors.push(`dist/catalog.json version ${catalog.version} != ${version}`);
}
const newest = read("CHANGELOG.md")
  .match(/^## .+$/gm)
  ?.find((h) => !/unreleased/i.test(h));
if (!newest?.includes(`v${version}`))
  errors.push(`CHANGELOG.md: newest released section is "${newest}", expected v${version}`);

const files = [
  "README.md",
  "site/index.html",
  "site/docs.js",
  ...readdirSync(join(ROOT, "docs"))
    .filter((f) => f.endsWith(".md"))
    .map((f) => `docs/${f}`),
];
// Third-party versions must match the vendored copy's recorded provenance.
const maplibre = JSON.parse(read("vendor/maplibre/provenance.json")).version;
const catalogSchema = JSON.parse(read("catalog/meta.json")).schemaVersion;
const ALLOWED = new Set([version, "1.0.0", maplibre, catalogSchema]);
// The strongest wording the tests support is automated axe plus keyboard checks; never conformance.
const OVERCLAIMS = [
  /WCAG[\s_-]*2(?:\.\d)?[\s_-]*AA[^.\n]{0,40}(?:axe[\s_-]*tested|compliant|conforman|certified|passes)/i,
  /\b(?:WCAG|ADA|Section 508)[- ]?(?:compliant|conformant|certified)\b/i,
  /\baccessibility[- ]certified\b/i,
  /\baxe[- ]tested\b/i,
];
for (const f of files) {
  read(f)
    .split("\n")
    .forEach((line, i) => {
      for (const m of line.matchAll(/(?<![\w.\-/])v?(\d+\.\d+\.\d+)(?![\w.])/g))
        if (!ALLOWED.has(m[1]))
          errors.push(`${f}:${i + 1}: version ${m[1]} disagrees with package.json (${version})`);
      for (const re of OVERCLAIMS)
        if (re.test(line)) errors.push(`${f}:${i + 1}: unsupported accessibility claim`);
    });
}

if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}
console.log(`docs agree with package.json (${version}); ${files.length} files checked`);
