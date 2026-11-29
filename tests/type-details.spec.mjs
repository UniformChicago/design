import { test, expect } from "@playwright/test";
import { SITE } from "./support/browser.mjs";

// Type details: fluid titles that survive zoom, tabular figures, measures that follow the text size, sentence
// case in the docs sidebar, and a heading outline that reads in size as well as in order.
const load = async (page, body) => {
  await page.goto("/dist/vars.css"); // any same-origin file: the page content is set below
  await page.setContent(
    `<!doctype html><html lang="en"><head><link rel="stylesheet" href="/dist/design.css" /><link rel="stylesheet" href="/dist/widgets.css" /><link rel="stylesheet" href="/dist/map.css" /></head>` +
      `<body class="u-root">${body}</body></html>`,
    { waitUntil: "load" },
  );
};
const px = (page, id, property = "fontSize") =>
  page.evaluate(
    ([id, property]) => parseFloat(getComputedStyle(document.getElementById(id))[property]),
    [id, property],
  );
// ch is the width of "0" in the font in use, so measure after the web font has replaced its fallback.
const fontsReady = (page) =>
  page.evaluate(async () => {
    await document.fonts.load('400 1em "Public Sans"');
    await document.fonts.ready;
  });
const rootSize = (page, percent) =>
  page.evaluate((percent) => (document.documentElement.style.fontSize = percent), percent);

// WCAG 1.4.4: text resizes to 200% without loss. Browser zoom to 200% halves the CSS viewport and doubles every
// CSS pixel on screen, so a title must be at least 1.5 times as large on screen at 200% as at 100%. A bare vw
// size shrinks with the viewport and cancels the zoom; clamp(rem, rem + vw, rem) keeps a rem part that grows.
for (const cls of ["u-title", "u-page-title"])
  test(`fluid ${cls} grows with 200% zoom and with the browser's text size`, async ({ page }) => {
    await load(page, `<h1 class="${cls}" id="fluid">Courtyard house</h1>`);
    await page.setViewportSize({ width: 1280, height: 800 });
    const zoom100 = await px(page, "fluid");
    // 200% zoom: half the CSS viewport width, twice the screen pixels per CSS pixel.
    await page.setViewportSize({ width: 640, height: 800 });
    const zoom200 = 2 * (await px(page, "fluid"));
    expect(zoom200 / zoom100, "screen size at 200% zoom over 100%").toBeGreaterThanOrEqual(1.5);
    // The reader's default text size: a 200% root doubles the rem part (and the clamp bounds).
    await page.setViewportSize({ width: 1280, height: 800 });
    await rootSize(page, "200%");
    expect((await px(page, "fluid")) / zoom100, "size at a 200% default text size").toBeGreaterThan(1.4);
  });

const FIGURES = `
<article class="u-map-card"><strong id="list-price">$425,000</strong></article>
<button type="button" class="u-map-marker" id="marker">$425k</button>
<div class="u-property"><p class="u-property__price" id="price">$425,000</p>
  <dl class="u-property__facts"><div><dt>Area</dt><dd id="property-fact">1,840 sq ft</dd></div></dl></div>
<div class="u-field__header"><label for="x">Down payment</label><span class="u-hint u-calculator__percent" id="calc-hint">20% ($90,000)</span></div>
<progress class="u-meter" id="meter" max="100" value="40">40%</progress>
<ol class="u-activity"><li><strong>Uploaded</strong><small id="activity-time">Today, 9:00 AM</small></li></ol>`;
test("list prices, markers, property facts, the calculator hint, meters and activity times use tabular figures", async ({
  page,
}) => {
  await load(page, FIGURES);
  for (const id of ["list-price", "marker", "price", "property-fact", "calc-hint", "meter", "activity-time"])
    expect(
      await page.evaluate((id) => getComputedStyle(document.getElementById(id)).fontVariantNumeric, id),
      id,
    ).toContain("tabular-nums");
});

// A measure in ch or em follows the text size; px does not. Raising the root size must raise the measure.
test("the lede measure and the map marker width follow the text size", async ({ page }) => {
  await load(
    page,
    `<p class="u-lede" id="lede">Three bedrooms near the park.</p>` +
      `<button type="button" class="u-map-marker" id="marker">$425k</button>`,
  );
  await fontsReady(page);
  const before = { lede: await px(page, "lede", "maxWidth"), marker: await px(page, "marker", "width") };
  await rootSize(page, "125%");
  expect((await px(page, "lede", "maxWidth")) / before.lede).toBeCloseTo(1.25, 2);
  expect((await px(page, "marker", "width")) / before.marker).toBeCloseTo(1.25, 2);
});

