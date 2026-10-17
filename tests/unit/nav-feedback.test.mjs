import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { stripLineComments } from "../../build/strip-comments.mjs";

// The navigation and feedback entries in the shipped catalog: the script each needs and what it weighs.
const ROOT = new URL("../../", import.meta.url);
const catalog = JSON.parse(readFileSync(new URL("dist/catalog.json", ROOT), "utf8"));
const entry = (id) => catalog.components.find((item) => item.id === id);
const part = (name) => {
  const path = `interactions/parts/${name}.js`;
  return gzipSync(stripLineComments(readFileSync(new URL(path, ROOT), "utf8"), path).trim()).length;
};

test("the tooltip needs the popover part and weighs it, though the popover owns it", () => {
  assert.ok(entry("tooltip").dependencies.includes("behaviors/popover.js"));
  assert.equal(entry("tooltip").weight.js, part("popover"));
  assert.equal(entry("popover").weight.js, part("popover"));
});

test("each new behavior part ships as its own file and weighs as its entry says", () => {
  for (const [id, name] of [
    ["navbar", "navbar"],
    ["tabs", "tabs"],
    ["sheet", "sheet"],
    ["toast", "toast"],
    ["skeleton", "loading"],
  ]) {
    assert.ok(
      entry(id).dependencies.some((dep) => dep.startsWith(`behaviors/${name}.js`)),
      id,
    );
    assert.equal(entry(id).weight.js, part(name), id);
  }
});
