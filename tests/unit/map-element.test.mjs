import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const manifest = JSON.parse(
  readFileSync(new URL("../../dist/custom-elements.json", import.meta.url), "utf8"),
);

test("the Custom Elements Manifest lists <u-map-list> in the script that defines it", () => {
  const module = manifest.modules.find((entry) => entry.path === "dist/map-list.js");
  assert.ok(module, "dist/map-list.js is a module of the manifest");
  const element = module.declarations.find((declaration) => declaration.tagName === "u-map-list");
  assert.ok(element?.customElement);
  assert.deepEqual(
    element.attributes.map((attribute) => attribute.name),
    ["data-u-renderer", "data-u-base", "data-u-margin", "data-u-draw"],
  );
  assert.ok(element.events.some((event) => event.name === "uniform:map-state"));
  assert.ok(
    module.exports.some((entry) => entry.kind === "custom-element-definition" && entry.name === "u-map-list"),
  );
});

test("the element definition is guarded and its script is the one that defines it", () => {
  const source = readFileSync(new URL("../../dist/map-list.js", import.meta.url), "utf8");
  assert.match(source, /customElements\.define\(\s*"u-map-list"/);
  // The renderer files load on demand, never as a script element: a strict CSP and Trusted Types see only import().
  assert.doesNotMatch(source, /createElement\(\s*["']script/);
});
