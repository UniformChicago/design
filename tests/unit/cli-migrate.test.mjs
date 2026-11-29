// design migrate: every rewrite context, no false positives, dry run, --write, idempotency, reports.
import { test } from "node:test";
import assert from "node:assert/strict";
import { chmodSync, cpSync, readFileSync, readdirSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { run, temp, files } from "./cli-helpers.mjs";
import { prepare, rewrite } from "../../cli/rewrite.mjs";
import { knownBlocks } from "../../cli/kit.mjs";

const ROOT = new URL("../..", import.meta.url).pathname;
const pkgVersion = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8")).version.replace(/\./g, "\\.");
const renames = JSON.parse(readFileSync(join(ROOT, "dist/renames.json"), "utf8"));
const maps = prepare(renames, { blocks: [...knownBlocks()] });
const apply = (text, path, context) => rewrite(text, path, maps, context);

test("no rename target is itself an old name, so a second run can never change anything", () => {
  const sources = new Set([
    ...Object.keys(renames.classes),
    ...Object.keys(renames.classToAttribute),
    ...Object.keys(renames.attributes),
    ...Object.keys(renames.customProperties),
    ...Object.keys(renames.package),
  ]);
  for (const target of [
    ...Object.values(renames.classes),
    ...Object.values(renames.attributes),
    ...Object.values(renames.customProperties),
    ...Object.values(renames.package),
  ])
    assert.ok(!sources.has(target), target);
});

test("class attributes in markup, JSX, Vue and Svelte", () => {
  const html = apply(
    `<div class="u-map-layout u-panel" data-x="u-map-layout">\n<p class='u-field-error'>e</p>\n<b class=u-app-nav>n</b>\n`,
    "a.html",
  ).text;
  assert.equal(
    html,
    `<div class="u-map__layout u-panel" data-x="u-map-layout">\n<p class='u-field__error'>e</p>\n<b class=u-app__nav>n</b>\n`,
  );
  assert.equal(
    apply(
      `<A className="u-table-detail" />\n<B className={"u-app-nav " + (on ? "u-app-brand" : "")} />\n`,
      "a.jsx",
    ).text,
    `<A className="u-table__detail" />\n<B className={"u-app__nav " + (on ? "u-app__brand" : "")} />\n`,
  );
  assert.equal(
    apply(`<div :class="{ 'u-map-toolbar': open }"></div>\n`, "a.vue").text,
    `<div :class="{ 'u-map__toolbar': open }"></div>\n`,
  );
  assert.equal(
    apply(`<div class:u-map-toolbar={open} class="u-panel"></div>\n`, "a.svelte").text,
    `<div class:u-map__toolbar={open} class="u-panel"></div>\n`,
  );
});

test("className and class object values, classList calls, getElementsByClassName and setAttribute", () => {
  const before = [
    `el.className = "u-map-canvas";`,
    `const props = { className: "u-map-guide", class: 'u-map-views' };`,
    `el.classList.add("u-map-selection", "u-panel");`,
    `el.classList.toggle('u-map-surface', on);`,
    `el.classList.replace("u-map-results", "u-map-layout");`,
    `if (el.classList.contains(\`u-map-toolbar\`)) {}`,
    `document.getElementsByClassName("u-app-nav");`,
    `el.setAttribute("class", "u-app-brand");`,
    "",
  ].join("\n");
  const after = [
    `el.className = "u-map__canvas";`,
    `const props = { className: "u-map__guide", class: 'u-segmented' };`,
    `el.classList.add("u-map__selection", "u-panel");`,
    `el.classList.toggle('u-map__surface', on);`,
    `el.classList.replace("u-map__results", "u-map__layout");`,
    `if (el.classList.contains(\`u-map__toolbar\`)) {}`,
    `document.getElementsByClassName("u-app__nav");`,
    `el.setAttribute("class", "u-app__brand");`,
    "",
  ].join("\n");
  assert.equal(apply(before, "a.js").text, after);
});

test("html`` templates in TypeScript, with ${} inside the class attribute", () => {
  const source = [
    'const card = html`<article class="u-map-card u-property-summary ${selected ? "u-map-selection" : ""}">',
    '  <span class="u-property-price">${price}</span>',
    "</article>`;",
    "const n: Array<string> = [];",
    "",
  ].join("\n");
  assert.equal(
    apply(source, "views.ts").text,
    [
      'const card = html`<article class="u-map-card u-property ${selected ? "u-map__selection" : ""}">',
      '  <span class="u-property__price">${price}</span>',
      "</article>`;",
      "const n: Array<string> = [];",
      "",
    ].join("\n"),
  );
});

test("selectors in querySelector strings and CSS, and custom properties anywhere", () => {
  assert.equal(
    apply(`root.querySelector(".u-map-layout > .u-map-results[data-view='list']");\n`, "a.js").text,
    `root.querySelector(".u-map__layout > .u-map__results[data-u-view='list']");\n`,
  );
  const css = `.u-map-layout .x, .u-panel:hover { color: var(--u-fg); --u-bg: red; }\n[data-theme="dark"] .y { border: 1px solid var(--u-line); }\n`;
  assert.equal(
    apply(css, "a.css").text,
    `.u-map__layout .x, .u-panel:hover { color: var(--u-color-on-surface); --u-color-surface: red; }\n[data-u-theme="dark"] .y { border: 1px solid var(--u-color-border); }\n`,
  );
  assert.equal(
    apply(`<style>.u-app-nav{color:var(--u-muted)}</style>\n`, "a.html").text,
    `<style>.u-app__nav{color:var(--u-color-on-surface-muted)}</style>\n`,
  );
  assert.equal(
    apply(`el.style.setProperty("--u-accent", v);\n`, "a.ts").text,
    `el.style.setProperty("--u-color-brand", v);\n`,
  );
});

test("data-* attributes in markup, dataset and attribute methods; common names only where the element is the kit's", () => {
  const html = [
    '<html lang="en" data-theme="dark">',
    '<section data-map-preview data-map-filter="x" aria-label="m">',
    '<div class="u-map-surface" data-state="ready"></div>',
    '<tr data-u-row data-state="review"></tr>',
    '<div data-state="mine"></div>',
    '<button type="button" data-theme-choice="light">x</button>',
    '<section data-calculator aria-label="c"></section>',
    "",
  ].join("\n");
  const out = apply(html, "a.html");
  assert.equal(
    out.text,
    [
      '<html lang="en" data-u-theme="dark">',
      '<section data-u-map-list data-u-map-filter="x" aria-label="m">',
      '<div class="u-map__surface" data-u-state="ready"></div>',
      '<tr data-u-row data-u-state="review"></tr>',
      '<div data-state="mine"></div>',
      '<button type="button" data-theme-choice="light">x</button>',
      '<section data-u-calculator aria-label="c"></section>',
      "",
    ].join("\n"),
  );
  assert.ok(out.notes.some((n) => n.line === 5 && n.name === "data-state" && n.type === "review"));
  const js = [
    "root.dataset.mapPreview;",
    'card.dataset["property"];',
    'el.getAttribute("data-map-view");',
    'el.setAttribute("data-share-url", url);',
    "el.dataset.state = 'x';",
    "",
  ].join("\n");
  const jsOut = apply(js, "a.js");
  assert.equal(
    jsOut.text,
    [
      "root.dataset.uMapList;",
      'card.dataset["uRecord"];',
      'el.getAttribute("data-u-map-view");',
      'el.setAttribute("data-u-share-url", url);',
      "el.dataset.state = 'x';",
      "",
    ].join("\n"),
  );
});

test("look-alike words outside class contexts never change", () => {
  const source = [
    "<p>The bar chart shows a u-bar and u-map-layout in prose.</p>",
    '<a href="/u-map-layout" title="u-app-nav">link</a>',
    '<div class="sidebar foo-bar u-panel" data-bar="bar"></div>',
    "const bar = 'bar'; const u = 1; let x = u-map-layout;",
    "// see --u-bg-image and --u-fgx and --progress",
    'console.log("@uniform/design-tools", "@uniform/designer");',
    "",
  ].join("\n");
  for (const path of ["a.html", "a.js", "a.ts"]) {
    const out = apply(source, path);
    assert.equal(out.text, source, path);
  }
  // Old names outside a context are reported for review instead.
  const notes = apply(source, "a.html").notes;
  assert.ok(notes.some((n) => n.name === "u-map-layout" && n.type === "review"));
  assert.ok(notes.some((n) => n.name === "u-bar" && n.type === "removed"));
});

test("removed classes are reported, never deleted; class-to-attribute moves only where the tag can take it", () => {
  const out = apply(
    '<div class="u-bar-chart-col u-panel"><span class="u-bar"></span></div>\n<li class="u-check u-check--done">a</li>\n',
    "a.html",
  );
  assert.equal(
    out.text,
    '<div class="u-bar-chart-col u-panel"><span class="u-bar"></span></div>\n<li class="u-check" data-u-state="done">a</li>\n',
  );
  assert.deepEqual(
    out.notes.filter((n) => n.type === "removed").map((n) => n.name),
    ["u-bar-chart-col", "u-bar"],
  );
  const js = apply('el.classList.add("u-check--done");\n', "a.js");
  assert.equal(js.text, 'el.classList.add("u-check--done");\n');
  assert.match(js.notes[0].message, /data-u-state="done"/);
});

test("the package name changes in package.json, imports and paths; renamed dist files follow", () => {
  assert.equal(
    apply('{\n  "dependencies": { "@uniform/design": "1.0.0" }\n}\n', "package.json").text,
    '{\n  "dependencies": { "@uniformchicago/design": "1.0.0" }\n}\n',
  );
  assert.equal(
    apply('import "@uniform/design/design.css";\n@import "@uniform/design/tokens.css";\n', "a.ts").text,
    'import "@uniformchicago/design/design.css";\n@import "@uniform/design/tokens.css";\n'.replace(
      "@uniform/design/tokens",
      "@uniformchicago/design/tokens",
    ),
  );
  // Renamed files change only in references to the kit.
  assert.equal(
    apply('<link rel="stylesheet" href="/design/vendor/maplibre/maplibre-gl.css" />\n', "a.html").text,
    '<link rel="stylesheet" href="/design/maplibre-gl.css" />\n',
  );
  assert.equal(
    apply('import "@uniform/design/context-menu.css";\n', "a.js").text,
    'import "@uniformchicago/design/widgets.css";\n',
  );
  const own =
    '<link rel="stylesheet" href="/vendor/maplibre/maplibre-gl.css" />\n<link rel="stylesheet" href="../kit/context-menu.css" />\n';
  assert.equal(apply(own, "a.html").text, own, "an adopter's own files keep their names");
  // A relative path into a folder that holds a copy of the kit counts as the kit's.
  const kitDir = "/project/public/kit";
  assert.equal(
    apply('<link rel="stylesheet" href="kit/context-menu.css" />\n', "/project/public/a.html", {
      abs: "/project/public/a.html",
      kitDirs: [kitDir],
    }).text,
    '<link rel="stylesheet" href="kit/widgets.css" />\n',
  );
});

test("compound and tag-qualified selectors change; URL query values and quoted selector parts do not", () => {
  assert.equal(
    apply(".foo.u-field-error::before, nav.u-app-nav > a { color: red; }\n", "a.css").text,
    ".foo.u-field__error::before, nav.u-app__nav > a { color: red; }\n",
  );
  const kept =
    '<p>Visit https://example.com/x?class=u-app-nav&class=u-app-brand</p>\n<style>a[href*="x.u-app-nav"] { color: red; }</style>\n';
  assert.equal(apply(kept, "a.html").text, kept);
  assert.equal(apply('fetch("/api?class=u-app-nav");\n', "a.js").text, 'fetch("/api?class=u-app-nav");\n');
});

test("migrate: dry run prints a diff and writes nothing; --write applies; a second run is empty; doctor follows", async () => {
  const cwd = temp();
  files(cwd, {
    "index.html":
      '<div class="u-map-layout">\n  <p class="u-field-error">x</p>\n</div>\n<link rel="stylesheet" href="kit/design.css" />\n',
    "src/app.ts": 'el.classList.add("u-app-nav");\nconst s = "var(--u-bg)";\n',
    "package.json": '{ "dependencies": { "@uniform/design": "github:UniformChicago/design#v0.3.0" } }\n',
    "kit/design.css": "/* the adopter's copy of the stylesheet */\n",
    "page.html": '<html lang="en" data-theme="dark"></html>\n',
    "node_modules/x/index.html": '<div class="u-map-layout"></div>\n',
    "dist/a.css": ".u-map-layout{}\n",
    "legacy/old.html": '<div class="u-map-layout"></div>\n',
    "logo.png": Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 0, 0]),
    "data.bin.txt": Buffer.from([0x75, 0x2d, 0, 0x6d]),
  });
  const before = readFileSync(join(cwd, "index.html"), "utf8");
  const dry = await run(["migrate", "--ignore", "legacy"], cwd);
  assert.equal(dry.code, 0);
  assert.equal(readFileSync(join(cwd, "index.html"), "utf8"), before);
  assert.match(
    dry.out,
    /^--- a\/index\.html\n\+\+\+ b\/index\.html\n@@ -1,5 \+1,5 @@\n-<div class="u-map-layout">\n-  <p class="u-field-error">x<\/p>\n\+<div class="u-map__layout">\n\+  <p class="u-field__error">x<\/p>/m,
  );
  assert.doesNotMatch(dry.out, /node_modules|dist\/|legacy|logo\.png/);
  assert.match(dry.err, /Would change 6 lines in 4 of \d+ files/);
  assert.equal((await run(["migrate", "--check", "--ignore", "legacy"], cwd)).code, 1);
  const write = await run(["migrate", "--write", "--ignore", "legacy"], cwd);
  assert.equal(write.code, 0);
  assert.equal(
    readFileSync(join(cwd, "src/app.ts"), "utf8"),
    'el.classList.add("u-app__nav");\nconst s = "var(--u-color-surface)";\n',
  );
  assert.equal(readFileSync(join(cwd, "legacy/old.html"), "utf8"), '<div class="u-map-layout"></div>\n');
  assert.equal(
    readFileSync(join(cwd, "node_modules/x/index.html"), "utf8"),
    '<div class="u-map-layout"></div>\n',
  );
  assert.match(write.err, /Doctor after migrate:/);
  // The renamed dependency still points at 0.3.0: an error, with the exact command to fix it.
  assert.match(
    write.err,
    new RegExp(
      `still points at 0\\.3\\.0[^\\n]*\\n  npm install --save-exact github:UniformChicago/design#v${pkgVersion}`,
    ),
  );
  assert.match(write.err, /1 error,/);
  assert.match(write.err, /pinned to 0\.3\.0/);
  const again = await run(["migrate", "--ignore", "legacy"], cwd);
  assert.equal(again.out, "");
  assert.match(again.err, /Would change 0 lines in 0 of/);
  assert.equal((await run(["migrate", "--check", "--ignore", "legacy"], cwd)).code, 0);
});

