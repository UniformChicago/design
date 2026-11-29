// What a fresh agent needs from llms.txt, the catalog and the skill alone: a page skeleton that works, the
// layout and shell contracts, the verify commands, and the recipes (shown error, price range, dialog fallback).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { lintDesign } from "../../dist/lint.mjs";
import { run, temp, files } from "./cli-helpers.mjs";

const root = new URL("../..", import.meta.url).pathname;
const read = (path) => readFileSync(`${root}/${path}`, "utf8");
const catalog = JSON.parse(read("dist/catalog.json"));
const entry = (id) =>
  [...catalog.foundations, ...catalog.components, ...catalog.patterns].find((e) => e.id === id);

test("Start a page is available directly or through the skill's focused setup guide", () => {
  const { start } = catalog;
  assert.ok(start.html.includes('<body class="u-root">') && start.html.includes('<html lang="en">'));
  assert.ok(start.script.includes("UniformInteractions.mount(document)"));
  for (const text of [
    read("dist/llms.txt"),
    read("dist/llms-full.txt"),
    read("skills/uniform-design/references/setup.md"),
  ]) {
    assert.match(text, /## Start a page/);
    assert.match(text, /behaviors\/core\.js/);
    assert.match(text, /interactions\.js/);
    assert.match(text, /widgets\.css/);
    assert.match(text, /UniformInteractions\.mount\(document\)/);
  }
  assert.match(read("skills/uniform-design/SKILL.md"), /\]\(references\/setup\.md\)/);
  // Every stylesheet other than design.css is named with the entries that need it.
  assert.ok(start.stylesheets["widgets.css"].includes("slider"));
  assert.ok(start.stylesheets["map.css"].includes("map-list"));
});

test("the minimal page passes the kit's lint and doctor, with its mount call in main.js", async () => {
  const { start } = catalog;
  assert.deepEqual(lintDesign(start.html, catalog), []);
  // The page links the kit files an adopter copies to uniform/; they exist here so doctor finds nothing missing.
  const kit = Object.fromEntries(
    [...start.html.matchAll(/(?:src|href)="(uniform\/[^"]+)"/g)].map((m) => [m[1], ""]),
  );
  const cwd = files(temp(), { ...kit, "index.html": start.html, "main.js": start.script });
  const result = await run(["doctor", "index.html", "--json"], cwd);
  assert.equal(result.code, 0, result.out);
  assert.deepEqual(
    JSON.parse(result.out).findings.filter((f) => f.severity !== "note"),
    [],
  );
});

test("layout, shell, panel and toolbar entries carry requirements, use-when text and markup", () => {
  for (const id of ["layout", "site-shell"]) {
    const e = entry(id);
    assert.ok(e.useWhen && e.requirements.length && e.recipes.length, id);
    for (const block of e.blocks) {
      assert.ok(
        e.requirements.some((r) => r.includes(block)) ||
          e.useWhen.includes(block) ||
          e.recipes.some((r) => r.markup.includes(block)),
        `${id}: ${block} is described`,
      );
    }
  }
  for (const id of [
    "u-shell-header",
    "u-shell-main",
    "u-stack",
    "u-cluster",
    "u-grid",
    "u-sidebar",
    "u-switcher",
    "u-center",
  ]) {
    const home = id.startsWith("u-shell") ? entry("site-shell") : entry("layout");
    assert.ok(
      home.requirements.some((r) => r.includes(id)),
      `${id} has a requirement`,
    );
    assert.ok(
      home.recipes.some((r) => r.markup.includes(id)),
      `${id} has markup`,
    );
  }
  assert.ok(entry("panel").useWhen && entry("panel").recipes.length);
  assert.ok(entry("layout").recipes.some((r) => r.markup.includes("u-toolbar")));
  assert.match(read("dist/llms/foundations/layout.md"), /## Recipe: /);
});

test("every recipe is clean to the design lint", () => {
  for (const e of [...catalog.foundations, ...catalog.components, ...catalog.patterns])
    for (const recipe of e.recipes || [])
      assert.deepEqual(lintDesign(recipe.markup, catalog), [], `${e.id}: ${recipe.title}`);
});

test("field recipes show the error state and the price range; the dialog shows its no-script fallback", () => {
  const field = entry("field");
  const shown = field.recipes.find((r) => /error/i.test(r.title)).markup;
  assert.match(shown, /aria-invalid="true"[^>]*aria-describedby="[^"]*-error"/);
  const described = shown.match(/aria-invalid="true"[^>]*aria-describedby="([^"]+)"/)[1].split(/\s+/);
  const errorId = shown.match(/<span class="u-field__error" id="([^"]+)">/)[1];
  assert.ok(described.includes(errorId));
  for (const id of described) assert.ok(shown.includes(`id="${id}"`), `${id} is present in copied markup`);
  assert.match(shown, /class="u-field__header"/);
  assert.match(shown, /class="u-field__control"/);
  const range = field.recipes.find((r) => /range/i.test(r.title)).markup;
  assert.equal((range.match(/data-u-number="whole"/g) || []).length, 2);
  assert.match(range, /<fieldset[\s\S]*<legend>Price<\/legend>/);
  assert.match(entry("slider").requirements.join(" "), /price range/i);
  const dialog = entry("dialog");
  const recipe = dialog.recipes[0].markup;
  assert.match(recipe, /data-u-dialog-open="offer-dialog" hidden/);
  assert.match(recipe, /<noscript>/);
  assert.match(dialog.requirements.join(" "), /<noscript>/);
});

test("the AI-generated sample tag is limited to sample photos", () => {
  const card = entry("card").requirements.join(" ");
  assert.match(card, /applies only to sample or AI-generated photos/);
  assert.match(card, /real photographs[^.]*no tag/);
});

test("Verify your page names both commands, their exit codes and the MCP form", () => {
  for (const text of [read("dist/llms.txt"), read("skills/uniform-design/references/verification.md")]) {
    assert.match(text, /## Verify your page/);
    assert.match(text, /design lint <files or folders>/);
    assert.match(text, /design doctor <files or folders>/);
    assert.match(text, /Exit codes: 0 no findings, 1 findings, 2 usage error/);
    assert.match(text, /static/);
    assert.match(text, /does not certify accessibility/);
    assert.match(text, /MCP form of `design doctor <files>`/);
    assert.match(text, /several files/);
  }
});
