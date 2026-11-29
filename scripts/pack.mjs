#!/usr/bin/env node
// Packs the release once and proves it before anything is published.
//   node scripts/pack.mjs [--out <dir>] [--frozen]
//
// 1. `npm pack` runs once. That tarball is the release artifact; nothing is packed a second time.
// 2. The zip is built from the files inside that tarball, with sorted entries and a fixed timestamp.
// 3. The tarball is verified: only allowed paths, every `exports` target present, every file named in
//    dist/manifest.json present with the recorded hash, then installed into an empty project and every
//    `exports` entry imported from there.
// 4. SHA256SUMS covers the tarball and the zip.
//
// The three files are written to <dir> (default: out) only after verification passes. Re-running with
// identical artifacts leaves the files untouched; --frozen fails instead if an existing artifact differs.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { crc32, deflateRawSync, gunzipSync, inflateRawSync } from "node:zlib";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const sha256 = (buf) => createHash("sha256").update(buf).digest("hex");

// ---- tar -------------------------------------------------------------------------------------------

const field = (block, from, length) => {
  const raw = block.subarray(from, from + length);
  const end = raw.indexOf(0);
  return raw.subarray(0, end < 0 ? length : end).toString("utf8");
};

// Reads an uncompressed ustar/pax archive into [{ path, type, mode, data }]. Throws on a truncated archive.
export function readTar(buf) {
  const entries = [];
  let offset = 0;
  let pax = {};
  while (offset + 512 <= buf.length) {
    const block = buf.subarray(offset, offset + 512);
    if (block.every((byte) => byte === 0)) break;
    const size = parseInt(field(block, 124, 12).trim() || "0", 8);
    const type = String.fromCharCode(block[156] || 48);
    const start = offset + 512;
    if (start + size > buf.length) throw new Error("tar: truncated archive");
    const data = buf.subarray(start, start + size);
    offset = start + Math.ceil(size / 512) * 512;
    if (type === "x" || type === "g") {
      if (type === "x")
        for (const record of data.toString("utf8").split("\n")) {
          const match = record.match(/^\d+ ([^=]+)=(.*)$/);
          if (match) pax[match[1]] = match[2];
        }
      continue;
    }
    const prefix = field(block, 345, 155);
    const name = pax.path ?? (prefix ? `${prefix}/` : "") + field(block, 0, 100);
    pax = {};
    entries.push({ path: name, type, mode: parseInt(field(block, 100, 8).trim() || "0", 8), data });
  }
  return entries;
}

// ---- zip -------------------------------------------------------------------------------------------

const DOS_TIME = 0; // 00:00:00
const DOS_DATE = (0 << 9) | (1 << 5) | 1; // 1980-01-01, the earliest date a zip can record

const signed = (signature, rest) => {
  const head = Buffer.alloc(4);
  head.writeUInt32LE(signature, 0);
  return Buffer.concat([head, rest]);
};

// A zip with entries sorted by path, one fixed timestamp, fixed permissions and no extra fields, so the
// same files always give the same bytes (for one zlib version).
export function buildZip(files) {
  const sorted = [...files].sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
  const parts = [];
  const central = [];
  let offset = 0;
  for (const { path, data } of sorted) {
    const name = Buffer.from(path, "utf8");
    const deflated = deflateRawSync(data, { level: 9 });
    const stored = deflated.length >= data.length;
    const body = stored ? data : deflated;
    const crc = crc32(data);
    const local = Buffer.alloc(26);
    local.writeUInt16LE(20, 0); // version needed
    local.writeUInt16LE(0x0800, 2); // UTF-8 names
    local.writeUInt16LE(stored ? 0 : 8, 4);
    local.writeUInt16LE(DOS_TIME, 6);
    local.writeUInt16LE(DOS_DATE, 8);
    local.writeUInt32LE(crc, 10);
    local.writeUInt32LE(body.length, 14);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt16LE(name.length, 22);
    local.writeUInt16LE(0, 24);
    parts.push(signed(0x04034b50, local), name, body);
    const entry = Buffer.alloc(42);
    entry.writeUInt16LE((3 << 8) | 20, 0); // made by: Unix, 2.0
    local.copy(entry, 2, 0, 26);
    entry.writeUInt16LE(0, 28); // comment length
    entry.writeUInt16LE(0, 30); // disk number
    entry.writeUInt16LE(0, 32); // internal attributes
    entry.writeUInt32LE((0o100644 << 16) >>> 0, 34); // external attributes: regular file, rw-r--r--
    entry.writeUInt32LE(offset, 38);
    central.push(signed(0x02014b50, entry), name);
    offset += 30 + name.length + body.length;
  }
  const directory = Buffer.concat(central);
  const end = Buffer.alloc(18);
  end.writeUInt16LE(sorted.length, 4);
  end.writeUInt16LE(sorted.length, 6);
  end.writeUInt32LE(directory.length, 8);
  end.writeUInt32LE(offset, 12);
  return Buffer.concat([...parts, directory, signed(0x06054b50, end)]);
}