test("migrate on the pre-1.0 fixtures: everything renamed is gone, and only removed classes remain", async () => {
  const cwd = temp();
  cpSync(join(ROOT, "tests/fixtures/pre-1.0"), cwd, { recursive: true });
  const write = await run(["migrate", "--write"], cwd);
  assert.equal(write.code, 0);
  const doctor = JSON.parse((await run(["doctor", "--json"], cwd)).out);
  const kinds = new Set(doctor.findings.map((f) => f.kind));
  assert.ok(!kinds.has("old-name"), "no pre-1.0 name is left in a rewrite context");
  assert.ok(
    !kinds.has("unknown-class"),
    JSON.stringify(doctor.findings.filter((f) => f.kind === "unknown-class")),
  );
  const removed = doctor.findings.filter((f) => f.kind === "removed");
  assert.ok(
    removed.length > 0 &&
      removed.every((f) => f.file === "calculator.html" && /u-donut-chart/.test(f.message)),
  );
  for (const name of readdirSync(cwd)) {
    const text = readFileSync(join(cwd, name), "utf8");
    assert.doesNotMatch(text, /data-map-|data-property=|--u-bg\b|class="[^"]*u-map-layout/, name);
  }
  const again = await run(["migrate"], cwd);
  assert.equal(again.out, "", "idempotent");
});

