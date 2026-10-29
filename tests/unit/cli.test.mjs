// The adopter command line: init, add, theme, doctor, lint, help and exit codes.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { execFileSync, spawnSync } from "node:child_process";
import { join } from "node:path";
import { run, temp, files, encodePng, rgbPng } from "./cli-helpers.mjs";
import { decodePng } from "../../cli/png.mjs";
import { summarize } from "../../cli/theme.mjs";
import { allows, parsePolicy } from "../../cli/doctor.mjs";
import { lintDesign } from "../../dist/lint.mjs";
import { createTheme, shareState } from "../../dist/theme.js";

const ROOT = new URL("../..", import.meta.url).pathname;
const read = (path) => readFileSync(join(ROOT, path), "utf8");
const catalog = JSON.parse(read("dist/catalog.json"));
const cdn = JSON.parse(read("dist/cdn.json"));
const pkg = JSON.parse(read("package.json"));
const STATE = "1.harbor.1b6a8a..c8402a..f";

// ---- help, version, dispatch ------------------------------------------------------------------------

test("--version prints the package version; help lists every command; unknown commands exit 2", async () => {
  const cwd = temp();
  assert.deepEqual(await run(["--version"], cwd), { code: 0, out: pkg.version, err: "" });
  const help = await run(["help"], cwd);
  assert.equal(help.code, 0);
  for (const command of ["init", "add", "theme", "doctor", "lint", "migrate", "mcp"])
    assert.match(help.out, new RegExp(`^  ${command} `, "m"));
  const unknown = await run(["bogus"], cwd);
  assert.equal(unknown.code, 2);
  assert.match(unknown.err, /Unknown command "bogus"/);
  assert.match(unknown.err, /Commands:/);
  const flag = await run(["add", "--nope"], cwd);
  assert.equal(flag.code, 2);
  assert.match((await run(["help", "migrate"], cwd)).out, /migrate \[paths…\] \[--write\]/);
});