test("the docs prose measure follows the text size", async ({ page }) => {
  await page.goto(`${SITE}/components/`);
  const measure = () =>
    page.evaluate(() => parseFloat(getComputedStyle(document.querySelector("#install > .s-prose")).maxWidth));
  await fontsReady(page);
  const before = await measure();
  await rootSize(page, "125%");
  expect((await measure()) / before).toBeCloseTo(1.25, 2);
});

test("sidebar group links are sentence case, not uppercase", async ({ page }) => {
  await page.goto(`${SITE}/components/`);
  const groups = page.locator(".s-side .s-group, .s-side .s-group a");
  expect(await groups.count()).toBeGreaterThan(4);
  for (const transform of await groups.evaluateAll((els) =>
    els.map((e) => getComputedStyle(e).textTransform),
  ))
    expect(transform).toBe("none");
});

// One real H1 per page that leads the outline (and is larger than every H2), no skipped levels, and each
// heading smaller than the heading above it in the outline.
const PAGES = [
  `${SITE}/`,
  `${SITE}/components/`,
  `${SITE}/playground/`,
  `${SITE}/agent/`,
  `${SITE}/playground/examples/multi-step-intake.html`,
  `${SITE}/playground/examples/map-list.html`,
  `${SITE}/playground/examples/status-dashboard.html`,
  `${SITE}/playground/examples/component-states.html`,
  `${SITE}/playground/examples/calculator.html`,
  `${SITE}/playground/examples/searchable-collection.html`,
  "/patterns/calculator.html",
  "/patterns/map-list.html",
  "/patterns/status-dashboard.html",
  "/patterns/searchable-collection.html",
  "/patterns/multi-step-intake.html",
  "/patterns/component-states.html",
];
const outline = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll("h1, h2, h3, h4, h5, h6")].map((h) => ({
      level: Number(h.tagName[1]),
      text: h.textContent.trim().slice(0, 40),
      size: parseFloat(getComputedStyle(h).fontSize),
      visible: h.getClientRects().length > 0 && getComputedStyle(h).visibility !== "hidden",
      inMain: Boolean(h.closest("main")),
      srOnly: h.classList.contains("u-sr"),
    })),
  );
for (const url of PAGES) {
  test(`heading outline: ${url.replace(SITE, "docs")}`, async ({ page }) => {
    await page.goto(url);
    await page.waitForLoadState("load");
    const headings = await outline(page);
    const h1s = headings.filter((h) => h.level === 1);
    expect(h1s.length, "exactly one h1").toBe(1);
    expect(headings[0].level, "the h1 leads the outline").toBe(1);
    if (url.startsWith(SITE)) expect(h1s[0].inMain, "the h1 is in main").toBe(true);
    // No skipped levels, in document order.
    let previous = 0;
    for (const h of headings) {
      expect(h.level, `"${h.text}" follows h${previous}`).toBeLessThanOrEqual(previous + 1);
      previous = h.level;
    }
    // A heading is smaller than the nearest heading above it of a lower level (its parent).
    const shown = headings.filter((h) => h.visible && !h.srOnly);
    shown.forEach((h, i) => {
      const parent = shown
        .slice(0, i)
        .reverse()
        .find((p) => p.level < h.level);
      if (parent)
        expect(h.size, `h${h.level} "${h.text}" under h${parent.level} "${parent.text}"`).toBeLessThan(
          parent.size,
        );
    });
  });
}

test("the docs page has a real page title, and the type specimens are not headings", async ({ page }) => {
  // The home is now a passive terminal demo with a screen-reader title; the documentation page is Components.
  await page.goto(`${SITE}/components/`);
  const h1 = page.locator("main h1");
  await expect(h1).toHaveCount(1);
  await expect(h1).toHaveText("Components");
  const sizes = await page.evaluate(() => ({
    h1: parseFloat(getComputedStyle(document.querySelector("main h1")).fontSize),
    h2: Math.max(
      ...[...document.querySelectorAll("main h2")].map((h) => parseFloat(getComputedStyle(h).fontSize)),
    ),
  }));
  expect(sizes.h1).toBeGreaterThan(sizes.h2);
  // The typography section holds its own heading and nothing else with a heading tag: the specimens are text.
  expect(await page.locator("#typography :is(h1, h2, h3, h4, h5, h6):not(#typography-h)").count()).toBe(0);
});
