import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { buildModels, entryProblems } from "../../build/docs-pages.mjs";

const catalog = JSON.parse(readFileSync(new URL("../../dist/catalog.json", import.meta.url), "utf8"));
const entries = [...catalog.foundations, ...catalog.components, ...catalog.patterns];
const site = (path) => readFileSync(new URL(`../../_site/${path}`, import.meta.url), "utf8");
const ctx = {
  sections: { tags: { useWhen: "a", useInstead: "b", group: "components" } },
  keywords: { tags: "status" },
  subOf: () => "Display",
};

test("every catalog entry has a generated page, and the index lists them all", () => {
  const index = site("docs/index.html");
  for (const entry of entries) {
    assert.ok(existsSync(new URL(`../../_site/docs/${entry.id}/index.html`, import.meta.url)), entry.id);
    assert.ok(index.includes(`href="../docs/${entry.id}/"`), `index lists ${entry.id}`);
  }
});

test("a page carries the template's fields, weight, maturity, Added in, tests and a CDN snippet", () => {
  const html = site("docs/tabs/index.html");
  const tabs = catalog.components.find((c) => c.id === "tabs");
  for (const text of ["Use when", "<summary>HTML</summary>", "Added in", tabs.introduced, tabs.maturity])
    assert.ok(html.includes(text), text);
  assert.ok(html.includes(`${tabs.weight.css.toLocaleString("en-US")} B CSS`));
  assert.ok(html.includes("tests/components/tabs.spec.mjs"));
  assert.ok(html.includes("cdn.jsdelivr.net/npm/@uniformchicago/design@"));
  assert.ok(/<h2[^>]*>Related<\/h2>/.test(html));
});

test("the build fails when an entry lacks a required field", () => {
  const tabs = catalog.components.find((c) => c.id === "tabs");
  assert.deepEqual(entryProblems(tabs, "component", { keywords: "z" }), []);
  for (const field of ["purpose", "verification", "weight", "markup", "states", "introduced"]) {
    const broken = { ...tabs, [field]: field === "verification" || field === "states" ? [] : undefined };
    const problems = entryProblems(broken, "component", { keywords: "z" });
    assert.ok(
      problems.some((p) => p.includes(field)),
      field,
    );
  }
  // Guidance is required too.
  assert.ok(entryProblems({ ...tabs, useWhen: "" }, "component", {}).some((p) => p.includes("useWhen")));
  assert.ok(
    entryProblems({ ...tabs, useInstead: undefined }, "component", {}).some((p) => p.includes("useInstead")),
  );
  const status = catalog.components.find((c) => c.id === "status");
  const broken = { ...catalog, foundations: [], patterns: [], components: [{ ...status, limitations: [] }] };
  assert.throws(() => buildModels(broken, ctx), /docs page "status".*missing limitations/);
  assert.equal(
    buildModels({ ...catalog, foundations: [], patterns: [], components: [status] }, ctx).length,
    1,
  );
});

test("the pages are in the Open Graph and cache-busting lists", () => {
  for (const path of [
    "docs/index.html",
    "docs/status/index.html",
    "docs/map-list/index.html",
    "icons/index.html",
  ]) {
    const html = site(path);
    assert.ok(html.includes('property="og:title"'), `${path}: og tags`);
    assert.ok(
      html.includes(
        `rel="canonical" href="https://design.uniformrealestate.com/${path.replace(/index\.html$/, "")}"`,
      ),
      path,
    );
    assert.ok(/href="[^"]*design\.css\?v=\w+"/.test(html), `${path}: cache-busted css`);
  }
});

test("search index: reuses the sidebar keywords, so 'listing status' reaches the Tag and status page", () => {
  const { records } = JSON.parse(site("docs/search.json"));
  const tags = records.find((r) => r.u === "docs/status/");
  assert.ok(tags.k.includes("listing status"));
  assert.ok(
    records.some((r) => r.u === "components/#install"),
    "guides without a page stay findable",
  );
});

test("no generated page prints a stringified object or an undefined value", async () => {
  const { readdirSync, statSync } = await import("node:fs");
  const root = new URL("../../_site/", import.meta.url);
  const bad = [];
  const walk = (dir) => {
    for (const name of readdirSync(new URL(dir, root))) {
      const rel = `${dir}${name}`;
      if (statSync(new URL(rel, root)).isDirectory()) walk(`${rel}/`);
      else if (name.endsWith(".html")) {
        // Visible text only: scripts, styles and code samples may legitimately mention these words.
        const text = readFileSync(new URL(rel, root), "utf8")
          .replace(/<(script|style|pre|code|textarea)\b[\s\S]*?<\/\1>/gi, "")
          .replace(/<[^>]+>/g, " ");
        if (/\[object Object\]|\bundefined\b|\bNaN\b/.test(text)) bad.push(rel);
      }
    }
  };
  for (const dir of ["docs/", "agent/", "icons/", "theme/", "playground/"])
    if (existsSync(new URL(dir, root))) walk(dir);
  assert.deepEqual(bad, []);
});