test("package.json declares the bin, ships cli/ and has no runtime dependencies", () => {
  assert.equal(pkg.bin.design, "cli/design.mjs");
  assert.ok(pkg.files.includes("cli"));
  assert.ok(!pkg.dependencies, "zero runtime dependencies");
  assert.match(read("cli/design.mjs"), /^#!\/usr\/bin\/env node\n/);
  // Only Node built-ins and the package's own files are imported.
  for (const file of [
    "main",
    "kit",
    "files",
    "rewrite",
    "migrate",
    "doctor",
    "init",
    "add",
    "theme",
    "lint",
    "png",
    "diff",
  ])
    for (const m of read(`cli/${file}.mjs`).matchAll(/(?:from|import)\s*\(?\s*"([^"]+)"/g))
      assert.match(m[1], /^(node:|\.{1,2}\/)/, `${file}.mjs imports ${m[1]}`);
});

test("the binary runs as a process and the mcp command is a thin dispatch", () => {
  const cwd = temp();
  assert.equal(
    execFileSync(process.execPath, [join(ROOT, "cli/design.mjs"), "--version"], { cwd })
      .toString()
      .trim(),
    pkg.version,
  );
  const result = spawnSync(process.execPath, [join(ROOT, "cli/design.mjs"), "nope"], { cwd });
  assert.equal(result.status, 2);
  if (!existsSync(join(ROOT, "mcp/server.mjs"))) {
    const mcp = spawnSync(process.execPath, [join(ROOT, "cli/design.mjs"), "mcp"], { cwd });
    assert.equal(mcp.status, 2);
    assert.match(mcp.stderr.toString(), /The MCP server is not in this build\./);
  }
});

// ---- init -------------------------------------------------------------------------------------------

test("init writes a themed page that passes the kit's lint, with the files it links", async () => {
  const cwd = temp();
  const result = await run(["init", "site", "--theme", STATE], cwd);
  assert.equal(result.code, 0, result.err);
  const page = readFileSync(join(cwd, "site/index.html"), "utf8");
  assert.deepEqual(lintDesign(page, catalog), []);
  assert.match(page, /<html lang="en" data-u-brand="harbor">/);
  assert.match(page, /http-equiv="Content-Security-Policy" content="default-src 'self';/);
  assert.match(
    page,
    /<link rel="stylesheet" href="uniform\/design.css" \/>\s*<link rel="stylesheet" href="uniform\/harbor.css" \/>/,
  );
  assert.doesNotMatch(page, /\sstyle=/);
  const { css } = createTheme({
    name: "harbor",
    colors: { primary: "#1b6a8a", tertiary: "#c8402a" },
    material: "frosted",
  });
  assert.equal(readFileSync(join(cwd, "site/uniform/harbor.css"), "utf8"), css);
  assert.ok(
    readFileSync(join(cwd, "site/uniform/design.css")).equals(readFileSync(join(ROOT, "dist/design.css"))),
  );
  // Every font design.css refers to is there.
  for (const m of read("dist/design.css").matchAll(/url\((fonts\/[^)]+)\)/g))
    assert.ok(existsSync(join(cwd, "site/uniform", m[1])), m[1]);
  assert.match(result.out, /Next steps:/);
});

test("init --cdn writes jsDelivr tags whose SRI matches cdn.json and the shipped bytes", async () => {
  const cwd = temp();
  assert.equal((await run(["init", "page", "--cdn", "--map"], cwd)).code, 0);
  const page = readFileSync(join(cwd, "page/index.html"), "utf8");
  const tags = [...page.matchAll(/(?:href|src)="(https:\/\/cdn\.jsdelivr\.net[^"]+)" integrity="([^"]+)"/g)];
  assert.ok(tags.length >= 7, "every stylesheet and script comes from the CDN");
  for (const [, url, integrity] of tags) {
    const file = url.slice(cdn.base.length);
    assert.equal(cdn.files[file].integrity, integrity, file);
    const digest = createHash("sha384")
      .update(readFileSync(join(ROOT, "dist", file)))
      .digest("base64");
    assert.equal(integrity, `sha384-${digest}`, file);
  }
  assert.match(page, /script-src 'self' https:\/\/cdn\.jsdelivr\.net/);
  // A module worker must be same-origin, so the MapLibre module and worker are local even with --cdn.
  assert.ok(existsSync(join(cwd, "page/uniform/vendor/maplibre/maplibre-gl-worker.mjs")));
  assert.ok(!existsSync(join(cwd, "page/uniform/design.css")));
});

test("init --map writes the pattern, a boot module and a policy that allows the provider", async () => {
  const cwd = temp();
  assert.equal((await run(["init", "map", "--map"], cwd)).code, 0);
  const page = readFileSync(join(cwd, "map/index.html"), "utf8");
  assert.deepEqual(lintDesign(page, catalog), []);
  assert.match(page, /data-u-map-list/);
  assert.match(page, /connect-src 'self' https:\/\/tiles\.openfreemap\.org/);
  assert.match(page, /worker-src 'self'/);
  assert.match(page, /<script type="module" src="app.js"><\/script>/);
  assert.doesNotMatch(page, /"\/design\//, "sample photo paths point into the kit folder");
  for (const m of page.matchAll(/src="(uniform\/[^"]+)"/g))
    assert.ok(existsSync(join(cwd, "map", m[1])), m[1]);
  const boot = readFileSync(join(cwd, "map/app.js"), "utf8");
  assert.match(boot, /UniformMapList\.connect\(root, \{ maplibre, records \}\)/);
  assert.ok(existsSync(join(cwd, "map/uniform/vendor/maplibre/LICENSE.txt")));
  // doctor finds nothing wrong with what init wrote.
  const doctor = await run(["doctor", "map", "--json"], cwd);
  const report = JSON.parse(doctor.out);
  assert.equal(report.summary.errors, 0, JSON.stringify(report.findings, null, 1));
  assert.equal(doctor.code, 0);
});

test("init never overwrites a different file without --force, and a repeat run changes nothing", async () => {
  const cwd = temp();
  files(cwd, { "site/index.html": "<p>mine</p>\n" });
  const refused = await run(["init", "site"], cwd);
  assert.equal(refused.code, 1);
  assert.match(refused.err, /site\/index.html/);
  assert.equal(readFileSync(join(cwd, "site/index.html"), "utf8"), "<p>mine</p>\n");
  assert.ok(!existsSync(join(cwd, "site/uniform")), "nothing is written when anything conflicts");
  assert.equal((await run(["init", "site", "--force"], cwd)).code, 0);
  const again = await run(["init", "site"], cwd);
  assert.equal(again.code, 0);
  assert.match(again.out, /\(0 files written/);
});

test("init --existing copies into the chosen folder and prints the tags; --astro and bad flag pairs exit 2", async () => {
  const cwd = temp();
  const result = await run(["init", "--existing", "--assets", "public/kit", "--theme", STATE], cwd);
  assert.equal(result.code, 0, result.err);
  assert.ok(existsSync(join(cwd, "public/kit/design.css")));
  assert.ok(existsSync(join(cwd, "public/kit/harbor.css")));
  assert.ok(!existsSync(join(cwd, "index.html")));
  assert.match(result.out, /<link rel="stylesheet" href="public\/kit\/design.css" \/>/);
  assert.match(result.out, /data-u-brand="harbor"/);
  const astro = await run(["init", "--astro"], cwd);
  assert.equal(astro.code, 2);
  assert.match(astro.err, /not available yet/);
  assert.equal((await run(["init", "--html", "--existing"], cwd)).code, 2);
  assert.equal((await run(["init", "--cdn", "--local"], cwd)).code, 2);
});

// ---- add --------------------------------------------------------------------------------------------

test("add prints the catalog markup and dependencies; --list lists every id", async () => {
  const cwd = temp();
  const list = await run(["add", "--list"], cwd);
  for (const entry of [...catalog.components, ...catalog.patterns])
    assert.match(list.out, new RegExp(`^  ${entry.id} `, "m"));
  const viewer = await run(["add", "viewer"], cwd);
  const entry = catalog.components.find((e) => e.id === "viewer");
  assert.equal(viewer.out, entry.markup.replace(/\n$/, ""));
  assert.match(viewer.err, /<link rel="stylesheet" href="uniform\/widgets.css" \/>/);
  // The exact behavior files: the core, then the viewer part, in that order.
  assert.match(
    viewer.err,
    /<script src="uniform\/behaviors\/core.js" defer><\/script>\n  <script src="uniform\/behaviors\/viewer.js" defer><\/script>/,
  );
  assert.doesNotMatch(viewer.err, /<script src="uniform\/interactions.js"/);
  assert.match(viewer.err, /Then call: UniformInteractions\.mount\(document\)/);
  const map = await run(["add", "map-list", "--cdn"], cwd);
  assert.match(
    map.err,
    new RegExp(
      `CSP:     ${catalog.patterns.find((p) => p.id === "map-list").integration.csp.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`,
    ),
  );
  assert.ok(map.err.includes(cdn.files["map-list.js"].html));
  assert.doesNotMatch(map.err, /<script[^>]+maplibre-gl-worker/, "workers are not loaded by tag");
  const json = JSON.parse((await run(["add", "button", "--json"], cwd)).out);
  assert.deepEqual(json.dependencies, ["design.css"]);
  assert.equal((await run(["add", "button", "--write", "button.html"], cwd)).code, 0);
  assert.equal(
    readFileSync(join(cwd, "button.html"), "utf8"),
    catalog.components.find((e) => e.id === "button").markup,
  );
  assert.equal(
    (await run(["add", "button", "--write", "button.html"], cwd)).code,
    2,
    "no overwrite without --force",
  );
  const unknown = await run(["add", "butto"], cwd);
  assert.equal(unknown.code, 2);
  assert.match(unknown.err, /Did you mean button/);
});

// ---- theme ------------------------------------------------------------------------------------------

test("theme builds with createTheme, prints the report and writes the stylesheet, tokens and brand file", async () => {
  const cwd = temp();
  const result = await run(
    [
      "theme",
      "harbor",
      "--primary",
      "#1b6a8a",
      "--secondary",
      "#2f7d5b",
      "--out",
      "harbor.css",
      "--tokens",
      "harbor.tokens.json",
      "--brand",
      "harbor.json",
    ],
    cwd,
  );
  assert.equal(result.code, 0, result.err);
  const theme = createTheme({ name: "harbor", colors: { primary: "#1b6a8a", secondary: "#2f7d5b" } });
  assert.equal(readFileSync(join(cwd, "harbor.css"), "utf8"), theme.css);
  assert.deepEqual(JSON.parse(readFileSync(join(cwd, "harbor.tokens.json"), "utf8")), theme.dtcg);
  assert.match(result.out, /Theme "harbor": pass/);
  assert.match(result.out, new RegExp(`${theme.report.pairs.length} of ${theme.report.pairs.length} pairs`));
  assert.match(result.out, /color-vision check passes/);
  assert.match(result.out, /Moved {6}\d+ role settings?/);
  assert.match(
    result.out,
    new RegExp(
      `Share {6}${shareState({ name: "harbor", colors: { primary: "#1b6a8a", secondary: "#2f7d5b" } }).replace(/\./g, "\\.")}`,
    ),
  );
  // Without --out the stylesheet goes to standard output and the report to standard error.
  const piped = await run(["theme", "harbor", "--primary", "#1b6a8a"], cwd);
  assert.match(piped.out, /data-u-brand/);
  assert.match(piped.err, /Theme "harbor": pass/);
  // A whole brand file round-trips through --from.
  const again = await run(["theme", "--from", "harbor.json", "--json"], cwd);
  assert.equal(JSON.parse(again.out).report.pass, true);
});

test("theme --from reads a share state, a link with the state in its fragment or query, and refuses junk", async () => {
  const cwd = temp();
  for (const from of [
    STATE,
    `https://example.org/theme/#${STATE}`,
    `https://example.org/theme/?s=${STATE}`,
  ]) {
    const result = await run(["theme", "--from", from, "--json"], cwd);
    assert.equal(result.code, 0, from);
    assert.equal(JSON.parse(result.out).brand.name, "harbor");
    assert.equal(JSON.parse(result.out).share, STATE);
  }
  const renamed = JSON.parse((await run(["theme", "pier", "--from", STATE, "--json"], cwd)).out);
  assert.equal(renamed.brand.name, "pier");
  assert.equal((await run(["theme", "--from", "2.harbor.1b6a8a..c8402a..f"], cwd)).code, 2);
  assert.equal((await run(["theme", "--from", "https://example.org/"], cwd)).code, 2);
});

test("theme exits 2 on invalid input and 1 when the report fails", async () => {
  const cwd = temp();
  const bad = await run(["theme", "x", "--primary", "blue"], cwd);
  assert.equal(bad.code, 2);
  assert.match(bad.err, /colors\.primary/);
  assert.equal((await run(["theme", "x"], cwd)).code, 2);
  assert.equal((await run(["theme", "--primary", "#123456"], cwd)).code, 2);
  assert.equal(
    (await run(["theme", "neutral", "--primary", "#123456"], cwd)).code,
    2,
    "a shipped brand name is refused",
  );
  // The summary names failing pairs and the verdict.
  const report = structuredClone(createTheme({ name: "x", colors: { primary: "#1b6a8a" } }).report);
  report.pass = false;
  report.pairs[0] = { ...report.pairs[0], pass: false, ratio: 2.1 };
  const text = summarize(report);
  assert.match(text, /Theme "x": FAIL/);
  assert.match(text, /fails {4}light\/standard .*: 2\.1 \(needs/);
});

test("theme --from-image decodes a PNG and picks its dominant colors; JPEG is refused clearly", async () => {
  const cwd = temp();
  // Two thirds teal, one third rust.
  writeFileSync(
    join(cwd, "logo.png"),
    rgbPng(30, 30, (x) => (x < 20 ? [0x1b, 0x6a, 0x8a] : [0xc8, 0x40, 0x2a])),
  );
  const result = await run(["theme", "--from-image", "logo.png", "--json"], cwd);
  assert.equal(result.code, 0, result.err);
  const brand = JSON.parse(result.out).brand;
  assert.equal(brand.name, "logo");
  assert.equal(brand.keys.primary, "#1b6a8a");
  assert.match(result.err, /Colors found: #1b6a8a \(67%\), #c8402a \(33%\)/);
  writeFileSync(join(cwd, "photo.jpg"), Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10]));
  const jpeg = await run(["theme", "--from-image", "photo.jpg"], cwd);
  assert.equal(jpeg.code, 2);
  assert.match(jpeg.err, /JPEG images are not supported.*PNG only/);
});

test("the PNG decoder handles every filter, palettes with transparency, 16-bit, gray and Adam7", () => {
  // 8-bit RGBA with all five filters.
  const rgba = [];
  for (let y = 0; y < 6; y++)
    rgba.push(
      Buffer.from(Array.from({ length: 5 }, (_, x) => [x * 40, y * 30, (x * y) % 255, 255 - x]).flat()),
    );
  const a = decodePng(encodePng({ width: 5, height: 6, depth: 8, color: 6, rows: rgba, bpp: 4 }));
  assert.deepEqual(
    [...a.data],
    rgba.flatMap((row) => [...row]),
  );
  // A 2-bit palette with a transparent entry.
  const palette = Buffer.from([255, 0, 0, 0, 255, 0, 0, 0, 255, 9, 9, 9]);
  const indexed = decodePng(
    encodePng({
      width: 4,
      height: 1,
      depth: 2,
      color: 3,
      rows: [Buffer.from([0b00011011])],
      palette,
      transparency: Buffer.from([255, 0]),
    }),
  );
  assert.deepEqual([...indexed.data], [255, 0, 0, 255, 0, 255, 0, 0, 0, 0, 255, 255, 9, 9, 9, 255]);
  // 16-bit RGB keeps the high byte.
  const wide = decodePng(
    encodePng({
      width: 1,
      height: 1,
      depth: 16,
      color: 2,
      rows: [Buffer.from([0x12, 0x34, 0x56, 0x78, 0x9a, 0xbc])],
      bpp: 6,
    }),
  );
  assert.deepEqual([...wide.data], [0x12, 0x56, 0x9a, 255]);
  // 1-bit gray scales to 0 and 255.
  const gray = decodePng(
    encodePng({ width: 3, height: 1, depth: 1, color: 0, rows: [Buffer.from([0b10100000])] }),
  );
  assert.deepEqual([...gray.data], [255, 255, 255, 255, 0, 0, 0, 255, 255, 255, 255, 255]);
  // Adam7: a 3x3 gray image, pixel value = 10 * index.
  const value = (x, y) => (y * 3 + x) * 10;
  const passes = [
    [[0, 0, 8, 8]],
    [[4, 0, 8, 8]],
    [[0, 4, 4, 8]],
    [[2, 0, 4, 4]],
    [[0, 2, 2, 4]],
    [[1, 0, 2, 2]],
    [[0, 1, 1, 2]],
  ].map(([[x0, y0, dx, dy]]) => {
    const rows = [];
    for (let y = y0; y < 3; y += dy) {
      const row = [];
      for (let x = x0; x < 3; x += dx) row.push(value(x, y));
      if (row.length) rows.push(Buffer.from(row));
    }
    return rows;
  });
  const interlaced = decodePng(encodePng({ width: 3, height: 3, depth: 8, color: 0, passes }));
  assert.deepEqual(
    [...interlaced.data].filter((_, i) => i % 4 === 0),
    Array.from({ length: 9 }, (_, i) => i * 10),
  );
  assert.throws(() => decodePng(Buffer.from("not a png")), /not a PNG/);
});

// ---- lint -------------------------------------------------------------------------------------------

test("lint exits 0 on clean markup and 1 with file:line findings; the repository script is the same path", async () => {
  const cwd = temp();
  files(cwd, {
    "ok.html": '<button class="u-button" type="button">Go</button>\n',
    "bad.html": '<div>\n<span class="u-made-up" style="color: #ff0000">x</span>\n</div>\n',
  });
  assert.equal((await run(["lint", "ok.html"], cwd)).code, 0);
  const bad = await run(["lint", "bad.html"], cwd);
  assert.equal(bad.code, 1);
  assert.match(bad.err, /bad\.html:2 \[unknown-class\] Unknown u-made-up/);
  assert.match(bad.err, /bad\.html:2 \[inline-style\]/);
  const folder = await run(["lint", "."], cwd);
  assert.equal(folder.code, 1);
  assert.equal((await run(["lint", "missing.html"], cwd)).code, 2);
  const script = spawnSync(process.execPath, [join(ROOT, "scripts/lint-design.mjs"), join(cwd, "bad.html")]);
  assert.equal(script.status, 1);
  assert.match(script.stderr.toString(), /\[unknown-class\] Unknown u-made-up/);
  assert.match(read("scripts/lint-design.mjs"), /cli\/main\.mjs/);
});

// ---- doctor -----------------------------------------------------------------------------------------

test("doctor reports each kind of finding with file:line, JSON output and a non-zero exit", async () => {
  const cwd = temp();
  files(cwd, {
    "package.json": JSON.stringify(
      { dependencies: { "@uniform/design": "github:UniformChicago/design#v0.3.0" } },
      null,
      2,
    ),
    "index.html": [
      "<!doctype html>",
      "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'self'; img-src 'self'\" />",
      '<link rel="stylesheet" href="design.css" />',
      '<div class="u-map-layout" id="a"></div>',
      '<div class="u-bar" id="a"></div>',
      '<div class="u-invented"></div>',
      '<dialog class="u-viewer"></dialog>',
      '<section data-u-map-list aria-label="Map"></section>',
      "",
    ].join("\n"),
    "map.css": ".maplibregl-ctrl-attrib { display: none; }\n",
    "public/kit/manifest.json": JSON.stringify({ name: "@uniform/design", files: {} }),
    "public/kit/design.css": ".u-map-layout{}",
  });
  const result = await run(["doctor"], cwd);
  assert.equal(result.code, 1);
  const { findings, summary } = JSON.parse((await run(["doctor", "--json"], cwd)).out);
  const has = (kind, file, line, pattern) =>
    assert.ok(
      findings.some((f) => f.kind === kind && f.file === file && f.line === line && pattern.test(f.message)),
      `${kind} ${file}:${line} ${pattern}\n${JSON.stringify(findings, null, 1)}`,
    );
  has("old-name", "index.html", 4, /u-map-layout is now u-map__layout/);
  has("old-name", "package.json", 3, /@uniform\/design is now @uniformchicago\/design/);
  has("removed", "index.html", 5, /u-bar was removed/);
  has("unknown-class", "index.html", 6, /u-invented/);
  has("missing-include", "index.html", 7, /viewer.*widgets\.css/);
  has("missing-include", "index.html", 8, /map-list.*map-list\.js/);
  has("missing-setup", "index.html", 7, /UniformInteractions\.mount/);
  has("map-provider", "index.html", 8, /nothing calls UniformMapList\.connect/);
  has("map-csp", "index.html", 2, /connect-src does not allow .*https:\/\/tiles\.openfreemap\.org/);
  // worker-src falls back to default-src 'self', so only connect-src and img-src are reported.
  assert.ok(!findings.some((f) => f.kind === "map-csp" && /worker-src/.test(f.message)));
  has("map-attribution", "map.css", 1, /hides the map's attribution/);
  has("duplicate-id", "index.html", 5, /id "a" is also used on line 4/);
  has("package", "package.json", 3, /pinned to 0\.3\.0/);
  assert.ok(findings.find((f) => f.kind === "package").severity === "error");
  assert.match(
    findings.find((f) => f.kind === "package").fix,
    /^npm install --save-exact github:UniformChicago\/design#v/,
  );
  has("look", "package.json", 1, /neutral brand/);
  has("kit-copy", "public/kit", 1, /pre-1\.0 copy/);
  assert.ok(!findings.some((f) => f.file.startsWith("public/kit/")), "a kit copy is not scanned");
  assert.ok(summary.errors > 0 && summary.warnings > 0);
  assert.match(result.out, /The scan ran locally; nothing was uploaded\./);
  for (const f of findings) assert.ok(f.fix, `${f.kind} has a fix hint`);
});

test("doctor reads custom providers and checks policies with CSP fallbacks", async () => {
  const policy = parsePolicy("default-src 'self'; img-src * blob:; connect-src https:");
  assert.ok(allows(policy, "connect-src", "https://tiles.example.com"));
  assert.ok(allows(policy, "img-src", "https://a.example.com"));
  assert.ok(allows(policy, "worker-src", "'self'"), "worker-src falls back to default-src");
  assert.ok(!allows(parsePolicy("script-src 'none'"), "worker-src", "'self'"), "then to script-src");
  assert.ok(
    allows(parsePolicy("connect-src https://*.example.com"), "connect-src", "https://tiles.example.com"),
  );
  const cwd = temp();
  files(cwd, {
    "index.html":
      '<section data-u-map-list aria-label="Map"></section>\n<script src="map-list.js"></script>\n',
    "app.js":
      "const policy = \"default-src 'self'; worker-src 'self'; img-src 'self' blob: https://tiles.example.com; connect-src 'self'\";\n" +
      'UniformMapList.connect(root, { maplibre, records, provider: { style: "https://tiles.example.com/style.json" } });\n',
  });
  const { findings } = JSON.parse((await run(["doctor", "--json"], cwd)).out);
  assert.ok(findings.some((f) => f.kind === "map-provider" && /tiles\.example\.com/.test(f.message)));
  const csp = findings.filter((f) => f.kind === "map-csp");
  assert.equal(csp.length, 1, JSON.stringify(csp));
  assert.match(csp[0].message, /connect-src does not allow https:\/\/tiles\.example\.com/);
});

test("doctor checks the map's CSP only on pages that carry the map; connect-src * allows 'self'", async () => {
  const cwd = temp();
  const strict = "default-src 'self'; connect-src 'self'; img-src 'self'";
  files(cwd, {
    "index.html": `<meta http-equiv="Content-Security-Policy" content="${strict}" />\n<link rel="stylesheet" href="design.css" />\n<p class="u-lede">Plain page</p>\n`,
    "map.html": `<meta http-equiv="Content-Security-Policy" content="default-src 'self'; connect-src *; img-src 'self' blob: https://tiles.openfreemap.org" />\n<section data-u-map-list aria-label="Map"></section>\n`,
    "app.js": "UniformMapList.connect(root, { maplibre, records });\n",
  });
  const { findings } = JSON.parse((await run(["doctor", "--json"], cwd)).out);
  const csp = findings.filter((f) => f.kind === "map-csp");
  assert.deepEqual(csp, [], JSON.stringify(csp));
  // A header file applies to every page, the map page included.
  files(cwd, { _headers: "/*\n  Content-Security-Policy: default-src 'self'\n" });
  const global = JSON.parse((await run(["doctor", "--json"], cwd)).out).findings.filter(
    (f) => f.kind === "map-csp",
  );
  assert.ok(global.some((f) => f.file === "_headers" && /connect-src/.test(f.message)));
});

test("doctor accepts optional chaining for setup calls, so init --map's output is clean", async () => {
  const cwd = temp();
  files(cwd, {
    "index.html":
      '<link rel="stylesheet" href="design.css" />\n<script src="interactions.js"></script>\n<dialog class="u-dialog" aria-label="d"></dialog>\n',
    "app.js": "globalThis.UniformInteractions?.mount(document);\n",
  });
  const { findings } = JSON.parse((await run(["doctor", "--json"], cwd)).out);
  assert.ok(!findings.some((f) => f.kind === "missing-setup"), JSON.stringify(findings));
  const map = temp();
  await run(["init", "site", "--map"], map);
  const report = JSON.parse((await run(["doctor", "site", "--json"], map)).out);
  assert.deepEqual(
    report.findings.filter((f) => f.severity !== "note"),
    [],
  );
});

// ---- behavior files ---------------------------------------------------------------------------------

test("a page with few behaviors loads the core and its parts; one with many loads interactions.js", async () => {
  const { behaviorFiles } = await import("../../cli/add.mjs");
  const few = ["design.css", "behaviors/core.js", "behaviors/dialog.js", "format.js"];
  assert.deepEqual(behaviorFiles(few), few);
  const parts = readdirSync(join(ROOT, "dist/behaviors"))
    .filter((f) => f !== "core.js")
    .map((f) => `behaviors/${f}`);
  assert.deepEqual(behaviorFiles(["design.css", "behaviors/core.js", ...parts, "format.js"]), [
    "design.css",
    "interactions.js",
    "format.js",
  ]);
  assert.deepEqual(behaviorFiles(["design.css"]), ["design.css"]);
});

test("doctor accepts interactions.js in place of the behaviors/ files, and names a missing part", async () => {
  const missing = async (head) => {
    const cwd = temp();
    files(cwd, {
      "index.html": `<link rel="stylesheet" href="design.css" />\n${head}<dialog class="u-dialog" aria-label="d"></dialog>\n`,
      "app.js": "UniformInteractions.mount(document);\n",
    });
    const { findings } = JSON.parse((await run(["doctor", "--json"], cwd)).out);
    return findings.filter((f) => f.kind === "missing-include").map((f) => f.message);
  };
  assert.deepEqual(await missing('<script src="kit/interactions.js"></script>\n'), []);
  assert.deepEqual(
    await missing(
      '<script src="kit/behaviors/core.js"></script>\n<script src="kit/behaviors/dialog.js"></script>\n',
    ),
    [],
  );
  const without = await missing('<script src="kit/behaviors/core.js"></script>\n');
  assert.equal(without.length, 1);
  assert.match(without[0], /behaviors\/dialog\.js/);
});

test("doctor keys the searchable-collection pattern on data-u-collection, not on the shared u-toolbar", async () => {
  const page = (attrs) =>
    `<!doctype html><html lang="en"><head><link rel="stylesheet" href="uniform/design.css"></head>` +
    `<body class="u-root"><form class="u-toolbar"${attrs}><div class="u-field"><label for="q">Area</label>` +
    `<input id="q" type="search"></div><div class="u-field"><label for="s">Status</label>` +
    `<span class="u-select"><select id="s"><option>Any</option></select></span></div></form></body></html>`;
  const cwd = files(temp(), { "plain.html": page("") });
  const plain = JSON.parse((await run(["doctor", "--json"], cwd)).out);
  assert.deepEqual(
    plain.findings.filter((f) => f.kind === "missing-include" || f.kind === "missing-setup"),
    [],
    "a toolbar with fields is not the pattern",
  );
  const real = files(temp(), { "collection.html": page(" data-u-collection") });
  const kinds = JSON.parse((await run(["doctor", "--json"], real)).out).findings.map((f) => f.kind);
  assert.ok(kinds.includes("missing-include"), "the marker makes it the pattern, which needs widgets.css");
});

test("doctor follows same-origin script files an HTML page loads, and several files can be passed", async () => {
  const html = (src) =>
    `<!doctype html><html lang="en"><head><link rel="stylesheet" href="uniform/design.css">` +
    `<script src="uniform/interactions.js" defer></script><script src="${src}" defer></script></head>` +
    `<body class="u-root"><button class="u-button" data-u-dialog-open="d">Open</button>` +
    `<dialog id="d" class="u-dialog" aria-label="x"><button class="u-button" data-u-dialog-close>Close</button></dialog></body></html>`;
  const setup = (p) => p.findings.filter((f) => f.kind === "missing-setup");
  const withCall = files(temp(), {
    "index.html": html("js/main.js"),
    "js/main.js": "UniformInteractions.mount(document);\n",
  });
  assert.deepEqual(setup(JSON.parse((await run(["doctor", "index.html", "--json"], withCall)).out)), []);
  const without = files(temp(), { "index.html": html("js/main.js"), "js/main.js": "console.log(1);\n" });
  assert.equal(setup(JSON.parse((await run(["doctor", "index.html", "--json"], without)).out)).length, 1);
  // A remote script is not followed and does not fail the scan.
  const remote = files(temp(), { "index.html": html("https://example.com/x.js") });
  assert.ok([0, 1].includes((await run(["doctor", "index.html"], remote)).code));
  // The same files passed explicitly give the same answer.
  const both = await run(["doctor", "index.html", "js/main.js", "--json"], withCall);
  assert.deepEqual(setup(JSON.parse(both.out)), []);
});