// Reads the zip back through its central directory, checking each entry's CRC. Returns [{ path, data }].
export function readZip(buf) {
  let end = buf.length - 22;
  while (end >= 0 && buf.readUInt32LE(end) !== 0x06054b50) end--;
  if (end < 0) throw new Error("zip: no end-of-central-directory record");
  const count = buf.readUInt16LE(end + 10);
  let at = buf.readUInt32LE(end + 16);
  const files = [];
  for (let i = 0; i < count; i++) {
    if (buf.readUInt32LE(at) !== 0x02014b50) throw new Error("zip: bad central directory");
    const method = buf.readUInt16LE(at + 10);
    const crc = buf.readUInt32LE(at + 16);
    const compressed = buf.readUInt32LE(at + 20);
    const size = buf.readUInt32LE(at + 24);
    const nameLength = buf.readUInt16LE(at + 28);
    const skip = buf.readUInt16LE(at + 30) + buf.readUInt16LE(at + 32);
    const local = buf.readUInt32LE(at + 42);
    const path = buf.subarray(at + 46, at + 46 + nameLength).toString("utf8");
    const dataStart = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    const raw = buf.subarray(dataStart, dataStart + compressed);
    const data = method === 0 ? raw : inflateRawSync(raw);
    if (data.length !== size || crc32(data) !== crc) throw new Error(`zip: ${path} is corrupt`);
    files.push({ path, data });
    at += 46 + nameLength + skip;
  }
  return files;
}

// ---- checks ----------------------------------------------------------------------------------------

// What a package may contain at its top level. Everything else (tests, scripts, docs, workflows, agent
// files) stays in the repository.
const TOP_LEVEL = new Set([
  "package.json",
  "README.md",
  "LICENSE",
  "LICENSE-BRAND",
  "NOTICE",
  "dist",
  "cli",
  "mcp",
  "skills",
  ".claude-plugin",
  "starter",
  "server",
]);
// Segments and names that never belong in a shipped file path, wherever they appear.
const DENIED_SEGMENT =
  /^(tests?|__tests__|fixtures?|locales?|specs?|docs|\.claude|\.github|\.git|worktrees?|node_modules|coverage|test-results|playwright-report|\.data|\.astro|update-backups|backups)$/i;
const DENIED_NAME =
  /(\.(test|spec)\.[cm]?[jt]s$|^\.env|^CLAUDE\.md$|\.log$|\.tgz$|\.zip$|\.sqlite(?:-.*)?$|^\.DS_Store$)/i;

// Problems with the list of paths in a tarball (relative to the package root, no "package/" prefix).
export function pathProblems(paths) {
  const problems = [];
  for (const path of paths) {
    const segments = path.split("/");
    if (!TOP_LEVEL.has(segments[0])) problems.push(`${path}: not an allowed top-level entry`);
    if (path.startsWith("/") || segments.includes("..")) problems.push(`${path}: escapes the package`);
    for (const segment of segments.slice(0, -1))
      if (DENIED_SEGMENT.test(segment)) problems.push(`${path}: directory "${segment}" is never shipped`);
    if (DENIED_NAME.test(segments.at(-1))) problems.push(`${path}: file name is never shipped`);
    if (/^starter\/(dist|public\/uniform)\//.test(path))
      problems.push(`${path}: generated starter assets are never shipped`);
  }
  for (const required of ["package.json", "README.md", "LICENSE", "LICENSE-BRAND", "NOTICE"])
    if (!paths.includes(required)) problems.push(`${required}: missing`);
  return problems;
}

// Every string target in an `exports` map, with the entry that names it.
export function exportTargets(exportsMap) {
  const targets = [];
  const walk = (value, key) => {
    if (typeof value === "string") targets.push({ key, target: value });
    else if (value && typeof value === "object") for (const inner of Object.values(value)) walk(inner, key);
  };
  for (const [key, value] of Object.entries(exportsMap)) walk(value, key);
  return targets;
}

// Problems with `exports` against the files present: each target exists; a `*` pattern matches something.
export function exportProblems(exportsMap, paths) {
  const set = new Set(paths);
  const problems = [];
  for (const { key, target } of exportTargets(exportsMap)) {
    if (!target.startsWith("./")) {
      problems.push(`exports "${key}": target ${target} does not start with ./`);
      continue;
    }
    const path = target.slice(2);
    if (path.includes("*")) {
      const [head, tail] = path.split("*");
      if (!paths.some((p) => p.startsWith(head) && p.endsWith(tail) && p.length > head.length + tail.length))
        problems.push(`exports "${key}": no file matches ${target}`);
    } else if (!set.has(path)) problems.push(`exports "${key}": ${target} is not in the tarball`);
  }
  return problems;
}

// ---- verification ----------------------------------------------------------------------------------

const run = (command, args, options = {}) =>
  execFileSync(command, args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], ...options });

