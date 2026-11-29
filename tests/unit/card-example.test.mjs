import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, mkdtempSync, cpSync, writeFileSync, mkdirSync, existsSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";
import { tmpdir } from "node:os";
import { cardCases, CARD_CASES, renderCardDemo } from "../../build/card-demo.mjs";
import { componentCases, renderComponentDemo } from "../../build/component-demo.mjs";

const root = new URL("../..", import.meta.url).pathname;
const markup = readFileSync(join(root, "catalog/examples/card.html"), "utf8");
const formsMarkup = readFileSync(join(root, "site/examples/forms.html"), "utf8");

test("card specimens remain usable markup when copied outside the docs at root and under a subpath", () => {
  const consumer = mkdtempSync(join(tmpdir(), "uniform-card-consumer-"));
  try {
    for (const route of ["", "broker/homes"]) {
      const page = join(consumer, route);
      mkdirSync(page, { recursive: true });
      cpSync(join(root, "dist"), join(page, "dist"), { recursive: true });
      // The documented adopter-owned asset is supplied explicitly, never assumed to ship in dist.
      cpSync(join(root, "site/media/townhouse/exterior-480.webp"), join(page, "listing-photo.webp"));
      const document = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Listing cards</title><link rel="stylesheet" href="dist/design.css"></head><body class="u-root"><main><h1>Listing cards</h1>${markup}</main></body></html>`;
      const filename = join(page, "index.html");
      writeFileSync(filename, document);
      for (const [, href] of document.matchAll(/(?:href|src)="([^"]+)"/g)) {
        const [file, fragment] = href.split("#");
        const target = file ? join(dirname(filename), file) : filename;
        assert.ok(existsSync(target), `${route || "/"}: ${href} exists outside the repo`);
        if (fragment) {
          const targetText = readFileSync(target, "utf8");
          assert.ok(targetText.includes(`id="${fragment}"`), `${href}: destination exists`);
        }
      }
      assert.doesNotMatch(document, /<script\b|\sstyle=|(?:src|href)="[^" ]*(?:site\/|gallery\/|media\/)/);
    }
  } finally {
    rmSync(consumer, { recursive: true, force: true });
  }
});

test("all card cases are authored and preserve state semantics", () => {
  const cases = cardCases(markup);
  assert.deepEqual(
    [...cases.keys()],
    CARD_CASES.map(([key]) => key),
  );
  assert.match(cases.get("selected"), /data-u-state="selected"/);
  assert.match(cases.get("selected"), /u-card__selected">· Selected/);
  assert.match(cases.get("unavailable"), /data-u-state="unavailable"[\s\S]*?u-card__status">Off market/);
  assert.match(cases.get("loading"), /aria-busy="true"[\s\S]*?Loading listing/);
  assert.match(cases.get("image-failed"), /Photo unavailable/);
  assert.match(cases.get("horizontal"), /u-card--horizontal/);
  assert.match(cases.get("saved"), /u-card__action[\s\S]*?aria-pressed="true"/);
  const withoutTemplates = markup.replace(/<template[\s\S]*?<\/template>/g, "");
  assert.equal((withoutTemplates.match(/<article\b/g) || []).length, 1);
  assert.doesNotMatch(markup, /\/design\//);
  assert.equal((markup.match(/u-card__sample">AI-generated sample/g) || []).length, 6);
  for (const [key, html] of cases) {
    if (key === "loading") continue;
    assert.match(html, /u-card__action/);
    assert.match(html, /aria-label="Save The Charcoal &amp; Brick Rowhouse"/);
  }
});

test("the stage exports one actual specimen and refuses missing cases", () => {
  const cases = cardCases(markup);
  const html = renderCardDemo(markup, (text) => text);
  const code = html
    .match(/<code id="card-demo-code">([\s\S]*?)<\/code>/)[1]
    .replaceAll("&quot;", '\"')
    .replaceAll("&lt;", "<")
    .replaceAll("&amp;", "&");
  assert.equal(code, cases.get("default"));
  assert.doesNotMatch(code, /<template|<select|dp-card-/);
  assert.equal((code.match(/<article\b/g) || []).length, 1);
  const missing = markup.replace(/<template data-card-case="saved">[\s\S]*?<\/template>/, "");
  assert.throws(() => cardCases(missing), /Missing card example: saved/);
  assert.throws(
    () => cardCases(markup + '<template data-card-case="saved">again</template>'),
    /Duplicate card example/,
  );
});

test("card and component demos keep controls, specimen, result and source in order", () => {
  const card = renderCardDemo(markup, (text) => text);
  const component = renderComponentDemo("button", "Button", "", (text) => text);
  for (const [id, html] of [
    ["card", card],
    ["button", component],
  ]) {
    const toolbar = html.indexOf("dp-card-toolbar");
    const stage = html.indexOf("-demo-preview");
    const caption = html.indexOf("-demo-caption");
    const source = html.indexOf("s-source__details");
    assert.ok(toolbar >= 0 && toolbar < stage, `${id}: choices precede the active specimen`);
    assert.ok(
      stage < caption && caption < source,
      `${id}: result follows the specimen and source follows the result`,
    );
    assert.match(html, /<fieldset class="u-segmented dp-card-control u-overflow" hidden>/);
    assert.match(html, /<summary>HTML<\/summary>/);
    assert.match(html, /data-copy-from="[^"]+-demo-code"|data-copy-from="card-demo-code"/);
  }
  assert.equal((card.match(/<div class="dp-card-stage"/g) || []).length, 1);
  assert.equal((component.match(/id="button-demo-preview"/g) || []).length, 1);
  assert.equal((component.match(/<summary>HTML<\/summary>/g) || []).length, 1);
});

test("B01 (button, field, select) specimens remain usable markup when copied outside the docs at root and under a subpath", () => {
  const consumer = mkdtempSync(join(tmpdir(), "uniform-b01-consumer-"));
  try {
    const b01 = [
      ["button", ""],
      ["field", formsMarkup],
      ["select", ""],
    ];
    for (const route of ["", "broker/homes"]) {
      const page = join(consumer, route);
      mkdirSync(page, { recursive: true });
      cpSync(join(root, "dist"), join(page, "dist"), { recursive: true });
      for (const [id, canonical] of b01) {
        const cases = componentCases(id, canonical);
        assert.ok(cases.has("default"), `${id} has a useful default`);
        for (const [key, { html }] of cases) {
          const document = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${id} ${key}</title><link rel="stylesheet" href="dist/design.css"><script src="dist/format.js"></script><script src="dist/interactions.js"></script></head><body class="u-root"><main><h1>${id}</h1>${html}</main></body></html>`;
          const filename = join(page, `${id}-${key}.html`);
          writeFileSync(filename, document);
          for (const [, href] of document.matchAll(/(?:href|src)="([^"]+)"/g)) {
            const [file, fragment] = href.split("#");
            const target = file ? join(dirname(filename), file) : filename;
            assert.ok(existsSync(target), `${id}/${key} at ${route || "/"}: ${href} exists outside the repo`);
            if (fragment && !file) {
              const targetText = readFileSync(target, "utf8");
              assert.ok(
                targetText.includes(`id="${fragment}"`),
                `${id}/${key}: fragment #${fragment} exists inside copied document`,
              );
            }
          }
          assert.doesNotMatch(
            html,
            /<template\b|dp-card-|\sstyle=|(?:src|href)="[^" ]*(?:\.\.\/|site\/|gallery\/|media\/)/,
          );
        }
      }
    }
    const toastCases = componentCases("toast");
    for (const { html } of toastCases.values()) {
      assert.match(html, /<script type="module" src="toast-example.js" data-toast-example><\/script>/);
      assert.doesNotMatch(html, /<script>([\s\S]*?)<\/script>/);
    }
  } finally {
    rmSync(consumer, { recursive: true, force: true });
  }
});

