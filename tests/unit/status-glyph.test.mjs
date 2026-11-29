import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { lintDesign } from "../../agent/lint.mjs";

// Status needs a glyph: the tag and callout status variants draw the registry's marker for their role,
// and the design lint (rule status-glyph) flags any other status-colored element without a shape.
const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");
const catalog = JSON.parse(read("dist/catalog.json"));
const rules = (source) => lintDesign(source, catalog).map((finding) => finding.rule);

// The registry's status marker of each role, wherever the entry sits in tokens/registry.json.
const registry = JSON.parse(read("tokens/registry.json"));
const find = (node, key) => {
  if (!node || typeof node !== "object") return undefined;
  if (node[key]) return node[key];
  for (const value of Object.values(node)) {
    const hit = find(value, key);
    if (hit) return hit;
  }
};
const marker = (role) => find(registry, `color.${role}`).status;
const css = (path) => read(path).replace(/\/\*[\s\S]*?\*\//g, "");

// The shared marker: theme.css holds the one drawing; each status maps to one polygon.
const MAP = {
  success: [".u-tag--ok", ".u-callout--success", '.u-status[data-u-status="success"]'],
  warning: [".u-tag--warn", ".u-callout--warning", '.u-status[data-u-status="warning"]'],
  danger: [
    ".u-tag--danger",
    ".u-callout--danger",
    '.u-status[data-u-status="danger"]',
    ".u-empty--failure :is(.u-heading, .u-section-heading)",
  ],
  info: [".u-tag--info", ".u-callout", ".u-status"],
};
const mapping = (role) => {
  const theme = css("components/src/theme.css");
  for (const rule of theme.matchAll(/([^{}]+)\{([^{}]*--u-status-shape:[^{}]*)\}/g)) {
    const selectors = rule[1].split(/,\s*(?![^(]*\))/).map((x) => x.trim());
    if (MAP[role].every((sel) => selectors.includes(sel))) return rule[2];
  }
};

test("each status draws one line-icon polygon and its role color, from the registry's four shapes", () => {
  const polygons = new Set();
  for (const role of ["success", "warning", "danger", "info"]) {
    assert.ok(["circle", "triangle", "octagon", "square"].includes(marker(role).shape), role);
    const body = mapping(role);
    assert.ok(body, `${role} has a status mapping`);
    assert.match(body, new RegExp(`--u-status-color: var\\(--u-color-${role}\\);`), role);
    const polygon = /--u-status-shape:\s*(polygon\(\s*evenodd,[^;]+\));/.exec(body)?.[1];
    assert.ok(polygon, `${role} draws a polygon`);
    polygons.add(polygon);
  }
  assert.equal(polygons.size, 4, "four distinct shapes");
});

test("the marker is drawn once: no text character and no second copy of the drawing", () => {
  const theme = css("components/src/theme.css");
  // The shared rule fills the pseudo-element with the role color and clips it to the role's polygon.
  assert.match(theme, /content: "";/);
  assert.match(theme, /background: var\(--u-status-color\);\s*clip-path: var\(--u-status-shape\);/);
  assert.equal((theme.match(/--u-status-shape:\s*polygon/g) || []).length, 4);
  // Nowhere else in the kit does a status host draw a glyph, a shape or a polygon of its own.
  const host = /(\.u-tag|\.u-callout|\.u-status|\.u-empty--failure)[^{}]*\{([^{}]*)\}/g;
  for (const file of readdirSync(new URL("../../components/src", import.meta.url)).filter((f) =>
    f.endsWith(".css"),
  )) {
    if (file === "theme.css") continue;
    for (const [, , body] of css(`components/src/${file}`).matchAll(host)) {
      assert.doesNotMatch(body, /clip-path|--u-status-shape:|--u-status-color:/, `${file}: ${body}`);
      assert.doesNotMatch(body, /content: "[^"]/, `${file}: a text character in a status marker`);
    }
  }
  assert.doesNotMatch(theme, /content: "[^"]/);
});