// The probe runs inside the clean project, so it resolves the package the way an adopter's code does.
const PROBE = `
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
const NAME = process.argv[2];
const exportsMap = JSON.parse(readFileSync(new URL("./node_modules/" + NAME + "/package.json", import.meta.url), "utf8")).exports;
const samples = ["design.embed.css", "fonts/public-sans-latin-400-normal.woff2"];
const specs = [
  ...Object.keys(exportsMap).filter((key) => !key.includes("*")).map((key) => NAME + key.slice(1)),
  ...samples.map((sample) => NAME + "/" + sample),
];
const results = [];
for (const spec of [...new Set(specs)]) {
  const result = { spec };
  try {
    const url = import.meta.resolve(spec);
    const file = fileURLToPath(url);
    const body = readFileSync(file);
    result.bytes = body.length;
    if (/\\.m?js$/.test(file)) result.exports = Object.keys(await import(spec)).length;
    else if (file.endsWith(".json")) JSON.parse(body.toString("utf8"));
  } catch (error) {
    result.error = String(error && error.message || error);
  }
  results.push(result);
}
console.log(JSON.stringify(results));
`;

// Unpacks nothing by hand: installs the tarball with npm into an empty project and imports every entry.
function installProbe(tarball, pkg, work) {
  const project = join(work, "project");
  mkdirSync(project, { recursive: true });
  writeFileSync(
    join(project, "package.json"),
    '{ "name": "pack-probe", "private": true, "type": "module" }\n',
  );
  run(
    "npm",
    [
      "install",
      resolve(tarball),
      "--offline",
      "--ignore-scripts",
      "--no-audit",
      "--no-fund",
      "--no-package-lock",
      "--loglevel=error",
    ],
    { cwd: project, env: { ...process.env, npm_config_cache: join(work, "npm-cache") } },
  );
  const problems = [];
  const installed = JSON.parse(readFileSync(join(project, "node_modules", pkg.name, "package.json"), "utf8"));
  if (installed.version !== pkg.version)
    problems.push(`installed version ${installed.version} != ${pkg.version}`);
  writeFileSync(join(project, "probe.mjs"), PROBE);
  const results = JSON.parse(run("node", ["probe.mjs", pkg.name], { cwd: project }).trim());
  for (const result of results) {
    if (result.error) problems.push(`import ${result.spec}: ${result.error}`);
    else if (!result.bytes) problems.push(`import ${result.spec}: empty file`);
  }
  return { problems, imported: results.length, project };
}