test("B01 defaults are focused while broader canonical controls remain available", () => {
  const button = componentCases("button").get("default").html;
  assert.equal((button.match(/<button\b/g) || []).length, 2);
  assert.doesNotMatch(button, /u-button--danger|aria-pressed/);
  assert.match(readFileSync(join(root, "site/examples/buttons.html"), "utf8"), /u-button--danger/);
  const field = componentCases("field", formsMarkup).get("default").html;
  assert.equal((field.match(/class="u-field"/g) || []).length, 3);
  for (const id of ["ex-deal", "ex-price", "ex-notes"]) assert.ok(field.includes(`id="${id}"`));
  for (const id of ["ex-rate", "ex-category", "ex-terms"]) {
    assert.ok(!field.includes(`id="${id}"`));
    assert.ok(formsMarkup.includes(`id="${id}"`), `${id}: the canonical form still covers it`);
  }
  for (const id of ["button", "field", "select"]) {
    for (const { html } of componentCases(id, formsMarkup).values()) {
      if (/<form\b/.test(html)) assert.match(html, /Your app handles submission/);
    }
  }
  const page = renderComponentDemo("field", "Field", formsMarkup, (text) => text);
  const stageClasses = page.match(/<div class="([^"]*)" id="field-demo-preview"/)[1].split(/\s+/);
  assert.ok(stageClasses.includes("dp-demo-stage"));
  assert.ok(!stageClasses.includes("s-preview"));
  assert.ok(!stageClasses.includes("dp-card-stage"));
});

