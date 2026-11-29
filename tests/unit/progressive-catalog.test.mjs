import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createDesignApi } from "../../agent/api.mjs";
const read = (path) => readFileSync(new URL(`../../dist/${path}`, import.meta.url), "utf8");
const catalog = JSON.parse(read("catalog.json"));
test("progressive catalog discovers every entry within its index budget and separates markup", () => {
  const index = read("catalog/index.json");
  assert.ok(Math.ceil(index.length / 4) <= 4000);
  const entries = [...catalog.components, ...catalog.patterns];
  assert.deepEqual(
    JSON.parse(index).map((x) => x.id),
    entries.map((x) => x.id),
  );
  for (const entry of entries) {
    const text = read(`catalog/${entry.id}.json`);
    const contract = JSON.parse(text);
    assert.equal(contract.id, entry.id);
    assert.ok(!/"markup"\s*:/.test(text), entry.id);
    if (catalog.components.some((item) => item.id === entry.id))
      assert.ok(Math.ceil(text.length / 4) <= 3000, `${entry.id} exceeds contract budget`);
    assert.ok(read(`catalog/${entry.id}.markup.html`).includes(entry.markup));
  }
});
test("agent tools omit all nested markup by default and paginate without losing entries", () => {
  const api = createDesignApi(catalog);
  assert.ok(!JSON.stringify(api.get_pattern({ id: "map-list" })).includes('"markup":'));
  assert.ok(api.get_pattern({ id: "map-list", detail: "full" }).markup);
  assert.ok(api.get_recipe({ id: "map-list" }).pattern.markup);
  const ids = [];
  let offset = 0;
  do {
    const page = api.list_design({ offset, limit: 7 });
    const entries = [...page.components, ...page.patterns];
    assert.ok(entries.length <= 7);
    ids.push(...entries.map((x) => x.id));
    offset = page.nextOffset;
  } while (offset !== null);
  assert.equal(new Set(ids).size, catalog.components.length + catalog.patterns.length);
  assert.throws(() => api.list_design({ limit: 51 }), /limit/);
});
