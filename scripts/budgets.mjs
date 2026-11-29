import { readFileSync, readdirSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { fileURLToPath } from "node:url";
import { entryProblems } from "./budget-entries.mjs";
// Gzip budgets per shipped module. The published targets are core CSS ≤ 15 KB and core + app + site
// (design.css) ≤ 30 KB; optional modules carry their own budgets. A budget measures download size, not
// runtime latency.
// Tests import these numbers (budgets, PART_CEILING, budgetFor) rather than keeping copies.
export const budgets = {
  "core.css": 15100, // measured 13736 + 10% (media object and group label)
  "app.css": 10600, // measured 9645 + 10%: the arrival and the step progress and row
  "site.css": 5100, // code-block adds shared framing; measured 4960 gzip bytes
  "design.css": 27800, // shared overflow surface; measured 26926 gzip bytes
  "design.embed.css": 28400, // shared overflow surface; measured 27515 gzip bytes
  "widgets.css": 4500,
  "map.css": 7050, // measured 5788 + 10%: the search layout and the property detail page (property-detail.css)
  // Token CSS carries every role for both modes and both contrast levels (three axes, see docs/tokens.md).
  "tokens.css": 3650,
  "vars.css": 3250,
  "uniform.css": 1250,
  "maplibre-gl.css": 250,
  "leaflet.css": 250,
  // The icon sprite is fetched once and cached; icons.json is for tools and never loads on a page.
  "icons.svg": 11850,
  "icons.json": 10450,
  // Every behavior in one file, for pages that want them all; generous, since each new part lands here too.
  "interactions.js": 33400, // optional copyCode behavior; measured 32150
  // The same behaviors one file each (see docs/distribution.md): the core every part needs, held tight, and
  // each part at its measured size plus about 10%.
  "behaviors/core.js": 1550,
  "behaviors/code-block.js": 2050, // measured 1830: copy recovery, stale completion and disposal
  "behaviors/carousel.js": 1500,
  "behaviors/collection.js": 1200,
  "behaviors/combobox.js": 3300,
  "behaviors/date.js": 750,
  "behaviors/dialog.js": 750,
  "behaviors/file.js": 1800, // measured 1627: native reset and disposal restore field/status state
  "behaviors/loading.js": 1600, // measured 1448 + 10%: the arrival (mark, clear, replay)
  "behaviors/navbar.js": 850,
  "behaviors/panorama.js": 3600,
  "behaviors/popover.js": 3050,
  "behaviors/gallery.js": 900,
  "behaviors/hotspots.js": 1950,
  "behaviors/progress.js": 1200,
  "behaviors/review.js": 2550, // measured 2301: Undo waits for the app like Approve and Reject, and can fail back
  "behaviors/search.js": 960, // measured 867: read-only/disabled guard and reset/observer cleanup
  "behaviors/sheet.js": 3050, // measured 2730: the part now draws the real handle button, the close button and the inline sheet
  "behaviors/slider.js": 920, // measured 825: associated output, native reset and disposal
  "behaviors/stepper.js": 1200,
  "behaviors/table.js": 1250,
  "behaviors/listing.js": 1900, // measured 1721 + 10%
  "behaviors/tabs.js": 1800,
  "behaviors/toast.js": 2900,
  "behaviors/tour.js": 1450,
  "behaviors/validation.js": 3950,
  "behaviors/viewer.js": 4300,
  "context-menu.js": 4250,
  "charts.js": 4550,
  "matrix.js": 2350,
  "strings.js": 2150,
  "format.js": 5750, // measured 5211: markerPrice can round the high end of a range up
  "calculator.js": 5950,
  "agent-api.mjs": 2650, // 2380 measured: bounded pagination and markup-free responses, +10% headroom
  "theme.js": 39900,
  // catalog.json is held per entry (below) with this total as a backstop.
  "catalog.json": 124500, // measured 113175 + 10%: every entry carries the full pattern language
  "map.js": 5150,
  "maplibre.js": 7750,
  "map-list.js": 28300, // measured 25720: result cards, filters, search, details photos and the photo transitions
  "map-draw.js": 5150,
  // Loaded only with data-u-debug or ?u-debug, so outside the core path; carries the pre-1.0 names inline.
  "debug.js": 7400,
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