test("all component cases use the actual docs source selection and resolve their declared media", async () => {
  const { DEMO_SPECS } = await import("../../build/component-demo.mjs");
  const { exampleMarkup } = await import("../../build/example-assets.mjs");
  const { rewriteRefs } = await import("../../build/docs-pages.mjs");
  const { basename, resolve } = await import("node:path");
  const catalog = JSON.parse(readFileSync(join(root, "dist/catalog.json"), "utf8"));
  const entries = [...catalog.foundations, ...catalog.components, ...catalog.patterns];
  for (const id of Object.keys(DEMO_SPECS)) {
    const entry = entries.find((entry) => entry.id === id);
    const source = [
      entry.example && `site/examples/${entry.example}.html`,
      entry.source && `site/examples/${basename(entry.source)}`,
      `site/examples/${id}.html`,
      entry.source,
    ].find((path) => path && existsSync(join(root, path)));
    const cases = componentCases(id, exampleMarkup(root, source));
    for (const { key, html } of cases.values()) {
      assert.ok(html.trim(), `${id}/${key}: nonempty specimen`);
      const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]);
      assert.equal(new Set(ids).size, ids.length, `${id}/${key}: unique specimen IDs`);
      for (const [, ref] of html.matchAll(/(?:src|poster|data-u-tour)="([^"]+)"/g)) {
        if (/^(#|\/|[a-z][a-z0-9+.-]*:)/i.test(ref)) continue;
        assert.ok(
          existsSync(resolve(root, ref)) || existsSync(resolve(root, "site", ref)),
          `${id}/${key}: declared fixture ${ref} exists`,
        );
      }
      const rewritten = rewriteRefs(html, "../../");
      for (const [, ref] of rewritten.matchAll(/data-u-tour="([^"]+)"/g)) {
        assert.ok(ref.startsWith("../../"), `${id}/${key}: deferred tour URL is rebased too`);
        assert.ok(existsSync(resolve(root, "_site/docs", id, ref)), `${id}/${key}: deferred tour exists`);
      }
    }
  }
});

test("recovery, file and review specimens do not promise unimplemented app operations", () => {
  for (const key of ["selected", "in-review", "done"]) {
    const { html } = componentCases("file").get(key);
    assert.doesNotMatch(html, /type="file"/, `${key}: a static document cannot prepopulate a file input`);
  }
  const file = componentCases("file").get("rejected").html;
  assert.match(file, /data-u-max-bytes="5242880"/);
  assert.match(file, /up to 5 MiB/);
  for (const key of ["no-matches", "failure"]) {
    assert.doesNotMatch(componentCases("empty").get(key).html, /<button\b/, "no inert recovery action");
  }
  const review = componentCases("review").get("default").html;
  assert.match(review, /A three-bedroom brick bungalow/);
  assert.doesNotMatch(review, /data-u-review="edit"|sends the email/);
  assert.match(review, /nothing is published/);
  const table = componentCases("table", readFileSync(join(root, "catalog/examples/table.html"), "utf8"));
  assert.equal([...table.get("default").html.matchAll(/<table\b/g)].length, 1);
  for (const key of ["status-rows", "error"]) {
    assert.equal([...table.get(key).html.matchAll(/<table\b/g)].length, 1);
    assert.doesNotMatch(table.get(key).html, /<button\b/);
  }
});

test("preselected tabs use the runtime selection contract without hiding fallback content", () => {
  const html = componentCases("tabs").get("explicit-list").html;
  assert.match(html, /id="tabs-taxes" data-u-selected/);
  assert.doesNotMatch(html, /<button| hidden/);
  assert.equal([...html.matchAll(/u-tabs__panel/g)].length, 3);
});
