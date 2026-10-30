#!/usr/bin/env node
// Screenshots every docs-site page for the design critic (see docs/visual-gate.md).
//   node scripts/visual-critic/capture.mjs [--out-dir DIR] [--pages GLOB[,GLOB]] [--widths 390,768,1440]
//                                          [--themes light,dark] [--reuse] [--concurrency N]
// Builds the site (unless --reuse and _site exists), serves it on a free port, writes full-page
// PNGs plus index.json. Default out-dir: /tmp/claude-501/visual/<timestamp>/.
import { createServer } from "node:http";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { extname, join, normalize, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { pageList, matches } from "./pages.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const SITE = join(ROOT, "_site");
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css",
  ".js": "text/javascript",
  ".mjs": "text/javascript",
  ".json": "application/json",
  ".geojson": "application/geo+json",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".txt": "text/plain",
};

function args(argv) {
  const o = { widths: [390, 768, 1440], themes: ["light", "dark"], concurrency: 4 };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--reuse") o.reuse = true;
    else if (a === "--out-dir") o.outDir = argv[++i];
    else if (a === "--pages") o.pages = argv[++i];
    else if (a === "--widths") o.widths = argv[++i].split(",").map(Number);
    else if (a === "--themes") o.themes = argv[++i].split(",");
    else if (a === "--concurrency") o.concurrency = Number(argv[++i]);
    else throw new Error(`unknown option ${a}`);
  }
  if (o.widths.some((w) => !(w > 0)) || o.themes.some((t) => !["light", "dark"].includes(t)))
    throw new Error("--widths takes numbers; --themes takes light and/or dark");
  return o;
}

function serve(dir) {
  const server = createServer((req, res) => {
    const clean = normalize(decodeURIComponent(new URL(req.url, "http://x").pathname)).replace(
      /^(\.\.[/\\])+/,
      "",
    );
    const path = join(dir, clean.endsWith("/") ? clean + "index.html" : clean);
    try {
      const body = readFileSync(path);
      res.writeHead(200, { "Content-Type": TYPES[extname(path)] ?? "application/octet-stream" });
      res.end(body);
    } catch {
      res.writeHead(404).end("not found");
    }
  });
  // Port 0 asks the system for a free port, so this never collides with the test server on 4400.
  return new Promise((ok) => server.listen(0, "127.0.0.1", () => ok(server)));
}

async function main() {
  const o = args(process.argv.slice(2));
  if (!(o.reuse && existsSync(SITE))) {
    execFileSync("node", ["build/build.mjs"], { cwd: ROOT, stdio: "inherit" });
    execFileSync("node", ["build/site.mjs"], { cwd: ROOT, stdio: "inherit" });
  }
  const pages = pageList(SITE).filter((p) => matches(p.url, o.pages));
  if (!pages.length) throw new Error(`no page matches ${o.pages}`);
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const outDir = resolve(o.outDir ?? `/tmp/claude-501/visual/${stamp}`);
  mkdirSync(outDir, { recursive: true });

  const server = await serve(SITE);
  const origin = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch();
  const jobs = [];
  for (const page of pages)
    for (const width of o.widths) for (const theme of o.themes) jobs.push({ page, width, theme });
  const entries = [];
  const failures = [];

  async function worker() {
    // One context per (width, theme) keeps the emulation right; reuse it across jobs.
    const contexts = new Map();
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const key = `${job.width}-${job.theme}`;
      if (!contexts.has(key))
        contexts.set(
          key,
          await browser.newContext({
            viewport: { width: job.width, height: 900 },
            colorScheme: job.theme,
            reducedMotion: "reduce",
            deviceScaleFactor: 1,
          }),
        );
      const tab = await contexts.get(key).newPage();
      const file = `${job.page.id}--${job.width}-${job.theme}.png`;
      try {
        await tab.goto(origin + job.page.url, { waitUntil: "load" });
        await tab.evaluate(() => document.fonts?.ready);
        await tab.waitForLoadState("networkidle").catch(() => {});
        await tab.waitForTimeout(250);
        await tab.screenshot({ path: join(outDir, file), fullPage: true });
        entries.push({
          page: job.page.url,
          group: job.page.group,
          width: job.width,
          theme: job.theme,
          path: file,
        });
      } catch (error) {
        failures.push({
          page: job.page.url,
          width: job.width,
          theme: job.theme,
          error: String(error.message).split("\n")[0],
        });
      } finally {
        await tab.close();
      }
    }
    for (const c of contexts.values()) await c.close();
  }
  const started = Date.now();
  await Promise.all(Array.from({ length: Math.max(1, o.concurrency) }, worker));
  await browser.close();
  server.close();

  entries.sort((a, b) => a.path.localeCompare(b.path));
  const index = {
    generated: new Date().toISOString(),
    pages: pages.length,
    widths: o.widths,
    themes: o.themes,
    screenshots: entries,
    failures,
  };
  writeFileSync(join(outDir, "index.json"), JSON.stringify(index, null, 2) + "\n");
  console.log(
    `${entries.length} screenshots of ${pages.length} pages in ${((Date.now() - started) / 1000).toFixed(1)}s -> ${outDir}`,
  );
  if (failures.length) {
    console.error(`${failures.length} failed:`);
    for (const f of failures) console.error(`  ${f.page} ${f.width} ${f.theme}: ${f.error}`);
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