test("migrate leaves binary files alone", async () => {
  const cwd = temp();
  const binary = Buffer.from([0x3c, 0x64, 0x69, 0x76, 0, 0x75, 0x2d, 0x62, 0x67]);
  writeFileSync(join(cwd, "blob.html"), binary);
  await run(["migrate", "--write"], cwd);
  assert.ok(readFileSync(join(cwd, "blob.html")).equals(binary));
});

test("the look warning: a 0.3.x project with no brand or mode on its pages is told how to keep its look", async () => {
  const cwd = temp();
  files(cwd, {
    "index.html":
      '<html lang="en">\n<link rel="stylesheet" href="design/design.css" />\n<div class="u-app-nav"></div>\n</html>\n',
  });
  const dry = await run(["migrate"], cwd);
  assert.match(dry.err, /index\.html:1: 1\.0 starts in the neutral brand/);
  assert.match(dry.err, /data-u-brand="uniform".*data-u-theme="dark".*uniform\.css after design\.css/);
  await run(["migrate", "--write"], cwd);
  // Doctor no longer sees old names after the write; a project that sets a brand gets no warning.
  files(cwd, {
    "index.html": '<html lang="en" data-u-brand="uniform">\n<div class="u-app__nav"></div>\n</html>\n',
  });
  const after = JSON.parse((await run(["doctor", "--json"], cwd)).out);
  assert.ok(!after.findings.some((f) => f.kind === "look"));
  // Doctor reports it once for a pre-1.0 project.
  files(cwd, {
    "index.html": '<html lang="en">\n<div class="u-app-nav"></div>\n</html>\n',
    "b.html": "<html></html>\n",
  });
  const before = JSON.parse((await run(["doctor", "--json"], cwd)).out);
  assert.equal(before.findings.filter((f) => f.kind === "look").length, 1);
});

