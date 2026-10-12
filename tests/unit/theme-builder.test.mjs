import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createTheme } from "../../dist/theme.js";
import { EN } from "../../site/theme/messages.js";
import { parseHex, validate, classify, solvedColors, toInput, DEFAULTS } from "../../site/theme/model.js";

test("hex input is forgiving and strict", () => {
  assert.equal(parseHex("#1B6A8A"), "#1b6a8a");
  assert.equal(parseHex("abc"), "#aabbcc");
  assert.equal(parseHex("#12"), null);
  assert.equal(parseHex("zzzzzz"), null);
});

test("validation returns catalog keys, and every key exists in the catalog", () => {
  const errors = validate({ name: "Bad", colors: { primary: "", secondary: "x" }, material: "frosted" });
  assert.deepEqual(
    errors.map((e) => e.key),
    ["theme.error.name", "theme.error.required", "theme.error.color"],
  );
  for (const e of errors) assert.ok(EN[e.key], e.key);
  assert.deepEqual(validate({ name: DEFAULTS.name, colors: DEFAULTS.colors, material: "glass" }), []);
});

test("each developer-facing error from createTheme maps to a catalog message", () => {
  const cases = [
    [{ name: "uniform", colors: { primary: "#112233" } }, "theme.error.shipped"],
    [{ name: "Bad Name", colors: { primary: "#112233" } }, "theme.error.name"],
    [{ name: "x", colors: {} }, "theme.error.required"],
    [{ name: "x", colors: { primary: "red" } }, "theme.error.color"],
    [{ name: "x", colors: { primary: "#112233", danger: "#ff0000" } }, "theme.error.input"],
  ];
  for (const [input, key] of cases) {
    let message = "";
    try {
      createTheme(input);
    } catch (error) {
      message = error.message;
    }
    assert.equal(classify(message).key, key, message);
    assert.ok(EN[key]);
  }
  assert.equal(classify("something else").key, "theme.error.unknown");
  assert.equal(classify("fromShareState: unknown share state version").key, "theme.error.share");
});

test("the preview image reads its colors from the generated stylesheet", () => {
  const { css } = createTheme(toInput({ ...DEFAULTS, colors: { ...DEFAULTS.colors } }));
  const colors = solvedColors(css);
  for (const mode of ["light", "dark"])
    for (const role of ["surface", "on-surface", "primary", "on-primary", "link", "brand", "border"])
      assert.match(colors[mode][role], /^#[0-9a-f]{6}$/, `${mode} ${role}`);
});

test("the built page ships its worker, strict policy and no inline style", () => {
  const html = readFileSync(new URL("../../_site/theme/index.html", import.meta.url), "utf8");
  assert.match(html, /worker-src 'self'/);
  assert.ok(!/\sstyle="/.test(html));
  assert.ok(!/unsafe-inline|unsafe-eval|data:/.test(html.match(/Content-Security-Policy[\s\S]*?\/>/)[0]));
  assert.match(html, /rel="modulepreload" href="worker\.js\?v=\w+"/);
});