// Everything that must hold before the artifacts are written. Returns { problems, imported, files }.
export function verifyTarball(tarball, pkg, work) {
  const entries = readTar(gunzipSync(readFileSync(tarball)));
  const problems = [];
  const files = new Map();
  for (const entry of entries) {
    if (entry.type !== "0" && entry.type !== "5") problems.push(`${entry.path}: not a regular file`);
    if (entry.type === "0") files.set(entry.path.replace(/^package\//, ""), entry.data);
  }
  const paths = [...files.keys()];
  problems.push(...pathProblems(paths));
  const packed = JSON.parse(files.get("package.json")?.toString("utf8") ?? "{}");
  if (packed.name !== pkg.name || packed.version !== pkg.version)
    problems.push(`package.json in the tarball is ${packed.name}@${packed.version}`);
  problems.push(...exportProblems(packed.exports ?? {}, paths));
  // dist/manifest.json lists every other dist file with its hash; the tarball must agree with it.
  const manifest = JSON.parse(files.get("dist/manifest.json")?.toString("utf8") ?? '{"files":{}}').files;
  for (const [path, hash] of Object.entries(manifest)) {
    const data = files.get(`dist/${path}`);
    if (!data) problems.push(`dist/${path}: listed in manifest.json but not in the tarball`);
    else if (sha256(data) !== hash) problems.push(`dist/${path}: differs from manifest.json`);
  }
  for (const path of paths)
    if (path.startsWith("dist/") && path !== "dist/manifest.json" && !(path.slice(5) in manifest))
      problems.push(`${path}: in the tarball but not in manifest.json`);
  const install = installProbe(tarball, pkg, work);
  problems.push(...install.problems);
  return { problems, imported: install.imported, files };
}

// ---- release ---------------------------------------------------------------------------------------

export const sha256sums = (artifacts) =>
  [...artifacts]
    .sort((a, b) => (a.name < b.name ? -1 : 1))
    .map(({ name, data }) => `${sha256(data)}  ${name}\n`)
    .join("");

// Writes a file only if its bytes differ. Returns "created", "unchanged" or "replaced".
function writeIfChanged(path, data, frozen) {
  if (existsSync(path)) {
    if (readFileSync(path).equals(data)) return "unchanged";
    if (frozen) throw new Error(`${path} exists and differs from what this commit packs (--frozen)`);
    writeFileSync(path, data);
    return "replaced";
  }
  writeFileSync(path, data);
  return "created";
}

// Packs, builds the zip, verifies, and writes the three release files. Returns a summary.
export function packRelease({
  root = ROOT,
  outDir = join(root, "out"),
  frozen = false,
  log = () => {},
} = {}) {
  const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
  const work = mkdtempSync(join(tmpdir(), "uniform-pack-"));
  try {
    const packDir = join(work, "pack");
    mkdirSync(packDir);
    const [info] = JSON.parse(
      run("npm", ["pack", "--json", "--ignore-scripts", "--pack-destination", packDir], { cwd: root }),
    );
    const tarballName = basename(info.filename);
    const tarballPath = join(packDir, tarballName);
    const tarball = readFileSync(tarballPath);
    log(`packed ${tarballName} (${info.entryCount} files)`);

    const entries = readTar(gunzipSync(tarball)).filter((entry) => entry.type === "0");
    const folder = `${pkg.name.replace(/^@/, "").replace("/", "-")}-${pkg.version}`;
    const zipName = `${folder}.zip`;
    const zip = buildZip(
      entries.map((e) => ({ path: `${folder}/${e.path.replace(/^package\//, "")}`, data: e.data })),
    );

    const verified = verifyTarball(tarballPath, pkg, work);
    // The zip must hold exactly the files the tarball does.
    const zipped = new Map(readZip(zip).map((f) => [f.path.slice(folder.length + 1), f.data]));
    if (zipped.size !== verified.files.size)
      verified.problems.push("zip and tarball hold different file counts");
    for (const [path, data] of verified.files)
      if (!zipped.get(path)?.equals(data)) verified.problems.push(`${path}: zip differs from tarball`);
    if (verified.problems.length) {
      throw new Error(`release verification failed:\n  ${verified.problems.join("\n  ")}`);
    }
    log(`verified: ${verified.files.size} files, clean install, ${verified.imported} entries imported`);

    const artifacts = [
      { name: tarballName, data: tarball },
      { name: zipName, data: zip },
    ];
    const sums = Buffer.from(sha256sums(artifacts));
    mkdirSync(outDir, { recursive: true });
    const outcome = {};
    for (const { name, data } of [...artifacts, { name: "SHA256SUMS", data: sums }]) {
      outcome[name] = writeIfChanged(join(outDir, name), data, frozen);
      log(`${outcome[name].padEnd(9)} ${join(outDir, name)}`);
    }
    return { tarballName, zipName, sums: sums.toString("utf8"), outcome, files: verified.files.size };
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const args = process.argv.slice(2);
  const at = args.indexOf("--out");
  const outDir = resolve(at >= 0 ? args[at + 1] : join(ROOT, "out"));
  try {
    const result = packRelease({ outDir, frozen: args.includes("--frozen"), log: (m) => console.log(m) });
    console.log(`\n${result.sums.trimEnd()}`);
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
