// Local, offline compatibility checks. No registry access or arbitrary project rewrites.
import { createHash, randomUUID } from "node:crypto";
import { existsSync, lstatSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join, resolve, sep } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { migrationPlan } from "./migrations.mjs";

// Bumped, with a migration guide, whenever the set of wiring files changes: an older record then stops matching on purpose.
export const starterContract = 1;
export const wiringFiles = [
  "server/app.mjs",
  "server/server.mjs",
  "server/dev.mjs",
  "server/manage.mjs",
  "scripts/sync-design.mjs",
  "scripts/update.mjs",
];
const hash = (data) => createHash("sha256").update(data).digest("hex");
const json = (path) => JSON.parse(readFileSync(path, "utf8"));
function safePath(root, file) {
  const base = resolve(root);
  const path = resolve(base, file);
  if (!path.startsWith(base + sep)) throw Error(`Unsafe update path: ${file}`);
  let current = base;
  if (lstatSync(base).isSymbolicLink()) throw Error("Starter root must not be a symbolic link.");
  for (const segment of file.split("/")) {
    current = join(current, segment);
    // lstat, not existsSync: a dangling symbolic link does not "exist" but is still a link.
    const stat = lstatSync(current, { throwIfNoEntry: false });
    if (stat?.isSymbolicLink()) throw Error(`Symbolic links cannot be updated: ${file}`);
  }
  return path;
}
export function createStarterRecord(templateRoot, version) {
  return {
    format: 1,
    contract: starterContract,
    designVersion: version,
    files: Object.fromEntries(
      wiringFiles.map((file) => [file, hash(readFileSync(join(templateRoot, file)))]),
    ),
  };
}
function validateRecord(record) {
  if (
    record.format !== 1 ||
    record.contract !== starterContract ||
    Object.keys(record.files || {})
      .sort()
      .join() !== [...wiringFiles].sort().join() ||
    !Object.values(record.files).every((value) => /^[a-f0-9]{64}$/.test(value))
  )
    throw Error("Unsupported starter contract. Review the migration guide before updating.");
}
export function checkStarter({ root, packageRoot, nodeVersion = process.versions.node }) {
  const record = json(safePath(root, "uniform-starter.json"));
  validateRecord(record);
  const template = join(packageRoot, "starter");
  const candidate = json(join(template, "uniform-starter.json"));
  validateRecord(candidate);
  const installed = json(join(packageRoot, "package.json"));
  if (installed.name !== "@uniformchicago/design" || candidate.designVersion !== installed.version)
    throw Error("Installed package and starter metadata do not match.");
  const files = wiringFiles.map((file) => {
    const target = safePath(root, file);
    const proposed = readFileSync(join(template, file));
    if (hash(proposed) !== candidate.files[file])
      throw Error(`Installed template checksum mismatch: ${file}`);
    const local = existsSync(target) ? hash(readFileSync(target)) : null;
    return {
      file,
      status:
        local === candidate.files[file] ? "current" : local === record.files[file] ? "update" : "conflict",
    };
  });
  const database = safePath(root, ".data/inquiries.sqlite");
  let schema;
  if (existsSync(database)) {
    const db = new DatabaseSync(database, { readOnly: true });
    try {
      const plan = migrationPlan(db);
      schema = {
        current: plan.current,
        pending: plan.pending.map(({ version, name }) => ({ version, name })),
      };
    } finally {
      db.close();
    }
  } else schema = { current: 0, initializeOnFirstRun: true };
  const runtimeCompatible = Number(nodeVersion.split(".")[0]) >= 24;
  return {
    recordedVersion: record.designVersion,
    installedVersion: installed.version,
    contract: starterContract,
    runtimeCompatible,
    files,
    schema,
    ready:
      runtimeCompatible &&
      files.every(({ status }) => status === "current") &&
      record.designVersion === installed.version &&
      !schema.pending?.length,
    advisory:
      "Offline check only. Check dependency security advisories separately; this does not prove the app is vulnerability-free.",
  };
}
function atomicWrite(path, data) {
  mkdirSync(dirname(path), { recursive: true });
  const temporary = `${path}.${randomUUID()}.tmp`;
  writeFileSync(temporary, data, { mode: 0o600, flag: "wx" });
  renameSync(temporary, path);
}
export function updateStarter(options) {
  const report = checkStarter(options);
  if (!report.runtimeCompatible) throw Error("Node.js 24 or newer is required.");
  if (report.files.some(({ status }) => status === "conflict"))
    throw Error("Customized or missing wiring files need manual review. No files were changed.");
  if (
    report.files.every(({ status }) => status === "current") &&
    report.recordedVersion === report.installedVersion
  )
    return { ...report, changed: [], backup: null };
  const { root, packageRoot } = options;
  const backup = safePath(root, `.data/update-backups/${Date.now()}-${randomUUID()}`);
  mkdirSync(backup, { recursive: true, mode: 0o700 });
  const changed = report.files.filter(({ status }) => status === "update").map(({ file }) => file);
  // Save all preimages before the first replacement. Metadata is written last; a rerun
  // recognizes already-replaced files, making an interrupted apply resumable.
  for (const file of [...changed, "uniform-starter.json"])
    atomicWrite(join(backup, file), readFileSync(safePath(root, file)));
  for (const file of changed)
    atomicWrite(safePath(root, file), readFileSync(join(packageRoot, "starter", file)));
  atomicWrite(
    safePath(root, "uniform-starter.json"),
    readFileSync(join(packageRoot, "starter/uniform-starter.json")),
  );
  return { ...checkStarter(options), changed, backup };
}
