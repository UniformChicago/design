// design doctor: patterns are recognised by their defining marker only, and markup that needs a script is
// reported when nothing loads it.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { scan } from "../../cli/doctor.mjs";
import { displayPath } from "../../cli/files.mjs";
import { NEEDS_SCRIPT } from "../../cli/triggers.mjs";
import { ROOT, catalog, entries, parseDependency } from "../../cli/kit.mjs";
import { files, run, temp } from "./cli-helpers.mjs";

const tag = {
  css: (f) => `<link rel="stylesheet" href="uniform/${f}">`,
  js: (f) => `<script src="uniform/${f}" defer></script>`,
};

// A page that carries `body` and loads the given kit files, plus main.js that mounts the behaviors.
function page(body, load = ["design.css"], { mount = true } = {}) {
  const head = load
    .map((f) => (f.endsWith(".css") ? tag.css(f) : f.endsWith(".svg") ? `<!-- uniform/${f} -->` : tag.js(f)))
    .join("\n");
  return files(temp("uniform-doctor-"), {
    "index.html": `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>t</title>${head}${
      mount ? '<script src="main.js" defer></script>' : ""
    }</head><body class="u-root">${body}</body></html>`,
    "main.js": mount ? "UniformInteractions.mount(document);\n" : "",
  });
}

const doctor = (cwd) => scan(["."], { cwd });
const includes = (report) =>
  report.findings.filter((f) => f.kind === "missing-include").map((f) => f.message);

// Every file any entry's documented dependencies name (conditions included): a page that loads everything.
const everything = [
  ...new Set(
    entries()
      .flatMap((e) => e.dependencies || [])
      .map(parseDependency)
      .filter((d) => d.type === "file")
      .map((d) => d.file),
  ),
];

test("every pattern fragment declares a marker that its own page contains", () => {
  const markers = new Map();
  for (const pattern of catalog().patterns) {
    assert.ok(
      "marker" in pattern,
      `${pattern.id}: declare "marker" (a data-u-* attribute, an element, or null)`,
    );
    const list = [pattern.marker].flat();
    if (pattern.marker === null) {
      // No defining attribute: allowed only for a reference page that needs no script of its own.
      const deps = (pattern.dependencies || []).map(parseDependency).map((d) => d.file || d.call);
      assert.deepEqual(
        deps.filter((d) => !["design.css", "map.css"].includes(d)),
        [],
        `${pattern.id}: a null marker is only for a pattern that needs just design.css and map.css`,
      );
      continue;
    }
    const html = readFileSync(join(ROOT, pattern.source), "utf8");
    assert.ok(
      list.every((m) => typeof m === "string" && /^[a-z][a-z0-9-]*$/.test(m)),
      `${pattern.id}: markers are attribute, element or block names`,
    );
    assert.ok(
      list.some((m) => new RegExp(`(?<![\\w-])${m}(?![\\w-])`).test(html)),
      `${pattern.id}: no marker (${list.join(", ")}) appears in ${pattern.source}`,
    );
    for (const m of list) {
      assert.ok(!markers.has(m), `${pattern.id}: marker ${m} is also ${markers.get(m)}'s`);
      markers.set(m, pattern.id);
    }
  }
});

test("a marker is an attribute, an element or a block the pattern alone defines, never a shared class", () => {
  const owners = new Map();
  for (const entry of entries())
    for (const block of entry.blocks || []) owners.set(block, [...(owners.get(block) || []), entry.id]);
  for (const pattern of catalog().patterns)
    for (const m of [pattern.marker].flat().filter(Boolean))
      if (owners.has(m))
        assert.deepEqual(owners.get(m), [pattern.id], `${pattern.id}: ${m} is a block other entries share`);
});

test("the script table matches the behavior sources and the catalog", () => {
  const ids = new Set(entries().map((e) => e.id));
  for (const row of NEEDS_SCRIPT) {
    assert.ok(ids.has(row.entry), `${row.attribute}: unknown entry ${row.entry}`);
    if (row.part) {
      const source = join(ROOT, "interactions/parts", `${row.part}.js`);
      assert.ok(existsSync(source), `${row.attribute}: no part ${row.part}`);
      assert.ok(
        readFileSync(source, "utf8").includes(row.attribute),
        `${row.attribute} is not in ${row.part}.js`,
      );
    } else assert.ok(existsSync(join(ROOT, "dist", row.script)), `${row.attribute}: no ${row.script}`);
  }
});

