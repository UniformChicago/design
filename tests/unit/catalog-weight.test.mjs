// The catalog's measured weight: each entry's js is the gzip size of its own script as shipped (its standalone
// dist/<id>.js and its behavior parts), and css that of its own stylesheet sources. Checked against the files.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { stripLineComments } from "../../build/strip-comments.mjs";

const ROOT = new URL("../../", import.meta.url);
const catalog = JSON.parse(readFileSync(new URL("dist/catalog.json", ROOT), "utf8"));
const entry = (id) => [...catalog.components, ...catalog.patterns].find((item) => item.id === id);
const gzip = (text) => gzipSync(text.trim()).length;
const part = (name) => {
  const path = `interactions/parts/${name}.js`;
  return gzip(stripLineComments(readFileSync(new URL(path, ROOT), "utf8"), path));
};

test("an entry with its own script weighs that script as shipped", () => {
  for (const id of ["charts", "context-menu", "calculator", "matrix"])
    assert.equal(entry(id).weight.js, gzip(readFileSync(new URL(`dist/${id}.js`, ROOT), "utf8")), id);
  // The map and list also name the sheet part, which draws its phone details sheet.
  assert.equal(
    entry("map-list").weight.js,
    gzip(readFileSync(new URL("dist/map-list.js", ROOT), "utf8")) + part("sheet"),
  );
});

test("an entry with behavior parts weighs those parts; one without script weighs 0", () => {
  // The combobox and the hotspots place their popup with the popover part, so its weight counts too.
  for (const id of ["combobox", "hotspots"]) {
    assert.ok(entry(id).weight.js > part(id), id);
    assert.ok(entry(id).weight.js <= part(id) + part("popover"), id);
  }
  assert.equal(entry("field").weight.js, part("validation"));
  assert.equal(entry("button").weight.js, 0);
});

test("every component and pattern states a css and a js weight", () => {
  for (const item of [...catalog.components, ...catalog.patterns]) {
    assert.ok(Number.isInteger(item.weight?.css), `${item.id} css`);
    assert.ok(Number.isInteger(item.weight?.js), `${item.id} js`);
  }
  assert.ok(entry("segmented").weight.css > 0);
});