test("write safety: links out of the root, link loops, CRLF, file modes, byte-order marks and non-UTF-8 files", async () => {
  const base = temp();
  const root = join(base, "proj");
  files(base, {
    "outside/out.css": ".u-app-nav { color: var(--u-bg); }\n",
    "proj/crlf.html": '<div class="u-app-nav">\r\n<p class="u-field-error">x</p>\r\n</div>\r\n',
    "proj/bom.html": '\ufeff<div class="u-app-nav"></div>\n',
    "proj/exec.css": ".u-app-nav {}\n",
    "proj/inner/a.css": ".u-app-nav {}\n",
  });
  writeFileSync(
    join(root, "latin1.html"),
    Buffer.concat([Buffer.from('<p class="u-app-nav">caf'), Buffer.from([0xe9]), Buffer.from("</p>\n")]),
  );
  chmodSync(join(root, "exec.css"), 0o750);
  symlinkSync("../outside/out.css", join(root, "link.css"));
  symlinkSync("../outside", join(root, "linkdir"));
  symlinkSync("..", join(root, "inner/loop"));
  symlinkSync("a.css", join(root, "inner/same.css"));
  const latin = readFileSync(join(root, "latin1.html"));
  const dry = await run(["migrate"], root);
  assert.match(dry.err, /Would change \d+ lines in 4 of 5 files/, dry.err);
  assert.doesNotMatch(dry.out, /out\.css|linkdir|loop\/|same\.css|latin1/);
  assert.match(dry.err, /Skipped link\.css: a link to outside the scanned folders/);
  assert.match(dry.err, /Skipped latin1\.html: binary or not valid UTF-8/);
  const write = await run(["migrate", "--write"], root);
  assert.equal(write.code, 0);
  assert.equal(readFileSync(join(base, "outside/out.css"), "utf8"), ".u-app-nav { color: var(--u-bg); }\n");
  assert.ok(readFileSync(join(root, "latin1.html")).equals(latin), "a non-UTF-8 file is never rewritten");
  assert.equal(
    readFileSync(join(root, "crlf.html"), "utf8"),
    '<div class="u-app__nav">\r\n<p class="u-field__error">x</p>\r\n</div>\r\n',
  );
  assert.equal(readFileSync(join(root, "bom.html"), "utf8"), '\ufeff<div class="u-app__nav"></div>\n');
  assert.equal(statSync(join(root, "exec.css")).mode & 0o777, 0o750);
  assert.equal(readFileSync(join(root, "inner/a.css"), "utf8"), ".u-app__nav {}\n");
  const doctor = JSON.parse((await run(["doctor", "--json"], root)).out);
  assert.equal(doctor.summary.files, 4, "each real file once");
});

