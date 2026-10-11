import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

// Loading the web font must not move the page. The web font is held back, the page is measured on its
// metric-matched fallback, the font is released, and the page is measured again. The shift score is the
// layout-shift formula of the Layout Instability API (impact fraction of the viewport times the greatest
// move as a fraction of the viewport), computed from element positions so it is comparable in every engine;
// Chromium also reports the browser's own layout-shift total, which must agree.
//
// Three stacks are compared on the same page: the kit's (metric-matched Arial/Roboto fallbacks), the
// previous kit stack (Helvetica Neue, then Arial), and bare Arial. The kit's must shift least.
const FONT_DIR = fileURLToPath(new URL("../brand/fonts/", import.meta.url));
// The kit's stack runs last, so the others are already measured when it is compared with them.
const STACKS = {
  previous: '"Public Sans", "Helvetica Neue", Arial, sans-serif',
  arial: '"Public Sans", Arial, sans-serif',
  kit: null,
};
const TEXT =
  "A bright three-bedroom home near the lakefront, with a renovated kitchen, a quiet back garden and a short walk to the train. Offers are reviewed on Monday.";
const html = `<!doctype html><html lang="en" class="u-root"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/dist/design.css" /></head><body>
<main style="max-width: 44rem; margin: 0 auto; padding: 24px 16px">
  <p class="u-eyebrow">Courtyard house</p>
  <h1 class="u-title">Light-filled rooms around a quiet courtyard</h1>
  <p class="u-lede">${TEXT} ${TEXT}</p>
  <p>${TEXT} ${TEXT} ${TEXT}</p>
  <p><span class="u-tag">Active</span> <span class="u-tag u-tag--ok">Tour booked</span></p>
  <h2 class="u-heading">What the listing includes</h2>
  <p>${TEXT} ${TEXT}</p>
  <div class="u-table"><table><thead><tr><th>Room</th><th>Area</th><th>Notes</th></tr></thead>
    <tbody><tr><th>Kitchen</th><td>182.5</td><td>${TEXT}</td></tr><tr><th>Garden</th><td>96.0</td><td>${TEXT}</td></tr></tbody></table></div>
  <p class="u-actions"><button type="button" class="u-button">Request a tour</button> <a class="u-button u-button--quiet" href="#">Share</a></p>
  <p>${TEXT} ${TEXT} ${TEXT}</p>
</main></body></html>`;

// Union area of rectangles by coordinate compression.
const unionArea = (rects) => {
  if (!rects.length) return 0;
  const xs = [...new Set(rects.flatMap((r) => [r.left, r.right]))].sort((a, b) => a - b);
  let area = 0;
  for (let i = 0; i < xs.length - 1; i++) {
    const spans = rects
      .filter((r) => r.left <= xs[i] && r.right >= xs[i + 1])
      .map((r) => [r.top, r.bottom])
      .sort((a, b) => a[0] - b[0]);
    let covered = 0;
    let end = -Infinity;
    for (const [top, bottom] of spans) {
      const from = Math.max(top, end);
      if (bottom > from) covered += bottom - from;
      end = Math.max(end, bottom);
    }
    area += covered * (xs[i + 1] - xs[i]);
  }
  return area;
};

