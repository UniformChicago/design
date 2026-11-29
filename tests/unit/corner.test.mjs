import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parse, walk, declarations } from "../../build/css.mjs";
import { loadCatalog, cssSources, catalogProblems } from "../../build/catalog.mjs";

const root = new URL("../..", import.meta.url).pathname;
const read = (path) => readFileSync(`${root}/${path}`, "utf8");
const rows = [];
walk(parse(read("components/src/corner.css")), (rule, context) => {
  if (rule.type !== "rule") return;
  for (const [property, value] of declarations(rule.body))
    rows.push({ selector: rule.selector, property, value, context });
});
const guarded = (row) =>
  row.context.some((at) => at.name === "supports" && at.prelude === "(corner-shape: squircle)");
const values = (selector, property, native) =>
  rows
    .filter((row) => row.selector === selector && row.property === property && guarded(row) === native)
    .map((row) => row.value);

test("corner policy keeps a functional unscaled rounded fallback", () => {
  assert.deepEqual(values(":where(:root, .u-root)", "--u-corner-shape", false), ["round"]);
  assert.deepEqual(values(":where(:root, .u-root)", "--u-corner-scale", false), [
    "var(--u-corner-scale-rounded)",
  ]);
  assert.deepEqual(values(".u-corner", "border-radius", false), [
    "var(--u-corner-radius, calc(var(--u-radius-md) * var(--u-corner-scale)))",
  ]);
  assert.ok(rows.filter((row) => row.property === "corner-shape").every(guarded));
});

test("smooth scale and shape switch together only inside native support", () => {
  assert.deepEqual(values(":where(:root, .u-root)", "--u-corner-shape", true), ["squircle"]);
  assert.deepEqual(values(":where(:root, .u-root)", "--u-corner-scale", true), [
    "var(--u-corner-scale-smooth)",
  ]);
  assert.deepEqual(values(".u-corner", "corner-shape", true), ["var(--u-corner-shape)"]);
  // A resolved nested radius must never be multiplied a second time in the enhancement.
  assert.deepEqual(values(".u-corner", "border-radius", true), []);
});

test("round and square modifiers preserve explicit geometry without changing anatomy", () => {
  assert.deepEqual(values(".u-corner--round", "--u-corner-shape", false), ["round"]);
  assert.deepEqual(values(".u-corner--round", "--u-corner-scale", false), ["var(--u-corner-scale-rounded)"]);
  assert.deepEqual(values(".u-corner--square", "--u-corner-radius", false), ["0"]);
  assert.ok(
    rows.every((row) =>
      ["border-radius", "corner-shape", "--u-corner-radius", "--u-corner-shape", "--u-corner-scale"].includes(
        row.property,
      ),
    ),
    "the utility must not introduce padding, clipping, borders, dimensions or paint",
  );
});

test("corner foundation owns its source once and its example uses exported geometry", () => {
  const source = loadCatalog(root);
  assert.deepEqual(catalogProblems(source), []);
  assert.deepEqual(
    cssSources(root, source).find((owner) => owner.file === "corner.css"),
    {
      id: "corner",
      module: "core",
      layer: "utilities",
      file: "corner.css",
    },
  );
  const fragment = source.foundations.find((entry) => entry.id === "corner");
  assert.deepEqual(fragment.blocks, ["u-corner"]);
  assert.deepEqual(fragment.dependencies, []);
  const example = read(fragment.source);
  assert.match(example, /class="s-corner-sample u-corner"/);
  assert.doesNotMatch(example, /u-corner--round|u-corner--square|Pill/);
  assert.equal((example.match(/s-corner-sample/g) || []).length, 1);
  assert.doesNotMatch(example, /\bstyle=|<script|<style|s-corner-(?:frame|media|sample--)/);
});

test("optical corner scales have one system-token owner", () => {
  const base = JSON.parse(read("tokens/base.tokens.json"));
  assert.equal(base.corner["scale-rounded"].$value, 1);
  assert.equal(base.corner["scale-smooth"].$value, 2);
});

test("retained circular shapes never inherit the smooth rectangular shape", async () => {
  const { readdirSync } = await import("node:fs");
  for (const file of readdirSync(`${root}/components/src`).filter((name) => name.endsWith(".css"))) {
    const circles = new Set();
    const shapes = new Map();
    const { splitSelectors } = await import("../../build/css.mjs");
    walk(parse(read(`components/src/${file}`)), (rule) => {
      if (rule.type !== "rule") return;
      for (const [property, value] of declarations(rule.body)) {
        for (const selector of splitSelectors(rule.selector)) {
          if (property === "border-radius" && /^(var\(--u-radius-full\)|50%)$/.test(value))
            circles.add(selector);
          if (property === "corner-shape") shapes.set(selector, value);
        }
      }
    });
    for (const selector of circles) {
      assert.ok(
        !shapes.has(selector) || shapes.get(selector) === "round",
        `${file}: ${selector} must retain circular geometry`,
      );
    }
  }
});

test("the overview presents one corner primitive rather than a legacy radius menu", () => {
  const overview = read("site/components.html");
  assert.match(overview, /<!--example:corner-->/);
  assert.doesNotMatch(overview, /<!--radius-->|s-radii|radius-pill|radius-default/);
});
