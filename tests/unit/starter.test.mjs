// Tests for Astro starter template packaging and validation (clean, unopinionated framework starter).
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { STARTER_BASICS, starterFiles, validateStarter } from "../../build/starters.mjs";
import { run, temp } from "./cli-helpers.mjs";

const ROOT = new URL("../..", import.meta.url).pathname;

test("validateStarter passes cleanly on the starter template directory", () => {
  const result = validateStarter(ROOT);
  assert.equal(result.pass, true, `Starter validation errors:\n${result.errors.join("\n")}`);
  assert.deepEqual(result.errors, []);
});

test("STARTER_BASICS names the foundational template parts", () => {
  assert.deepEqual(STARTER_BASICS, ["layout", "home"]);
});

test("starterFiles returns all template files and package assets", () => {
  const files = starterFiles(ROOT);
  assert.ok(files.length >= 5, `expected >= 5 files, got ${files.length}`);
  const rels = files.map((f) => f.rel);
  assert.ok(rels.includes("package.json"));
  assert.ok(rels.includes("astro.config.mjs"));
  assert.ok(rels.includes("src/layouts/Layout.astro"));
  assert.ok(rels.includes("src/pages/index.astro"));
  assert.ok(rels.includes("README.md"));
});

test("starter Layout.astro uses site-shell landmarks without u-app grid nesting", () => {
  const layout = readFileSync(join(ROOT, "starter/src/layouts/Layout.astro"), "utf8");
  assert.match(layout, /u-shell-header/, "uses sticky site shell header");
  assert.match(layout, /u-shell-layout/, "uses page-width layout wrapper");
  assert.match(layout, /u-shell-main/, "uses main content container");
  assert.doesNotMatch(layout, /\bu-app\b/, "never wraps public site in 2-column u-app grid");
});

test("starter index.astro provides clean framework starter and clear next steps", () => {
  const page = readFileSync(join(ROOT, "starter/src/pages/index.astro"), "utf8");
  assert.match(page, /s-starter-card|u-button/, "demonstrates starter navigation");
  assert.match(page, /Project contents/, "identifies the running starter's contents");
  assert.doesNotMatch(
    page,
    /Download starter|Inside the download/,
    "never sends users to download the starter they are already using",
  );
  assert.match(page, /documentation|docs/i, "links to documentation");
});

test("design init --astro --theme applies the brand to Layout.astro and writes the brand stylesheet", async () => {
  const cwd = temp();
  const themeState = "1.harbor.1b6a8a..c8402a..f";
  try {
    const result = await run(["init", "site", "--astro", "--theme", themeState], cwd);
    assert.equal(result.code, 0, result.err);
    assert.ok(existsSync(join(cwd, "site/package.json")));
    assert.ok(existsSync(join(cwd, "site/public/harbor.css")));
    const layout = readFileSync(join(cwd, "site/src/layouts/Layout.astro"), "utf8");
    assert.match(layout, /brand = "harbor"/);
    assert.match(layout, /brandCss = "\/harbor\.css"/);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});
