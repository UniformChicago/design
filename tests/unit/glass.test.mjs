import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";

const root = new URL("../..", import.meta.url).pathname;
const source = readFileSync(`${root}/components/src/glass.css`, "utf8");
const strip = (css) =>
  css
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/[ \t]+$/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
const catalog = JSON.parse(readFileSync(`${root}/dist/catalog.json`, "utf8"));

test("glass has its own budget line: the stylesheet stays under 650 gzip bytes", () => {
  const bytes = gzipSync(strip(source), { level: 9 }).length;
  console.log(`glass.css: ${bytes} gzip bytes on its own`);
  assert.ok(bytes <= 650, `${bytes} gzip bytes`);
});

test("translucency sits behind @supports and falls back to solid for every opt-out", () => {
  const css = strip(source);
  const head = css.slice(0, css.indexOf("@supports"));
  assert.match(head, /\.u-glass \{[^}]*background-color: var\(--u-color-surface\)/);
  assert.doesNotMatch(head, /backdrop-filter/);
  assert.match(
    css,
    /@supports \(\(-webkit-backdrop-filter: blur\(1px\)\) or \(backdrop-filter: blur\(1px\)\)\)/,
  );
  assert.match(css, /@media screen \{/, "print stays solid");
  assert.match(css, /@media \(forced-colors: active\), \(prefers-reduced-transparency: reduce\)/);
  assert.doesNotMatch(css, /::?(before|after)/, "no pseudo-elements");
  assert.doesNotMatch(css, /style=|data:|url\(/);
});

test("glass is registered by its own catalog entry with the reserved names", () => {
  const entry = catalog.foundations.find((item) => item.id === "glass");
  assert.deepEqual(entry.blocks, ["u-glass"]);
  assert.equal(catalog.reserved.owner, "glass");
  assert.ok(catalog.classes.includes("u-glass"));
  for (const name of ["--u-glass-blur", "--u-glass-saturation"])
    assert.ok(catalog.customProperties.includes(name), name);
});
