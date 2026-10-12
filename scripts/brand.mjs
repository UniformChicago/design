#!/usr/bin/env node
// Generates the stylesheet for one brand file.
//   node scripts/brand.mjs path/to/my-brand.json [--out my-brand.css]
// The theme function (createTheme, build/theme-api.mjs; the same code as dist/theme.js) solves the brand
// for both modes and both contrast levels and checks every contrast pair the role registry declares; this
// script writes the brand stage it returns (link it after design.css and set data-u-brand="<name>"). Without
// --out the CSS goes to standard output and the report to standard error.
import { writeFileSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { readThemeData, readBrand } from "../build/theme.mjs";
import { createTheme } from "../build/theme-api.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const args = process.argv.slice(2);
const outIndex = args.indexOf("--out");
const out = outIndex >= 0 ? args.splice(outIndex, 2)[1] : null;
const file = args[0];
if (!file || (outIndex >= 0 && !out)) {
  console.error("usage: node scripts/brand.mjs <brand.json> [--out <file.css>]");
  process.exit(2);
}

const data = readThemeData(ROOT);
const input = readBrand(resolve(file), file);
if (Object.hasOwn(data.brands, input.name)) {
  console.error(`${file}: a brand named ${input.name} already exists`);
  process.exit(1);
}
const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
const { css, report } = createTheme(input, { ...data, package: { name: pkg.name, version: pkg.version } });

// Every declared pair must meet the policy before anything is written.
const failures = report.pairs.filter((p) => !p.pass);
if (failures.length) {
  console.error(
    `Contrast failures:\n  ${failures
      .map(
        (p) =>
          `${input.name}/${p.mode}/${p.contrast} ${p.role} on ${p.on}${p.state ? ` (${p.state})` : ""}: ${p.ratio.toFixed(2)}`,
      )
      .join("\n  ")}`,
  );
  process.exit(1);
}

const summary = `Brand "${input.name}": ${report.pairs.length} contrast pairs meet the policy in every mode and contrast level.`;
if (out) {
  writeFileSync(out, css);
  console.log(`${summary}\nWrote ${out}`);
} else {
  process.stdout.write(css);
  console.error(summary);
}
