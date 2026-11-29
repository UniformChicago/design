import { test } from "node:test";
import assert from "node:assert/strict";
import {
  cpSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
  mkdirSync,
  symlinkSync,
  existsSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";
import { checkStarter, updateStarter, createStarterRecord } from "../../server/starter-updates.mjs";
import { applyMigrations, migrations } from "../../server/migrations.mjs";
const source = fileURLToPath(new URL("../../starter", import.meta.url));
const save = (path, value) => writeFileSync(path, JSON.stringify(value, null, 2) + "\n");
function fixture(t) {
  const directory = mkdtempSync(join(tmpdir(), "uniform-upgrade-"));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const root = join(directory, "app"),
    packageRoot = join(directory, "package");
  cpSync(source, root, { recursive: true });
  mkdirSync(packageRoot);
  cpSync(source, join(packageRoot, "starter"), { recursive: true });
  save(join(root, "uniform-starter.json"), createStarterRecord(root, "1.0.0"));
  const template = join(packageRoot, "starter");
  const revised =
    readFileSync(join(template, "server/server.mjs"), "utf8") + "\n// Updated request protection.\n";
  writeFileSync(join(template, "server/server.mjs"), revised);
  save(join(template, "uniform-starter.json"), createStarterRecord(template, "1.0.1"));
  save(join(packageRoot, "package.json"), { name: "@uniformchicago/design", version: "1.0.1" });
  return { root, packageRoot, template, directory };
}
test("source starter metadata matches shipped wiring and package version", () => {
  const pkg = JSON.parse(readFileSync(new URL("../../package.json", import.meta.url)));
  assert.deepEqual(
    JSON.parse(readFileSync(join(source, "uniform-starter.json"))),
    createStarterRecord(source, pkg.version),
  );
});
test("offline check previews an upgrade without creating data or changing customized pages", (t) => {
  const options = fixture(t);
  writeFileSync(join(options.root, "src/pages/index.astro"), "My own homepage");
  const before = readFileSync(join(options.root, "server/server.mjs"));
  const report = checkStarter(options);
  assert.equal(report.ready, false);
  assert.equal(report.files.filter((f) => f.status === "update").length, 1);
  assert.equal(report.schema.initializeOnFirstRun, true);
  assert.equal(existsSync(join(options.root, ".data")), false);
  assert.deepEqual(readFileSync(join(options.root, "server/server.mjs")), before);
});
test("apply preserves custom pages, stores preimages, and repeating it is a no-op", (t) => {
  const options = fixture(t);
  const page = join(options.root, "src/pages/index.astro");
  writeFileSync(page, "My own homepage");
  const before = readFileSync(join(options.root, "server/server.mjs"));
  const result = updateStarter(options);
  assert.equal(result.ready, true);
  assert.deepEqual(result.changed, ["server/server.mjs"]);
  assert.deepEqual(readFileSync(join(result.backup, "server/server.mjs")), before);
  assert.equal(readFileSync(page, "utf8"), "My own homepage");
  assert.deepEqual(updateStarter(options).changed, []);
  assert.equal(updateStarter(options).backup, null);
});
test("customized or deleted wiring blocks the whole apply before any replacements", (t) => {
  const options = fixture(t);
  const target = join(options.root, "server/app.mjs");
  writeFileSync(target, "custom security configuration");
  const before = readFileSync(join(options.root, "server/server.mjs"));
  assert.throws(() => updateStarter(options), /manual review/);
  assert.deepEqual(readFileSync(join(options.root, "server/server.mjs")), before);
  assert.equal(existsSync(join(options.root, ".data")), false);
  rmSync(target);
  assert.equal(checkStarter(options).files.find((f) => f.file === "server/app.mjs").status, "conflict");
});
test("an interrupted replacement resumes when some files already equal the new template", (t) => {
  const options = fixture(t);
  cpSync(join(options.template, "server/server.mjs"), join(options.root, "server/server.mjs"));
  const result = updateStarter(options);
  assert.equal(result.ready, true);
  assert.equal(result.recordedVersion, "1.0.1");
  assert.ok(existsSync(join(result.backup, "uniform-starter.json")));
});
test("unknown contracts, unsupported Node, tampered templates and symlinks are refused", (t) => {
  const options = fixture(t);
  assert.throws(() => updateStarter({ ...options, nodeVersion: "22.0.0" }), /Node.js/);
  const path = join(options.root, "uniform-starter.json");
  const original = readFileSync(path);
  save(path, { ...JSON.parse(original), contract: 99 });
  assert.throws(() => checkStarter(options), /Unsupported/);
  writeFileSync(path, original);
  const target = join(options.root, "server/server.mjs");
  rmSync(target);
  symlinkSync(join(options.template, "server/server.mjs"), target);
  assert.throws(() => updateStarter(options), /Symbolic/);
  rmSync(target);
  cpSync(join(source, "server/server.mjs"), target);
  writeFileSync(join(options.template, "server/server.mjs"), "tampered");
  assert.throws(() => updateStarter(options), /checksum mismatch/);
});
test("read-only check refuses a newer database and never rewrites saved data", (t) => {
  const options = fixture(t);
  mkdirSync(join(options.root, ".data"));
  const path = join(options.root, ".data/inquiries.sqlite");
  const db = new DatabaseSync(path);
  applyMigrations(db, {
    steps: [...migrations, { version: 2, name: "future", sql: "CREATE TABLE future (id TEXT)" }],
  });
  db.prepare("INSERT INTO settings VALUES ('custom','preserved')").run();
  db.close();
  const before = readFileSync(path);
  assert.throws(() => checkStarter(options), /newer/);
  assert.deepEqual(readFileSync(path), before);
});
