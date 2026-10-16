import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { entryProblems } from "./budget-entries.mjs";
// Gzip budgets per shipped module. The published targets are core CSS ≤ 12 KB and core + app + site
// (design.css) ≤ 30 KB; optional modules carry their own budgets. A budget measures download size, not
// runtime latency.
const budgets = {
  "core.css": 12000,
  "app.css": 8000,
  "site.css": 10000,
  "design.css": 30000,
  "design.embed.css": 30000,
  "widgets.css": 8000,
  "map.css": 8000,
  // Token CSS carries every role for both modes and both contrast levels (three axes, see docs/tokens.md).
  "tokens.css": 3800,
  "vars.css": 3600,
  "uniform.css": 1200,
  "maplibre-gl.css": 400,
  "leaflet.css": 400,
  // The icon sprite is fetched once and cached; icons.json is for tools and never loads on a page.
  "icons.svg": 11200,
  "icons.json": 10000,
  "interactions.js": 11300,
  "context-menu.js": 4100,
  "charts.js": 3850,
  "matrix.js": 2050,
  "strings.js": 2100,
  "format.js": 5200,
  "calculator.js": 4850,
  "agent-api.mjs": 3500,
  "theme.js": 36000,
  // catalog.json is held per entry (below) with this total as a backstop.
  "catalog.json": 80000,
  "map.js": 3450,
  "maplibre.js": 7400,
  "map-list.js": 7550,
  // Loaded only with data-u-debug or ?u-debug, so outside the core path; carries the pre-1.0 names inline.
  "debug.js": 6550,
  "vendor/maplibre/maplibre-gl.mjs": 350000,
  "vendor/maplibre/maplibre-gl-worker.mjs": 170000,
  "vendor/maplibre/maplibre-gl.css": 14000,
  "vendor/leaflet.js": 45000,
  "vendor/leaflet.css": 5000,
};
let failed = false;
for (const [path, max] of Object.entries(budgets)) {
  const bytes = gzipSync(readFileSync(new URL(`../dist/${path}`, import.meta.url))).length;
  console.log(`${path}: ${bytes} gzip bytes / ${max}`);
  if (bytes > max) failed = true;
}
const problems = entryProblems(
  JSON.parse(readFileSync(new URL("../dist/catalog.json", import.meta.url), "utf8")),
);
for (const problem of problems) console.log(problem);
if (problems.length) failed = true;
if (failed) process.exitCode = 1;