test("doctor and migrate exit 2 for a path that does not exist", async () => {
  const cwd = temp();
  for (const command of ["doctor", "migrate"]) {
    const result = await run([command, "nope"], cwd);
    assert.equal(result.code, 2, command);
    assert.match(result.err, /nope: no such file or folder/);
  }
});

test("a rename to several classes keeps the styling: spaces in class lists, a compound in selectors", () => {
  const overlay = "u-icon-button u-icon-button--overlay";
  assert.equal(renames.classes["u-gallery-modal-close"], `${overlay} u-viewer__close`);
  assert.equal(
    apply(`<button class="u-gallery-modal-close" data-u-dialog-close></button>\n`, "a.html").text,
    `<button class="${overlay} u-viewer__close" data-u-dialog-close></button>\n`,
  );
  // 0.3.x put nav and prev/next on one button: nav brings the icon button, prev only the position.
  assert.equal(
    apply(`<button class="u-gallery-modal-nav u-gallery-modal-prev"></button>\n`, "a.html").text,
    `<button class="${overlay} u-viewer__nav u-viewer__nav--prev"></button>\n`,
  );
  assert.equal(
    apply(`<button class="u-property-dismiss"></button>\n`, "a.html").text,
    `<button class="${overlay} u-map__dismiss"></button>\n`,
  );
  // A class the element already has is not repeated.
  assert.equal(
    apply(`<button class="u-icon-button u-gallery-modal-close"></button>\n`, "a.html").text,
    `<button class="u-icon-button u-icon-button--overlay u-viewer__close"></button>\n`,
  );
  assert.equal(
    apply(`<A className="u-gallery-modal-close x" />\n`, "a.jsx").text,
    `<A className="${overlay} u-viewer__close x" />\n`,
  );
  assert.equal(
    apply(`.u-gallery-modal-close:hover, nav .u-property-dismiss { top: 0; }\n`, "a.css").text,
    `.u-icon-button.u-icon-button--overlay.u-viewer__close:hover, nav .u-icon-button.u-icon-button--overlay.u-map__dismiss { top: 0; }\n`,
  );
  assert.equal(
    apply(`document.querySelector(".u-gallery-modal-close");\n`, "a.js").text,
    `document.querySelector(".u-icon-button.u-icon-button--overlay.u-viewer__close");\n`,
  );
  // classList takes one class per argument, so it is reported, not rewritten.
  const call = apply(`el.classList.add("u-gallery-modal-close");\n`, "a.js");
  assert.equal(call.text, `el.classList.add("u-gallery-modal-close");\n`);
  assert.match(call.notes[0].message, /one class at a time/);
  // Idempotent.
  const once = apply(`<button class="u-gallery-modal-close"></button>\n`, "a.html").text;
  assert.equal(apply(once, "a.html").text, once);
});

