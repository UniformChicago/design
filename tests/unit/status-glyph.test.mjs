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
// CSS writes a non-ASCII glyph as an escape such as "\2713".
const cssGlyph = (glyph) =>
  glyph.charCodeAt(0) > 127 ? `\\\\0*${glyph.charCodeAt(0).toString(16)}` : glyph.replace(/[!]/g, "\\$&");
const SHAPE = {
  circle: /border-radius: var\(--u-radius-full\)/,
  triangle: /clip-path: polygon\(50% 0, 100% 100%, 0 100%\)/,
  octagon: /clip-path: polygon\(30% 0, 70% 0, 100% 30%/,
  square: /border-radius: var\(--u-radius-xs\)/,
};
const ruleBody = (css, selector) =>
  new RegExp(`${selector.replace(/[.()]/g, "\\$&")} \\{([^}]*)\\}`).exec(css)?.[1];

test("each status tag draws the registry's glyph and shape for its role", () => {
  const css = read("components/src/tag.css");
  for (const [role, variant] of Object.entries({ success: "ok", warning: "warn", danger: "danger" })) {
    const body = ruleBody(css, `.u-tag.u-tag--${variant}::before`);
    assert.ok(body, variant);
    assert.match(body, new RegExp(`content: "${cssGlyph(marker(role).glyph)}"`, "i"), variant);
    assert.match(body, SHAPE[marker(role).shape], variant);
  }
  // Info is the default marker of every status tag.
  assert.equal(marker("info").glyph, "i");
  const base = ruleBody(css, ".u-tag:is(.u-tag--ok, .u-tag--warn, .u-tag--danger, .u-tag--info)::before");
  assert.match(base, /content: "i";/);
  assert.match(base, SHAPE[marker("info").shape]);
});

test("each callout variant draws the registry's glyph for its role", () => {
  const css = read("components/src/callout.css");
  for (const role of ["success", "warning", "danger"])
    assert.match(
      ruleBody(css, `.u-callout--${role}::before`),
      new RegExp(`content: "${cssGlyph(marker(role).glyph)}"`, "i"),
      role,
    );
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

test("the status-glyph check stays linear on long inputs", () => {
  // Growth, not wall time: quadrupling the input should cost about four times as much (a quadratic pass
  // costs about sixteen). The ratio holds on a loaded machine where a fixed time budget does not.
  const time = (source) => {
    const runs = [];
    for (let i = 0; i < 3; i++) {
      const started = performance.now();
      lintDesign(source, catalog);
      runs.push(performance.now() - started);
    }
    return runs.sort((a, b) => a - b)[1];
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
    const small = Math.max(time(make(20000)), 5);
    const large = time(make(80000));
    assert.ok(large / small < 9, `${name}: 4x the input took ${(large / small).toFixed(1)}x as long`);
  }
});

test("no catalog example, docs page, docs example or pattern trips the status-glyph rule", () => {
  for (const file of ["site/site.css", "site/shell.css", "site/index.html"])
    assert.ok(!rules(read(file)).includes("status-glyph"), file);
  for (const dir of ["catalog/examples", "site/examples", "patterns"])
    for (const file of readdirSync(new URL(`../../${dir}`, import.meta.url)).filter((f) =>
      f.endsWith(".html"),
    ))
      assert.ok(!rules(read(`${dir}/${file}`)).includes("status-glyph"), `${dir}/${file}`);
});
