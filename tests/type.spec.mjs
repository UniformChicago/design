import { test, expect } from "@playwright/test";
import { SITE } from "./support/browser.mjs";

// Type follows the reader: every size is rem times --u-rem-scale, so a larger browser default size scales the
// whole interface, a host with a 62.5% root restores the scale with one custom property, and nothing a person
// must read falls under 12px at the default size.
const SCALE = {
  label: 0.8264,
  small: 0.9091,
  body: 1,
  lede: 1.1,
  heading: 1.21,
  section: 1.331,
  "display-1": 1.7716,
  "display-2": 2.5937,
  "display-3": 3.7975,
  "display-4": 5.5599,
};
const markup = `
<main class="u-root" id="root">
  <p class="u-eyebrow" id="eyebrow">Listing</p>
  <h1 class="u-title" id="title">Courtyard house</h1>
  <p class="u-lede" id="lede">Three bedrooms near the park.</p>
  <p id="body">Running text.</p>
  <p class="u-meta" id="meta">Meta text</p>
  <span class="u-tag" id="tag">Active</span>
  <dl class="u-facts"><dt>Price</dt><dd id="fact">$425,000</dd></dl>
  <div class="u-stats"><dl class="u-stat"><dt>Active</dt><dd id="stat">1,284</dd></dl></div>
  <div class="u-table"><table><thead><tr><th id="th">Room</th><th>Area</th></tr></thead>
    <tbody><tr><th>Kitchen</th><td id="td">182.5</td></tr></tbody></table></div>
  <div class="u-field"><label for="input">Name</label><input id="input" /></div>
</main>`;

const load = async (page, { rootSize = "", rootScale = "" } = {}) => {
  await page.goto("/dist/vars.css"); // any same-origin file: the page content is set below
  await page.setContent(
    `<!doctype html><html lang="en"><head><link rel="stylesheet" href="/dist/design.css" /></head><body>${markup}</body></html>`,
    { waitUntil: "load" },
  );
  await page.evaluate(
    ([size, scale]) => {
      if (size) document.documentElement.style.fontSize = size;
      if (scale) document.documentElement.style.setProperty("--u-rem-scale", scale);
    },
    [rootSize, rootScale],
  );
};
const px = (page, id, property = "fontSize") =>
  page.evaluate(
    ([id, property]) => parseFloat(getComputedStyle(document.getElementById(id))[property]),
    [id, property],
  );

// A browser default size of 16, 20 and 24px is a root font size of 100%, 125% and 150% of the default.
for (const [name, percent, root] of [
  ["16px", "100%", 16],
  ["20px", "125%", 20],
  ["24px", "150%", 24],
])
  test(`sizes follow a browser default size of ${name}`, async ({ page }) => {
    await load(page, { rootSize: percent });
    const expected = (step) => SCALE[step] * root;
    expect(await px(page, "eyebrow")).toBeCloseTo(expected("label"), 1);
    expect(await px(page, "meta")).toBeCloseTo(expected("small"), 1);
    expect(await px(page, "body")).toBeCloseTo(expected("body"), 1);
    expect(await px(page, "lede")).toBeCloseTo(expected("lede"), 1);
    expect(await px(page, "input")).toBeCloseTo(expected("body"), 1); // 1rem: iOS never zooms on focus
    // The smallest text is at least 12px at the default and scales with the reader's setting.
    for (const id of ["eyebrow", "tag", "th", "meta", "fact", "td"])
      expect(await px(page, id), id).toBeGreaterThanOrEqual((12 * root) / 16 - 0.01);
  });

test("a 62.5% host root with --u-rem-scale: 1.6 restores the scale; without it sizes shrink", async ({
  page,
}) => {
  await load(page, { rootSize: "62.5%", rootScale: "1.6" });
  expect(await px(page, "body")).toBeCloseTo(SCALE.body * 16, 1);
  expect(await px(page, "eyebrow")).toBeCloseTo(SCALE.label * 16, 1);
  expect(await px(page, "input")).toBeCloseTo(16, 1);
  await load(page, { rootSize: "62.5%" });
  expect(await px(page, "body")).toBeCloseTo(SCALE.body * 10, 1);
});

