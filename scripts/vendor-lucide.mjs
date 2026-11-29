#!/usr/bin/env node
// Vendors the Lucide icons listed in vendor/lucide/manifest.json from the pinned lucide-static tarball.
//   node scripts/vendor-lucide.mjs           fetch (npm pack, in a scratch directory), verify, copy, record hashes
//   node scripts/vendor-lucide.mjs --verify  re-hash the committed files against vendor/lucide/provenance.json
// lucide-static is never a dependency: the tarball is read once here and only its files are kept.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  mkdtempSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
  copyFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const DIR = join(ROOT, "vendor/lucide");
const VERSION = "1.55.0";
const INTEGRITY =
  "sha512-h18lunTFsIJWnY0FMRPjXeO9KcAtNi7fDqtqgWHOFbssfgUWsctn/pA7bpiyrd4g1DuBOJ24CsRnPfkYblwm/A==";
const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");

// Problems found when the committed files are re-hashed against provenance.json (an empty list is a pass).
export function verifyVendored(dir = DIR) {
  const provenance = JSON.parse(readFileSync(join(dir, "provenance.json"), "utf8"));
  const problems = [];
  for (const [name, hash] of Object.entries(provenance.files)) {
    let actual;
    try {
      actual = sha256(readFileSync(join(dir, name)));
    } catch {
      problems.push(`${name}: missing`);
      continue;
    }
    if (actual !== hash) problems.push(`${name}: hash differs from provenance.json`);
  }
  for (const f of readdirSync(join(dir, "icons")).map((f) => `icons/${f}`))
    if (!(f in provenance.files)) problems.push(`${f}: not in provenance.json`);
  return problems;
}

function vendor() {
  const scratch = mkdtempSync(join(tmpdir(), "lucide-"));
  try {
    const packed = execFileSync("npm", ["pack", `lucide-static@${VERSION}`, "--silent"], {
      cwd: scratch,
      encoding: "utf8",
    }).trim();
    const tarball = readFileSync(join(scratch, packed));
    const integrity = "sha512-" + createHash("sha512").update(tarball).digest("base64");
    if (integrity !== INTEGRITY)
      throw new Error(`lucide-static@${VERSION}: integrity ${integrity} != pinned`);
    execFileSync("tar", ["xzf", packed], { cwd: scratch });
    const pkg = join(scratch, "package");
    const manifest = JSON.parse(readFileSync(join(DIR, "manifest.json"), "utf8"));
    rmSync(join(DIR, "icons"), { recursive: true, force: true });
    mkdirSync(join(DIR, "icons"), { recursive: true });
    const upstreamTags = JSON.parse(readFileSync(join(pkg, "tags.json"), "utf8"));
    const tags = {};
    for (const { name } of manifest.icons) {
      copyFileSync(join(pkg, "icons", `${name}.svg`), join(DIR, "icons", `${name}.svg`));
      tags[name] = upstreamTags[name] ?? [];
    }
    // Every icon name upstream, so the kit's own names can be checked for collisions against all of Lucide.
    const names = readdirSync(join(pkg, "icons"))
      .filter((f) => f.endsWith(".svg"))
      .map((f) => f.slice(0, -4))
      .sort();
    writeFileSync(join(DIR, "names.json"), JSON.stringify(names) + "\n");
    copyFileSync(join(pkg, "LICENSE"), join(DIR, "LICENSE.txt"));
    writeFileSync(join(DIR, "tags.json"), JSON.stringify(tags, null, 2) + "\n");
    const files = {};
    for (const f of [
      "LICENSE.txt",
      "tags.json",
      "names.json",
      ...manifest.icons.map(({ name }) => `icons/${name}.svg`),
    ])
      files[f] = sha256(readFileSync(join(DIR, f)));
    const provenance = {
      package: "lucide-static",
      version: VERSION,
      license: "ISC; some icons MIT (derived from Feather). See LICENSE.txt.",
      tarball: `https://registry.npmjs.org/lucide-static/-/lucide-static-${VERSION}.tgz`,
      integrity,
      note: "icons/ are byte-for-byte upstream. tags.json is the upstream tags.json reduced to the icons in manifest.json. names.json lists every icon name in the upstream package.",
      files,
    };
    writeFileSync(join(DIR, "provenance.json"), JSON.stringify(provenance, null, 2) + "\n");
    console.log(`Vendored ${manifest.icons.length} icons from lucide-static@${VERSION}.`);
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes("--verify")) {
    const problems = verifyVendored();
    if (problems.length) {
      console.error(problems.map((p) => `  x ${p}`).join("\n"));
      process.exit(1);
    }
    console.log("vendor/lucide matches provenance.json.");
  } else vendor();
}
