import { test } from "node:test";
import { gunzipSync } from "node:zlib";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, utimesSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  buildZip,
  exportProblems,
  packRelease,
  pathProblems,
  readTar,
  readZip,
  sha256sums,
} from "../../scripts/pack.mjs";
import { cdnManifest } from "../../build/cdn.mjs";

const root = new URL("../../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");
const pkg = JSON.parse(read("package.json"));

const tarEntry = (name, body, type = "0") => {
  const header = Buffer.alloc(512);
  header.write(name, 0);
  header.write("0000644\0", 100);
  header.write(body.length.toString(8).padStart(11, "0") + "\0", 124);
  header.write(type, 156);
  const pad = Buffer.alloc((512 - (body.length % 512)) % 512);
  return Buffer.concat([header, body, pad]);
};

test("readTar reads names, types and contents", () => {
  const tar = Buffer.concat([tarEntry("package/a.txt", Buffer.from("hello")), Buffer.alloc(1024)]);
  const [entry] = readTar(tar);
  assert.equal(entry.path, "package/a.txt");
  assert.equal(entry.data.toString(), "hello");
  assert.throws(() => readTar(tar.subarray(0, 514)), /truncated/);
});

test("the zip is deterministic, sorted, and reads back byte for byte", () => {
  const files = [
    { path: "z/b.txt", data: Buffer.from("b".repeat(1000)) },
    { path: "z/a.txt", data: Buffer.from("a") },
    { path: "z/empty", data: Buffer.alloc(0) },
  ];
  const zip = buildZip(files);
  assert.ok(zip.equals(buildZip([...files].reverse())));
  const back = readZip(zip);
  assert.deepEqual(
    back.map((f) => f.path),
    ["z/a.txt", "z/b.txt", "z/empty"],
  );
  for (const f of back) assert.ok(f.data.equals(files.find((x) => x.path === f.path).data));
  const damaged = Buffer.from(zip);
  damaged[37] ^= 0xff;
  assert.throws(() => readZip(damaged));
});

test("sha256sums lists sorted name and hash pairs", () => {
  const out = sha256sums([
    { name: "b.zip", data: Buffer.from("2") },
    { name: "a.tgz", data: Buffer.from("1") },
  ]);
  const hash = (x) => createHash("sha256").update(x).digest("hex");
  assert.equal(out, `${hash("1")}  a.tgz\n${hash("2")}  b.zip\n`);
});

test("path checks reject tests, fixtures, locales, worktrees, internal docs and stray top-level files", () => {
  const base = ["package.json", "README.md", "LICENSE", "LICENSE-BRAND", "NOTICE", "dist/design.css"];
  assert.deepEqual(pathProblems(base), []);
  for (const bad of [
    "tests/unit/x.test.mjs",
    "dist/tests/a.js",
    "dist/fixtures/a.css",
    "dist/locales/de.json",
    ".claude/worktrees/x/a",
    "docs/adr/0001.md",
    "CLAUDE.md",
    "AGENTS.md",
    "dist/a.spec.mjs",
    "dist/.env",
    "dist/x/../../etc",
    "starter/.data/inquiries.sqlite",
    "starter/.astro/types.d.ts",
    "starter/dist/index.html",
    "starter/public/uniform/design.css",
    "starter/update-backups/server.mjs",
    "server/private.sqlite-wal",
  ])
    assert.ok(pathProblems([...base, bad]).length > 0, bad);
  assert.ok(pathProblems(base.slice(1)).some((p) => /package\.json: missing/.test(p)));
});

test("export checks find missing targets and unmatched patterns", () => {
  const paths = ["dist/a.css", "dist/b.js"];
  const map = {
    "./a.css": "./dist/a.css",
    "./b": { types: "./dist/b.d.ts", default: "./dist/b.js" },
    "./*": "./dist/*",
  };
  assert.deepEqual(exportProblems(map, paths), ['exports "./b": ./dist/b.d.ts is not in the tarball']);
  assert.equal(exportProblems({ "./*": "./nothing/*" }, paths).length, 1);
  assert.equal(exportProblems({ ".": "dist/a.css" }, paths).length, 1);
});

test("every target in the package's exports map exists in shipped assets or optional Node modules", () => {
  const dist = [...Object.keys(JSON.parse(read("dist/manifest.json")).files), "manifest.json"].map(
    (p) => `dist/${p}`,
  );
  const nodeFiles = ["local-forms.mjs", "messages.mjs", "starter-updates.mjs"].map((p) => `server/${p}`);
  for (const path of nodeFiles) assert.ok(existsSync(new URL(path, root)), path);
  assert.deepEqual(exportProblems(pkg.exports, [...dist, ...nodeFiles]), []);
});