test("every kind of status host is in the shared marker's selector list", () => {
  const theme = css("components/src/theme.css");
  const list = /([^{}]+)\{\s*content: "";/.exec(theme)[1];
  for (const host of [
    ".u-status::before",
    ".u-tag:is(.u-tag--ok, .u-tag--warn, .u-tag--danger, .u-tag--info)::before",
    ".u-callout::before",
    ".u-empty--failure :is(.u-heading, .u-section-heading)::before",
  ])
    assert.ok(list.includes(host), host);
});

test("the lint flags a status color with no shape, and accepts a marker, an icon, a trend or a drawn glyph", () => {
  const style = "<style>.badge { color: var(--u-color-success); }</style>";
  assert.deepEqual(rules(`${style}<span class="badge">Done</span>`), ["status-glyph"]);
  assert.deepEqual(
    rules(
      `${style}<span class="badge"><span class="u-status" data-u-status="success" aria-hidden="true"></span> Done</span>`,
    ),
    [],
  );
  assert.deepEqual(
    rules(
      `${style}<span class="badge"><svg class="u-icon" aria-hidden="true"><use href="icons.svg#u-icon-status-success"/></svg> Done</span>`,
    ),
    [],
  );
  assert.deepEqual(rules('.badge { color: var(--u-color-danger) } .badge::before { content: "×" }'), []);
  assert.deepEqual(rules(".badge { background: var(--u-color-warning) }"), ["status-glyph"]);
  assert.deepEqual(
    rules('<style>.badge { color: var(--u-color-on-surface) }</style><span class="badge">x</span>'),
    [],
  );
  assert.deepEqual(rules('<span data-u-tone="positive">+4%</span>'), ["status-glyph"]);
  assert.deepEqual(rules('<span data-u-tone="positive" data-u-trend="up">+4%</span>'), []);
  // Kit status classes draw their own marker, and plain tags are neutral.
  assert.deepEqual(rules('<span class="u-tag u-tag--ok">Final</span><span class="u-tag">Draft</span>'), []);
});

test("a marker counts only in the same element, before or after its words", () => {
  const style = "<style>.badge { color: var(--u-color-danger); }</style>";
  const marker = '<span class="u-status" data-u-status="danger" aria-hidden="true"></span>';
  assert.deepEqual(rules(`${style}<span class="badge">Failed ${marker}</span>`), []);
  assert.deepEqual(rules(`${style}<span class="badge"><b>Failed</b> ${marker}</span>`), []);
  // A marker in the element before it, or after it, belongs to that other element.
  assert.deepEqual(rules(`${style}<p>${marker} Saved</p><span class="badge">Failed</span>`), [
    "status-glyph",
  ]);
  assert.deepEqual(rules(`${style}<span class="badge">Failed</span>${marker}`), ["status-glyph"]);
  // Nested: the inner colored element has its own marker; the outer one has it through the inner one.
  assert.deepEqual(rules(`${style}<div class="badge"><span class="badge">x ${marker}</span></div>`), []);
});

test(
  "the status-glyph check stays linear on long inputs",
  { skip: process.env.UNIFORM_PERF !== "1" && "timing: runs alone in test:perf" },
  () => {
    // Growth, not wall time: eight times the input should cost about eight times as much (a quadratic pass
    // costs about sixty-four), a gap wide enough that load on a busy machine cannot close it. The ratio holds on a loaded machine where a fixed time budget does not.
    // Small and large runs are interleaved and each keeps its fastest of five, so a burst of load on a busy
    // machine slows both sides alike instead of skewing the ratio.
    const pair = (small, large) => {
      const best = [Infinity, Infinity];
      for (let i = 0; i < 5; i++)
        [small, large].forEach((source, side) => {
          const started = performance.now();
          lintDesign(source, catalog);
          best[side] = Math.min(best[side], performance.now() - started);
        });
      return best;
    };
    const cases = {
      braces: (n) => "a{".repeat(n * 25),
      "one long declaration run": (n) => `.x{${"color:var(--u-color-danger) ".repeat(n)}}`,
      "many rules": (n) => ".x{color:var(--u-color-danger)}".repeat(n),
      "many elements": (n) =>
        `<style>.b{color:var(--u-color-info)}</style>${'<span class="b">x</span>'.repeat(n * 2)}`,
      "unclosed elements": (n) =>
        `<style>.b{color:var(--u-color-info)}</style>${'<span class="b">x'.repeat(n * 2)}`,
    };
    for (const [name, make] of Object.entries(cases)) {
      const [measured, large] = pair(make(10000), make(80000));
      const small = Math.max(measured, 5);
      assert.ok(large / small < 24, `${name}: 8x the input took ${(large / small).toFixed(1)}x as long`);
    }
  },
);

test("no catalog example, docs page, docs example or pattern trips the status-glyph rule", () => {
  for (const file of ["site/site.css", "site/shell.css", "site/index.html"])
    assert.ok(!rules(read(file)).includes("status-glyph"), file);
  for (const dir of ["catalog/examples", "site/examples", "patterns"])
    for (const file of readdirSync(new URL(`../../${dir}`, import.meta.url)).filter((f) =>
      f.endsWith(".html"),
    ))
      assert.ok(!rules(read(`${dir}/${file}`)).includes("status-glyph"), `${dir}/${file}`);
});