// Every catalog example, recipe and pattern page on a page that loads every kit file is clean: no pattern
// is guessed from a shared class, and nothing is reported missing or out of setup.
const samples = [];
for (const entry of entries()) {
  if (entry.kind === "pattern") {
    samples.push({
      name: `${entry.id} (pattern page)`,
      entry,
      markup: readFileSync(join(ROOT, entry.source), "utf8"),
    });
    continue;
  }
  if (typeof entry.markup === "string")
    samples.push({ name: `${entry.id} (example)`, entry, markup: entry.markup });
  for (const recipe of entry.recipes || [])
    samples.push({ name: `${entry.id} (recipe: ${recipe.title})`, entry, markup: recipe.markup });
}

for (const sample of samples)
  test(`doctor is clean on ${sample.name}`, () => {
    const report = doctor(page(sample.markup, everything));
    const wanted = sample.entry.kind === "pattern" && sample.entry.marker ? [sample.entry.id] : [];
    assert.deepEqual(report.patterns, wanted, "only the example's own pattern, found by its marker");
    assert.deepEqual(includes(report), [], "every file the markup needs is loaded");
    assert.deepEqual(
      report.findings.filter((f) => f.kind === "missing-setup"),
      [],
    );
  });

test("doctor is clean on the Start a page page", () => {
  const { html, script } = catalog().start;
  const dir = files(temp("uniform-doctor-"), { "index.html": html, "main.js": script });
  const report = doctor(dir);
  assert.deepEqual(report.patterns, []);
  assert.deepEqual(includes(report), []);
});

test("u-form-footer in the field docs' example is not the multi-step intake", () => {
  const field = catalog().components.find((c) => c.id === "field");
  const body = `<form data-u-validate action="#"><div class="u-form-footer"><button class="u-button" type="submit">Send</button></div></form>`;
  const report = doctor(
    page(body, ["design.css", "behaviors/core.js", "behaviors/validation.js", "format.js"]),
  );
  assert.ok(field.blocks.length > 0);
  assert.deepEqual(report.patterns, []);
  assert.deepEqual(includes(report), []);
});

test("only the marker makes a page the pattern, and then it asks for the pattern's files", () => {
  const form = (attr) => `<form${attr} class="u-intake"><div class="u-form-footer"></div></form>`;
  const plain = doctor(page(form(""), ["design.css", "behaviors/core.js"]));
  assert.deepEqual(plain.patterns, []);
  assert.deepEqual(includes(plain), []);
  const real = doctor(page(form(" data-u-stepper"), ["design.css", "behaviors/core.js"]));
  assert.deepEqual(real.patterns, ["multi-step-intake"]);
  assert.ok(includes(real).some((m) => /behaviors\/stepper\.js/.test(m)));
});

test("a page for each pattern is attributed by its marker and by nothing else", () => {
  const cases = {
    "multi-step-intake": "<form data-u-stepper></form>",
    "searchable-collection": "<div data-u-collection></div>",
    "map-list": "<u-map-list></u-map-list>",
    "property-detail": "<article data-u-listing></article>",
    "status-dashboard": "<div data-u-dashboard></div>",
    calculator: "<section data-u-calculator></section>",
    "application-shell": '<div class="u-app"></div>',
  };
  for (const [id, body] of Object.entries(cases)) {
    const report = doctor(page(body, ["design.css", "interactions.js"]));
    assert.deepEqual(report.patterns, [id], id);
  }
  // Classes the patterns share with other entries attribute nothing.
  const shared =
    '<div class="u-toolbar u-form-footer u-form-grid u-step-list u-workspace u-page-header u-hero-action"></div>';
  assert.deepEqual(doctor(page(shared)).patterns, []);
});

