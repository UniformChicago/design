#!/usr/bin/env node
// Dev-time only: a maintainer runs this against a private folder of source media. It is never part
// of the build or CI. It writes small web assets into site/media/<property>/ (the docs site copies
// that folder; the npm package does not ship it).
//
//   node scripts/import-media.mjs <source-dir> [--dry-run]
//
// Photos become WebP at 480, 960 and 1600 px wide (panoramas also 2048) plus a 960 px JPG fallback.
// Widths wider than the source are skipped. Tour clips are copied as the 720p web files, never the
// masters. Floor plans are SVG: colors must come from tokens or currentColor, anything else is
// recolored to currentColor. Needs `cwebp` and macOS `sips`.
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, extname, join, resolve } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname;
const OUT = join(ROOT, "site/media");
const WIDTHS = [480, 960, 1600];
const PANO_EXTRA = 2048;
const WEBP_QUALITY = 60;
const JPG_QUALITY = 45;
const CWEBP = existsSync("/opt/homebrew/bin/cwebp") ? "/opt/homebrew/bin/cwebp" : "cwebp";

const args = process.argv.slice(2);
const dry = args.includes("--dry-run");
const srcArg = args.find((a) => !a.startsWith("--"));
if (!srcArg) {
  console.error("usage: node scripts/import-media.mjs <source-dir> [--dry-run]");
  process.exit(2);
}
const SRC = resolve(srcArg);
const manifest = JSON.parse(readFileSync(join(SRC, "manifest.json"), "utf8"));

const tokens = JSON.parse(readFileSync(join(ROOT, "tokens/tokens.json"), "utf8"));
const allowed = new Set(Object.values(tokens.color).map((c) => c.value.toLowerCase()));

const sourceWidth = (file) =>
  Number(/pixelWidth: (\d+)/.exec(execFileSync("sips", ["-g", "pixelWidth", file], { encoding: "utf8" }))[1]);

let count = 0;

function writeImageSet(relFile, kind) {
  const from = join(SRC, relFile);
  const dir = join(OUT, dirname(relFile));
  const stem = basename(relFile, extname(relFile));
  const natural = sourceWidth(from);
  const widths = [...WIDTHS, ...(kind === "pano" ? [PANO_EXTRA] : [])].filter((w) => w <= natural);
  if (!widths.length) widths.push(natural);
  if (dry) return console.log(`image ${relFile} -> ${widths.join("/")}`);
  mkdirSync(dir, { recursive: true });
  for (const w of widths) {
    const to = join(dir, `${stem}-${w}.webp`);
    execFileSync(CWEBP, [
      "-quiet",
      "-q",
      String(WEBP_QUALITY),
      "-m",
      "6",
      "-resize",
      String(w),
      "0",
      from,
      "-o",
      to,
    ]);
    count++;
  }
  const fallback = join(dir, `${stem}-960.jpg`);
  execFileSync(
    "sips",
    [
      "-s",
      "format",
      "jpeg",
      "-s",
      "formatOptions",
      String(JPG_QUALITY),
      "-Z",
      String(Math.min(960, natural)),
      from,
      "--out",
      fallback,
    ],
    { stdio: "ignore" },
  );
  count++;
}

function image(entry) {
  writeImageSet(entry.file, entry.kind);
  const ext = extname(entry.file);
  const lightRel = entry.lightFile || `${entry.file.slice(0, -ext.length)}-light${ext}`;
  if (existsSync(join(SRC, lightRel))) writeImageSet(lightRel, entry.kind);
}

function plan(entry) {
  const svg = readFileSync(join(SRC, entry.file), "utf8");
  const clean = svg.replace(/(fill|stroke|stop-color)="(#[0-9a-fA-F]{3,8})"/g, (m, attr, hex) =>
    allowed.has(hex.toLowerCase()) ? m : `${attr}="currentColor"`,
  );
  if (dry) return console.log(`plan ${entry.file}${clean === svg ? "" : " (recolored)"}`);
  mkdirSync(join(OUT, dirname(entry.file)), { recursive: true });
  writeFileSync(join(OUT, entry.file), clean);
  count++;
}

function video(entry) {
  // The manifest points at the master; ship the web-ready 720p copy under the same name.
  const rel = entry.file.replace("/tour/", "/tour-720p/");
  if (dry) return console.log(`video ${rel}`);
  mkdirSync(join(OUT, dirname(entry.file)), { recursive: true });
  cpSync(join(SRC, rel), join(OUT, entry.file));
  count++;
  const ext = extname(entry.file);
  const lightOut = entry.lightFile || `${entry.file.slice(0, -ext.length)}-light${ext}`;
  const lightSrc = lightOut.replace("/tour/", "/tour-720p/");
  if (existsSync(join(SRC, lightSrc))) {
    cpSync(join(SRC, lightSrc), join(OUT, lightOut));
    count++;
  }
}

for (const entry of manifest.files) {
  if (entry.kind === "plan") plan(entry);
  else if (entry.kind === "video") video(entry);
  else image(entry);
}
if (!dry) console.log(`Wrote ${count} files under site/media/.`);
