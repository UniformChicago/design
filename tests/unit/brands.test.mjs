import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { contrast, composite, quantize } from "../../build/color.mjs";
import {
  loadSources,
  resolveTheme,
  validateBrand,
  contrastPairs,
  MODES,
  CONTRASTS,
} from "../../build/theme.mjs";
import { tokenTable, brandCss, brandExtras } from "../../build/tokens-out.mjs";

const root = new URL("../..", import.meta.url).pathname;
const awkward = join(root, "tests/fixtures/brands/butter.json");
const sources = loadSources(root, { extraBrands: [awkward] });
const model = resolveTheme(sources);
const { registry, system } = sources;
const over = (fg, bg) => ((fg.alpha ?? 1) < 1 ? quantize(composite(fg.rgb, fg.alpha, bg)) : fg.rgb);

test("brands are data: the shipped brands are files, and an extra file joins without touching the axis", () => {
  assert.deepEqual(sources.shipped, ["neutral", "uniform"]);
  assert.deepEqual(registry.axes.brand.values, sources.shipped);
  assert.deepEqual(model.brands, ["neutral", "uniform", "butter"]);
  assert.throws(
    () => loadSources(root, { extraBrands: [join(root, "tokens/brands/uniform.json")] }),
    /already exists/,
  );
});

test("a deliberately awkward brand (pale yellow keys) still meets every contrast pair", () => {
  let pairs = 0;
  for (const mode of MODES)
    for (const level of CONTRASTS) {
      const s = model.combos.butter[mode][level];
      for (const { path, on, kind } of contrastPairs(registry)) {
        const bg = s[on.slice(6)].rgb;
        const ratio = contrast(over(s[path.slice(6)], bg), bg);
        pairs++;
        assert.ok(
          ratio >= system.contrast[level][kind],
          `butter/${mode}/${level} ${path} on ${on}: ${ratio.toFixed(2)}`,
        );
      }
      // The glass tint is solved for this brand too.
      assert.ok(s.__glass.frosted > 0 && s.__glass.frosted <= 1);
    }
  assert.ok(pairs > 100, `${pairs} pairs`);
  // The solver moved the pale key a long way: light-mode text is far darker than the key.
  assert.ok(model.report.solver.some((r) => r.brand === "butter" && r.role === "color.brand" && r.adjusted));
});

test("a background always leaves room for the text drawn on it", () => {
  // Without the reachability rule a pale primary stops at 4.5:1 and no text can reach 7:1 on it.
  const s = model.combos.butter.light.more;
  const best = Math.max(contrast([0, 0, 0], s.primary.rgb), contrast([1, 1, 1], s.primary.rgb));
  assert.ok(best >= system.contrast.more.text, `best text on primary is ${best.toFixed(2)}`);
});

test("brand boundaries emit complete radius values and optional display faces", () => {
  const table = tokenTable(sources, model);
  const css = brandCss(table, "butter");
  assert.match(css, /--u-radius-sm: 0px;/);
  assert.match(css, /--u-radius-lg: 16px;/);
  assert.match(css, /--u-font-display: "Butter Display", var\(--u-font-sans\);/);
  assert.match(css, /^\[data-u-brand="butter"\]/);
  for (const brand of ["neutral", "uniform"]) {
    const css = brandCss(table, brand);
    for (const step of ["sm", "md", "lg"])
      assert.ok(css.includes(`--u-radius-${step}: ${sources.base.radius[step].$value.value}px;`));
    assert.doesNotMatch(css, /--u-font-display/);
  }
  const shipped = readFileSync(join(root, "dist/uniform.css"), "utf8");
  assert.doesNotMatch(shipped, /--u-font-display/);
});

test("partial brand radii resolve independently, including zero and irregular scales", () => {
  const brand = structuredClone(sources.brands.butter);
  for (const radius of [{ md: 0 }, { sm: 12, md: 0, lg: 2 }, { md: 24 }]) {
    brand.radius = radius;
    assert.doesNotThrow(() => validateBrand(brand, registry));
    const extras = brandExtras({ ...sources, brands: { probe: brand } }, "probe");
    for (const step of ["sm", "md", "lg"])
      assert.ok(
        extras.includes(`--u-radius-${step}: ${radius[step] ?? sources.base.radius[step].$value.value}px;`),
      );
    assert.equal(extras.filter((x) => x.startsWith("--u-radius-")).length, 3);
  }
});

test("brand files are validated: names, fields, radius and display values", () => {
  const brand = structuredClone(sources.brands.butter);
  const bad = (change, pattern) => {
    const copy = structuredClone(brand);
    change(copy);
    assert.throws(() => validateBrand(copy, registry), pattern);
  };
  assert.doesNotThrow(() => validateBrand(brand, registry));
  bad((b) => (b.name = 'x"] { }'), /lowercase letters/);
  bad((b) => (b.colour = {}), /unknown field/);
  bad((b) => (b.radius = { xl: 4 }), /not one of/);
  bad((b) => (b.radius = { sm: -1 }), /0 to 32/);
  bad((b) => (b.radius = { sm: "4px" }), /0 to 32/);
  bad((b) => (b.display = ["Face; } body { color: red"]), /font family names/);
  bad((b) => (b.display = []), /font family names/);
});

test("scripts/brand.mjs writes a stylesheet for a brand file and refuses a meaning role", () => {
  const dir = mkdtempSync(join(tmpdir(), "brand-"));
  const out = join(dir, "butter.css");
  execFileSync("node", [join(root, "scripts/brand.mjs"), awkward, "--out", out], { stdio: "pipe" });
  const css = readFileSync(out, "utf8");
  assert.match(css, /Brand "butter"/);
  assert.match(css, /@layer u\.tokens \{/);
  assert.match(css, /\[data-u-brand="butter"\]/);
  assert.match(css, /--u-light-color-brand:/);
  const refused = structuredClone(sources.brands.butter);
  refused.roles.danger = { light: "{key.butter}", dark: "{key.butter}" };
  const file = join(dir, "butter.json");
  writeFileSync(file, JSON.stringify(refused));
  assert.throws(() => execFileSync("node", [join(root, "scripts/brand.mjs"), file], { stdio: "pipe" }), /./);
});