test("dist/cdn.json holds a jsDelivr URL and a matching sha384 for every public stylesheet and script", () => {
  const cdn = JSON.parse(read("dist/cdn.json"));
  assert.equal(cdn.version, pkg.version);
  assert.equal(cdn.base, `https://cdn.jsdelivr.net/npm/${pkg.name}@${pkg.version}/dist/`);
  for (const f of [
    "design.css",
    "design.embed.css",
    "tokens.css",
    "vars.css",
    "fonts.css",
    "interactions.js",
    "tokens.js",
  ])
    assert.ok(cdn.files[f], f);
  for (const [file, entry] of Object.entries(cdn.files)) {
    const bytes = readFileSync(new URL(`dist/${file}`, root));
    const hash = "sha384-" + createHash("sha384").update(bytes).digest("base64");
    assert.equal(entry.integrity, hash, file);
    assert.equal(entry.url, cdn.base + file);
    assert.ok(
      entry.html.includes(`integrity="${hash}"`) && entry.html.includes('crossorigin="anonymous"'),
      file,
    );
    assert.match(entry.html, entry.type === "stylesheet" ? /^<link rel="stylesheet"/ : /^<script/);
  }
  assert.equal(cdn.files["tokens.js"].type, "module");
  assert.equal(cdn.files["interactions.js"].type, "script");
  // Top-level files plus the per-behavior scripts in behaviors/; nothing else from a subfolder.
  assert.ok(!cdn.files["lint.mjs"]);
  assert.deepEqual(
    Object.keys(cdn.files).filter((f) => f.includes("/") && !/^behaviors\/[a-z][a-z0-9-]*\.js$/.test(f)),
    [],
  );
  for (const f of ["behaviors/core.js", "behaviors/dialog.js", "behaviors/table.js"])
    assert.equal(cdn.files[f]?.type, "script", f);
  const files = new Map([["x.css", Buffer.from("a{}")]]);
  assert.deepEqual(cdnManifest(pkg, files), cdnManifest(pkg, files));
});

test("docs/distribution.md shows the exact fonts.css, and the README links the three guides", () => {
  const css = read("dist/fonts.css").split("\n").slice(1).join("\n").trim();
  const block = read("docs/distribution.md")
    .split("<!-- fonts.css:start -->")[1]
    .split("<!-- fonts.css:end -->")[0];
  assert.equal(
    block
      .trim()
      .replace(/^```css\n/, "")
      .replace(/\n```$/, ""),
    css,
    "regenerate the snippet from dist/fonts.css",
  );
  assert.match(css, /font-display: swap/);
  assert.match(css, /Public Sans Fallback/);
  assert.match(css, /IBM Plex Mono Fallback/);
  const readme = read("README.md");
  for (const doc of ["distribution", "tokens-only", "embed"])
    assert.ok(readme.includes(`docs/${doc}.md`), doc);
});

test("the release workflow packs with the script, attests the files and updates assets by tag", () => {
  const yml = read(".github/workflows/release.yml");
  assert.match(yml, /node scripts\/pack\.mjs --out out/);
  assert.match(yml, /attest-build-provenance@[0-9a-f]{40}/);
  assert.match(yml, /out\/\*\.zip/);
  assert.match(yml, /--clobber/);
  assert.doesNotMatch(yml, /npm publish/);
  for (const use of yml.matchAll(/uses: (\S+)/g)) assert.match(use[1], /@[0-9a-f]{40}$/);
});

test("packing is repeatable: identical files twice, and an existing identical release is left alone", () => {
  const a = mkdtempSync(join(tmpdir(), "uniform-pack-test-"));
  const b = mkdtempSync(join(tmpdir(), "uniform-pack-test-"));
  try {
    const first = packRelease({ outDir: a });
    assert.deepEqual(Object.values(first.outcome), ["created", "created", "created"]);
    const shipped = readTar(gunzipSync(readFileSync(join(a, first.tarballName))));
    assert.ok(shipped.some((f) => f.path === "package/dist/agent-contract.md"));
    assert.ok(!shipped.some((f) => /(?:^|\/)AGENTS\.md$/.test(f.path)));
    assert.ok(!shipped.some((f) => f.path === "package/dist/catalog.js"));
    const old = new Date(2020, 0, 1);
    const zip = join(a, first.zipName);
    utimesSync(zip, old, old);
    const again = packRelease({ outDir: a, frozen: true });
    assert.deepEqual(Object.values(again.outcome), ["unchanged", "unchanged", "unchanged"]);
    assert.equal(statSync(zip).mtimeMs, old.getTime());
    packRelease({ outDir: b });
    for (const name of [first.tarballName, first.zipName, "SHA256SUMS"])
      assert.ok(readFileSync(join(a, name)).equals(readFileSync(join(b, name))), name);
    assert.ok(first.files > 100 && existsSync(join(a, "SHA256SUMS")));
  } finally {
    rmSync(a, { recursive: true, force: true });
    rmSync(b, { recursive: true, force: true });
  }
});