test("every name a rename points at is shipped, including each class of a multi-class rename", async () => {
  const { renameProblems } = await import("../../build/renames.mjs");
  const api = JSON.parse(readFileSync(join(ROOT, "dist/catalog.json"), "utf8")).api;
  const css = ["design.css", "map.css", "widgets.css"]
    .map((f) => readFileSync(join(ROOT, "dist", f), "utf8"))
    .join("\n");
  const problems = renameProblems(renames, {
    css,
    files: new Set(Object.values(renames.files)),
    attributes: Object.keys(api.attributes),
    events: Object.keys(api.events),
    globals: Object.keys(api.globals),
  });
  assert.deepEqual(
    problems.filter((p) => /^(removedEvents|movedGlobals)|u-icon-button|u-viewer__|u-map__dismiss/.test(p)),
    [],
  );
  // The check does catch a missing class.
  const bad = { classes: { "u-old": "u-icon-button u-not-shipped" } };
  assert.match(renameProblems(bad, { css, files: new Set(), attributes: [] })[0], /u-not-shipped/);
});

test("removed events, moved globals and removed strings are reported with file and line, never rewritten", async () => {
  const source = [
    `form.addEventListener("uniform:complete", save);`,
    `form.addEventListener("uniform:complete-error", fail);`,
    `form.addEventListener("uniform:submit", ok);`,
    `const pts = UniformMapLibre.clusterPoints(items);`,
    `UniformStrings.add("fr", { "stepper.busy": "Patientez", "stepper.error": "Erreur", "stepper.continue": "Suite" });`,
    "",
  ].join("\n");
  const result = apply(source, "app.js");
  assert.equal(result.text, source, "nothing is rewritten");
  const byName = Object.fromEntries(result.notes.map((n) => [n.name, n]));
  assert.deepEqual(Object.keys(byName).sort(), [
    "UniformMapLibre.clusterPoints",
    "stepper.busy",
    "stepper.error",
    "uniform:complete",
    "uniform:complete-error",
  ]);
  assert.equal(byName["uniform:complete"].line, 1);
  assert.match(byName["uniform:complete"].message, /uniform:submit\b/);
  assert.equal(byName["uniform:complete-error"].line, 2);
  assert.match(byName["uniform:complete-error"].message, /uniform:submit-error/);
  assert.equal(byName["UniformMapLibre.clusterPoints"].line, 4);
  assert.match(byName["UniformMapLibre.clusterPoints"].message, /UniformMapList\.grammar\.clusterPoints/);
  assert.equal(byName["stepper.busy"].line, 5);
  // Markup with an inline handler is covered too; a stylesheet is not scanned.
  assert.equal(apply(`<script>addEventListener("uniform:complete", f)</script>\n`, "a.html").notes.length, 1);
  assert.equal(apply(`/* uniform:complete */ a { color: red; }\n`, "a.css").notes.length, 0);

  const cwd = temp();
  files(cwd, { "app.js": source });
  const doctor = JSON.parse((await run(["doctor", "--json"], cwd)).out);
  const hits = doctor.findings.filter((f) => f.file === "app.js" && f.kind.endsWith("-api"));
  assert.deepEqual(hits.map((f) => f.line).sort(), [1, 2, 4, 5, 5]);
  assert.ok(hits.some((f) => f.severity === "error" && /uniform:submit-error/.test(f.message)));
  const migrate = await run(["migrate"], cwd);
  assert.match(migrate.err, /app\.js:1 {2}\[removed-api\] the uniform:complete event/);
});

test("the removed events and strings are really gone, and the new homes exist", () => {
  const sources = (dir) =>
    readdirSync(join(ROOT, dir))
      .filter((f) => f.endsWith(".js"))
      .map((f) => readFileSync(join(ROOT, dir, f), "utf8"))
      .join("\n");
  const code = sources("interactions") + sources("interactions/parts");
  for (const name of Object.keys(renames.removedEvents))
    assert.ok(!code.includes(`"${name}"`), `${name} is still dispatched`);
  for (const name of Object.keys(renames.removedStrings))
    assert.ok(!code.includes(`"${name}"`), `${name} is still defined`);
  const api = JSON.parse(readFileSync(join(ROOT, "dist/catalog.json"), "utf8")).api;
  for (const now of Object.values(renames.removedEvents)) assert.ok(now in api.events, now);
  for (const now of Object.values(renames.movedGlobals)) assert.ok(now.split(".")[0] in api.globals, now);
});
