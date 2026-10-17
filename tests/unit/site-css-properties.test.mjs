import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// The docs site stylesheet may only read --u-* properties the kit defines (tokens, component hooks) or
// that it declares itself; an undefined one silently falls back to nothing.
const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");
const strip = (css) => css.replace(/\/\*[\s\S]*?\*\//g, "");

test("site/site.css references only defined --u-* custom properties", () => {
  const defined = new Set();
  for (const file of [
    "dist/vars.css",
    "dist/design.css",
    "dist/widgets.css",
    "dist/map.css",
    "site/site.css",
  ])
    for (const m of strip(read(file)).matchAll(/(--u-[\w-]+)\s*:/g)) defined.add(m[1]);
  const missing = new Set();
  for (const m of strip(read("site/site.css")).matchAll(/var\(\s*(--u-[\w-]+)/g))
    if (!defined.has(m[1])) missing.add(m[1]);
  assert.deepEqual([...missing], []);
});
