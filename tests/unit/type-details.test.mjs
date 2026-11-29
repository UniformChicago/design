import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join } from "node:path";
import { tabularProblems, REQUIRED_TABULAR, EYEBROWS } from "../../scripts/lint-type.mjs";

const ROOT = new URL("../..", import.meta.url).pathname;
const read = (path) => readFileSync(join(ROOT, path), "utf8");
const walk = (dir) =>
  readdirSync(join(ROOT, dir)).flatMap((name) => {
    const path = `${dir}/${name}`;
    return statSync(join(ROOT, path)).isDirectory() ? walk(path) : [path];
  });

test("the lint asks for tabular figures where numbers appear, and finds them in the kit", () => {
  assert.ok(REQUIRED_TABULAR.includes(".u-calculator__percent"));
  const css = readdirSync(join(ROOT, "components/src")).map((f) => read(`components/src/${f}`));
  assert.deepEqual(tabularProblems(css), []);
  // Without the declarations the lint names each place.
  assert.equal(tabularProblems([".u-map-marker { color: red; }"]).length, REQUIRED_TABULAR.length);
  assert.deepEqual(
    tabularProblems(
      REQUIRED_TABULAR.map(
        (s) => `${s.includes(" ") ? `.u-x ${s}` : s} { font-variant-numeric: tabular-nums; }`,
      ),
    ),
    [],
  );
});

test("uppercase has one selector, and no sidebar or hero class carries it", () => {
  assert.deepEqual(EYEBROWS, [".u-eyebrow"]);
  const css = read("site/site.css");
  assert.doesNotMatch(css, /\.s-(group|spec-subtitle|hero-meta|typo-meta)\s*\{[^}]*uppercase/);
});

// Eyebrow source text is sentence case; the transform to capitals is CSS only.
test("no eyebrow in the patterns, examples, gallery or builders is written in capitals", () => {
  const files = [
    ...walk("patterns"),
    ...walk("site/examples"),
    ...walk("catalog/examples"),
    "site/index.html",
    "gallery/index.html",
    "gallery/presets.js",
    ...walk("build").filter((f) => f.endsWith(".mjs")),
  ];
  const shouted = [];
  for (const file of files)
    for (const m of read(file).matchAll(/class="[^"]*\bu-eyebrow\b[^"]*"[^>]*>([^<>{}$]+)</g)) {
      const text = m[1].trim();
      if (/[A-Z]{2}/.test(text) && text === text.toUpperCase()) shouted.push(`${file}: ${text}`);
    }
  assert.deepEqual(shouted, []);
});

test("the type docs say what the scale does: body is the 1rem anchor and the display steps are named exactly", () => {
  const docs = read("docs/tokens.md");
  assert.match(docs, /anchored at `body` = 1rem/);
  assert.match(docs, /6th, 10th, 14th and 18th/);
  assert.doesNotMatch(docs, /every fourth power above `section`/);
  assert.match(docs, /Why body is the anchor/);
  const system = JSON.parse(read("tokens/system.json")).type;
  assert.match(system.display.$description, /6th, 10th, 14th and 18th/);
  assert.equal(system.anchor.step, "body");
});

// Headings, statically, over the built docs site and the patterns: one h1 and no skipped level.
test("every docs page and pattern with headings has one h1 first and no skipped level", () => {
  assert.ok(existsSync(join(ROOT, "_site/index.html")), "run node build/site.mjs first");
  const pages = [...walk("_site").filter((f) => f.endsWith(".html")), ...walk("patterns")].filter(
    (f) => !f.includes("/previews/") && !f.includes("/dist/catalog/"),
  );
  const problems = [];
  for (const file of pages) {
    const html = read(file)
      .replace(/<(script|style|template)[\s\S]*?<\/\1>/g, "")
      .replace(/<!--[\s\S]*?-->/g, "");
    const levels = [...html.matchAll(/<h([1-6])\b/g)].map((m) => Number(m[1]));
    if (!levels.length) continue;
    if (levels.filter((l) => l === 1).length !== 1) problems.push(`${file}: needs exactly one h1`);
    else if (levels[0] !== 1) problems.push(`${file}: the h1 is not first`);
    let previous = 0;
    for (const level of levels) {
      if (level > previous + 1) problems.push(`${file}: h${previous} then h${level}`);
      previous = level;
    }
  }
  assert.deepEqual(problems, []);
});

test("the docs home page leads with a page title, and examples never use a heading as a type specimen", () => {
  const home = read("_site/index.html");
  // The opening concept has one page heading; the recorded demo follows it.
  const main = home.slice(home.indexOf('<main id="main"'));
  const first = main.match(/<h[1-6]\b[^>]*>[\s\S]*?<\/h[1-6]>/)?.[0] ?? "";
  assert.match(first, /^<h1 class="u-sr h-page-title">Uniform Design:/);
  assert.doesNotMatch(read("site/examples/typography.html"), /<h[1-6]/);
});