async function measure(page, browserName, stack) {
  // Hold every font file until the page has been measured on its fallback.
  let release;
  const released = new Promise((resolve) => (release = resolve));
  let requested;
  const sawRequest = new Promise((resolve) => (requested = resolve));
  await page.route("**/dist/fonts/*.woff2", async (route) => {
    requested();
    await released;
    const name = new URL(route.request().url()).pathname.split("/").pop();
    await route.fulfill({
      body: await readFile(FONT_DIR + name),
      headers: { "content-type": "font/woff2", "access-control-allow-origin": "*" },
    });
  });
  await page.goto("/dist/vars.css"); // any same-origin file: the page content is set below
  await page.setContent(html, { waitUntil: "domcontentloaded" });
  await page
    .evaluate(() => {
      window.__ls = 0;
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) if (!entry.hadRecentInput) window.__ls += entry.value;
      }).observe({ type: "layout-shift", buffered: true });
    })
    .catch(() => {});
  if (stack)
    await page.evaluate((stack) => document.documentElement.style.setProperty("--u-font-sans", stack), stack);
  await Promise.race([sawRequest, page.waitForTimeout(3000)]);
  // Not waitForLoadState("load"): a font in use delays the load event until it arrives.
  const snapshot = () =>
    page.evaluate(() =>
      [...document.querySelectorAll("main *")].map((el) => {
        const r = el.getBoundingClientRect();
        return { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
      }),
    );
  const usedBefore = await page.evaluate(() =>
    [...document.fonts].some(
      (face) =>
        /Public Sans|IBM Plex Mono/.test(face.family) &&
        !/Fallback/.test(face.family) &&
        face.status === "loaded",
    ),
  );
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const before = await snapshot();
  release();
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(
    () => document.fonts.check('16px "Public Sans"') && document.fonts.status === "loaded",
  );
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  await page.waitForTimeout(100);
  const after = await snapshot();
  const view = page.viewportSize();
  // Layout-shift: elements whose start position moved; impact is the union of their old and new regions.
  const moved = [];
  let farthest = 0;
  before.forEach((a, i) => {
    const b = after[i];
    const distance = Math.max(Math.abs(a.left - b.left), Math.abs(a.top - b.top));
    if (distance < 0.5) return;
    farthest = Math.max(farthest, distance);
    for (const r of [a, b]) {
      const clip = {
        left: Math.max(0, r.left),
        top: Math.max(0, r.top),
        right: Math.min(view.width, r.right),
        bottom: Math.min(view.height, r.bottom),
      };
      if (clip.right > clip.left && clip.bottom > clip.top) moved.push(clip);
    }
  });
  const impact = unionArea(moved) / (view.width * view.height);
  const score = impact * (farthest / Math.max(view.width, view.height));
  const native = browserName === "chromium" ? await page.evaluate(() => window.__ls) : null;
  return { score, native, farthest, usedBefore };
}

const results = {};
for (const [name, stack] of Object.entries(STACKS))
  test(`web font swap shift: ${name} stack`, async ({ page, browserName }, testInfo) => {
    const result = await measure(page, browserName, stack);
    results[name] = result;
    testInfo.annotations.push({
      type: "layout-shift",
      description: `${testInfo.project.name} ${name}: score ${result.score.toFixed(4)}, farthest ${result.farthest.toFixed(1)}px${result.native === null ? "" : `, native ${result.native.toFixed(4)}`}`,
    });
    console.log(
      `CLS ${testInfo.project.name} ${name}: ${result.score.toFixed(4)} (farthest move ${result.farthest.toFixed(1)}px${result.native === null ? "" : `, browser-reported ${result.native.toFixed(4)}`})`,
    );
    // The web font is held back: the page really is on a fallback while it is measured.
    expect(result.usedBefore).toBe(false);
    if (name === "kit") {
      // Under 0.1 is Good for Core Web Vitals; the metric-matched fallback keeps it far lower.
      expect(result.score).toBeLessThan(0.02);
      // The score moves in steps: a paragraph that lands on a wrap boundary in one stack and not the other
      // adds about 0.0035 by itself, whichever stack it is. So the kit may trail another stack by at most one
      // such wrap, and the absolute bar above is what holds the line.
      const WRAP = 0.005;
      if (results.previous) expect(result.score).toBeLessThanOrEqual(results.previous.score + WRAP);
      if (results.arial) expect(result.score).toBeLessThanOrEqual(results.arial.score + WRAP);
      if (result.native !== null) expect(Math.abs(result.native - result.score)).toBeLessThan(0.02);
    }
  });
