import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { lintDesign } from "../../agent/lint.mjs";

const root = new URL("../..", import.meta.url).pathname;
const catalog = JSON.parse(readFileSync(`${root}/dist/catalog.json`, "utf8"));
const rules = (source) => lintDesign(source, catalog).map((finding) => finding.rule);

test("glass names are reserved in the published catalog", () => {
  assert.deepEqual(catalog.reserved.classes, ["u-glass"]);
  assert.deepEqual(catalog.reserved.attributes["data-u-material"], ["frosted", "glass", "solid"]);
  assert.deepEqual(catalog.reserved.customProperties, [
    "--u-glass-blur",
    "--u-glass-saturation",
    "--u-glass-radius",
    "--u-glass-shape",
  ]);
});

test("glass is never nested and never placed on lists, tables, forms or map pins", () => {
  assert.ok(rules('<nav class="u-glass"><div class="u-glass"></div></nav>').includes("glass-nested"));
  for (const markup of [
    '<ul class="u-glass"></ul>',
    '<table class="u-glass"></table>',
    '<form class="u-glass"></form>',
    '<button type="button" class="u-map-marker u-glass">$1</button>',
  ])
    assert.ok(rules(markup).includes("glass-placement"), markup);
  assert.ok(
    !rules('<nav class="u-glass"><a href="/">Home</a></nav><div class="u-glass"></div>').includes(
      "glass-nested",
    ),
  );
});

test("materials take only the reserved values and the tint stays read-only", () => {
  assert.ok(rules('<section data-u-material="liquid"></section>').includes("unknown-value"));
  assert.ok(!rules('<section data-u-material="frosted"></section>').includes("unknown-value"));
  assert.ok(rules(".hero { --u-glass-tint-alpha: 0.4; }").includes("read-only-token"));
  assert.ok(!rules(".hero { --u-glass-blur: 12px; }").includes("read-only-token"));
});