test("the scale is one ratio of 1.1 from the 1rem body anchor, with the floor at 12px", async ({ page }) => {
  await load(page);
  const sizes = await page.evaluate((names) => {
    const probe = document.createElement("div");
    document.body.append(probe);
    const out = {};
    for (const name of names) {
      probe.style.fontSize = `var(--u-font-size-${name})`;
      out[name] = parseFloat(getComputedStyle(probe).fontSize);
    }
    return out;
  }, Object.keys(SCALE));
  const text = ["label", "small", "body", "lede", "heading", "section"].map((name) => sizes[name]);
  for (let i = 1; i < text.length; i++) expect(text[i] / text[i - 1]).toBeCloseTo(1.1, 2);
  expect(sizes.label).toBeGreaterThanOrEqual(12);
  expect(sizes.body).toBe(16); // running text is the 1rem anchor
  expect(sizes["display-1"] / sizes.section).toBeCloseTo(1.1 ** 3, 2);
});

test("figures use tabular numerals and only the eyebrow is uppercase", async ({ page }) => {
  await load(page);
  const style = (id, property) =>
    page.evaluate(
      ([id, property]) => getComputedStyle(document.getElementById(id))[property],
      [id, property],
    );
  for (const id of ["stat", "td", "fact"])
    expect(await style(id, "fontVariantNumeric"), id).toContain("tabular-nums");
  expect(await style("eyebrow", "textTransform")).toBe("uppercase");
  for (const id of ["tag", "th", "td", "meta", "title"])
    expect(await style(id, "textTransform"), id).toBe("none");
});

test("tracking has three values: tight for display sizes, none for text, wide for the eyebrow", async ({
  page,
}) => {
  await load(page);
  const spacing = (id) => px(page, id, "letterSpacing");
  const title = await px(page, "title");
  expect(await spacing("title")).toBeCloseTo(-0.04 * title, 1);
  for (const id of ["body", "tag", "th"])
    expect(["normal", "0px"], id).toContain(
      await page.evaluate((id) => getComputedStyle(document.getElementById(id)).letterSpacing, id),
    );
  expect(await px(page, "eyebrow", "letterSpacing")).toBeCloseTo(0.08 * (await px(page, "eyebrow")), 1);
});

// No text a person reads falls under 12px at the default size, on the pages the kit ships. SVG text counts: a
// chart label drawn in a scaled viewBox is measured at the size it renders.
const FLOOR_PAGES = [
  ["gallery", (_site) => "/gallery/index.html"],
  ["docs", (site) => `${site}/`],
  ["workspace", (site) => `${site}/playground/examples/searchable-collection.html`],
  ["states", (site) => `${site}/playground/examples/component-states.html`],
  ["map", (site) => `${site}/playground/examples/map-list.html`],
];
for (const [name, url] of FLOOR_PAGES)
  test(`no visible text is smaller than 12px: ${name}`, async ({ page }) => {
    await page.goto(url(SITE));
    await page.waitForLoadState("load");
    const small = await page.evaluate(() => {
      const found = [];
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        if (!node.textContent.trim()) continue;
        const el = node.parentElement;
        if (el.closest("script, style, noscript, template, [hidden]")) continue;
        const style = getComputedStyle(el);
        if (style.display === "none" || style.visibility === "hidden") continue;
        const rect = el.getBoundingClientRect();
        // Visually hidden text (a 1px clip, or font-size 0) is announced, not read.
        if (rect.width <= 1 || rect.height <= 1) continue;
        // SVG text is measured as rendered: its font size times the scale of the coordinate space it sits in.
        const matrix = el instanceof SVGGraphicsElement ? el.getScreenCTM() : null;
        const size = parseFloat(style.fontSize) * (matrix ? Math.hypot(matrix.a, matrix.b) : 1);
        if (size === 0) continue;
        if (size < 11.99)
          found.push(
            `${el.tagName.toLowerCase()}.${el.className}: ${size}px "${node.textContent.trim().slice(0, 30)}"`,
          );
      }
      return found;
    });
    expect(small).toEqual([]);
  });
