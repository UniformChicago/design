import { readFileSync, readdirSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { fileURLToPath } from "node:url";
import { entryProblems } from "./budget-entries.mjs";
// Gzip budgets per shipped module. The published targets are core CSS ≤ 12 KB and core + app + site
// (design.css) ≤ 30 KB; optional modules carry their own budgets. A budget measures download size, not
// runtime latency.
// Tests import these numbers (budgets, PART_CEILING, budgetFor) rather than keeping copies.
export const budgets = {
  "core.css": 12500, // status ledger markers (+123) and the map placeholder on the one busy pulse (+20); reset to measured +10% at stage close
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
  // Every behavior in one file, for pages that want them all; generous, since each new part lands here too.
  "interactions.js": 25000,
  // The same behaviors one file each (see docs/distribution.md): the core every part needs, held tight, and
  // each part at its measured size plus about 10%.
  "behaviors/core.js": 1500,
  "behaviors/carousel.js": 1450,
  "behaviors/collection.js": 1200,
  "behaviors/combobox.js": 3450,
  "behaviors/date.js": 750,
  "behaviors/dialog.js": 700,
  "behaviors/file.js": 1000,
  "behaviors/loading.js": 1100,
  "behaviors/navbar.js": 850,
  "behaviors/popover.js": 2500,
  "behaviors/gallery.js": 900,
  "behaviors/hotspots.js": 1950,
  "behaviors/progress.js": 1200,
  "behaviors/review.js": 2250,
  "behaviors/search.js": 750,
  "behaviors/sheet.js": 3000, // measured 2730: the part now draws the real handle button, the close button and the inline sheet
  "behaviors/slider.js": 600,
  "behaviors/stepper.js": 1600,
  "behaviors/table.js": 1250,
  "behaviors/tabs.js": 1800,
  "behaviors/toast.js": 2500,
  "behaviors/tour.js": 1450,
  "behaviors/validation.js": 3600,
  "behaviors/viewer.js": 3950,
  "context-menu.js": 4100,
  "charts.js": 4500,
  "matrix.js": 2300,
  "strings.js": 2100,
  "format.js": 5230, // measured 5211: markerPrice can round the high end of a range up
  "calculator.js": 4850,
  "agent-api.mjs": 3500,
  "theme.js": 36500,
  // catalog.json is held per entry (below) with this total as a backstop.
  "catalog.json": 80000,
  "map.js": 4650,
  "maplibre.js": 7100,
  "map-list.js": 22900,
  "map-draw.js": 4850,
  // Loaded only with data-u-debug or ?u-debug, so outside the core path; carries the pre-1.0 names inline.
  "debug.js": 6800,
  "vendor/maplibre/maplibre-gl.mjs": 350000,
  "vendor/maplibre/maplibre-gl-worker.mjs": 170000,
  "vendor/maplibre/maplibre-gl.css": 14000,
  "vendor/leaflet.js": 45000,
  "vendor/leaflet.css": 5000,
};
// A behavior part the list above does not name yet (one just added) is held to this ceiling until it gets
// its own line; the run says so.
export const PART_CEILING = 2000;
export const budgetFor = (path) =>
  budgets[path] ?? (/^behaviors\/[a-z][a-z0-9-]*\.js$/.test(path) ? PART_CEILING : undefined);
const dist = (path) => new URL(`../dist/${path}`, import.meta.url);
export const gzipSize = (path) => gzipSync(readFileSync(dist(path))).length;

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let failed = false;
  const parts = readdirSync(dist("behaviors"))
    .filter((file) => file.endsWith(".js"))
    .map((file) => `behaviors/${file}`);
  for (const path of [...new Set([...Object.keys(budgets), ...parts])]) {
    const bytes = gzipSize(path);
    const max = budgetFor(path);
    const note = budgets[path] === undefined ? " (default part ceiling; give it its own line)" : "";
    console.log(`${path}: ${bytes} gzip bytes / ${max}${note}`);
    if (bytes > max) failed = true;
  }
  const problems = entryProblems(JSON.parse(readFileSync(dist("catalog.json"), "utf8")));
  for (const problem of problems) console.log(problem);
  if (problems.length) failed = true;
  if (failed) process.exitCode = 1;
}