// Missing scripts, keyed on the kit attribute.
const markupFor = {
  "data-u-validate": '<form data-u-validate action="#"></form>',
  "data-u-stepper": "<form data-u-stepper></form>",
  "data-u-collection": "<div data-u-collection></div>",
  "data-u-listing": "<article data-u-listing></article>",
  "data-u-dialog-open": '<a href="#d" data-u-dialog-open="d">Open</a>',
  "data-u-sheet-open": '<button type="button" data-u-sheet-open="s">Open</button>',
  "data-u-combobox": "<div data-u-combobox></div>",
  "data-u-carousel": "<div data-u-carousel></div>",
  "data-u-hotspots": "<figure data-u-hotspots></figure>",
  "data-u-file": "<div data-u-file></div>",
  "data-u-date-range": "<div data-u-date-range></div>",
  "data-u-sortable": "<table data-u-sortable></table>",
  "data-u-review": '<button type="button" data-u-review="approve">Approve</button>',
  "data-u-viewer": '<a href="x.jpg" data-u-viewer>Photo</a>',
  "data-u-tour": '<a href="tour.html" data-u-tour>Tour</a>',
  "data-u-number": '<input type="text" inputmode="numeric" data-u-number="whole">',
};

test("every script-table attribute has a case below", () => {
  assert.deepEqual(Object.keys(markupFor).sort(), NEEDS_SCRIPT.map((r) => r.attribute).sort());
});

for (const row of NEEDS_SCRIPT)
  test(`${row.attribute} with nothing loading ${row.file} is reported; loading it, or interactions.js, is not`, () => {
    const body = markupFor[row.attribute];
    const message = (report) => includes(report).filter((m) => m.includes(row.file));
    const bare = doctor(page(body, ["design.css"]));
    assert.equal(message(bare).length, 1, JSON.stringify(bare.findings, null, 1));
    const finding = bare.findings.find((f) => f.kind === "missing-include" && f.message.includes(row.file));
    assert.equal(finding.severity, "error");
    assert.equal(finding.file, "index.html");
    assert.ok(finding.line >= 1);
    const only = doctor(page(body, ["design.css", "behaviors/core.js", row.file]));
    assert.deepEqual(message(only), []);
    const all = doctor(page(body, ["design.css", "interactions.js"]));
    // interactions.js holds every part but not the standalone format.js.
    assert.deepEqual(message(all), row.part ? [] : message(bare));
  });

test("a script loaded from another file counts, and an attribute in prose does not", () => {
  const dir = files(temp("uniform-doctor-"), {
    "index.html": `<!doctype html><html lang="en"><head><link rel="stylesheet" href="uniform/design.css"></head><body class="u-root"><form data-u-validate></form></body></html>`,
    "notes.md": "Put data-u-number on a field and data-u-dialog-open on a link.\n",
  });
  const report = doctor(dir);
  assert.equal(includes(report).length, 1, "only the form is markup");
  assert.match(includes(report)[0], /behaviors\/validation\.js/);
});

test("paths outside the working folder print as absolute, not ../../..", async () => {
  const outside = files(temp("uniform-doctor-"), { "page.html": '<p class="u-nope">x</p>' });
  const cwd = temp("uniform-cwd-");
  const result = await run(["doctor", join(outside, "page.html")], cwd);
  assert.ok(!result.out.includes("../"), result.out);
  assert.ok(result.out.includes(join(outside, "page.html")) || result.out.includes("page.html"), result.out);
  assert.equal(displayPath(cwd, join(outside, "page.html")), join(outside, "page.html"));
  assert.equal(displayPath(outside, join(outside, "page.html")), "page.html");
  assert.equal(displayPath(outside, join(outside, "a", "b.html")), join("a", "b.html"));
});

test("the command-line entry point has one statement, and no doc says `npx design`", async () => {
  const { CLI_RUN } = await import("../../build/agent-guide.mjs");
  assert.match(CLI_RUN, /node <path-to-kit>\/cli\/design\.mjs/);
  assert.match(CLI_RUN, /npx @uniformchicago\/design lint/);
  const cli = readFileSync(join(ROOT, "docs/cli.md"), "utf8").replace(/\s+/g, " ");
  assert.ok(cli.includes(CLI_RUN), "docs/cli.md carries the same text as build/agent-guide.mjs");
  const skill = readFileSync(join(ROOT, "skills/uniform-design/references/verification.md"), "utf8");
  assert.ok(skill.replace(/\s+/g, " ").includes(CLI_RUN), "the skill carries it too");
  for (const file of [
    "docs/cli.md",
    "skills/uniform-design/SKILL.md",
    "dist/llms.txt",
    "dist/llms-full.txt",
  ]) {
    const text = readFileSync(join(ROOT, file), "utf8").replace("`npx design` is not a published name", "");
    assert.ok(!/npx design(\s|`|$)/.test(text), `${file} names npx design`);
  }
});
