import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { cardCases } from "../../build/card-demo.mjs";
import { readFileSync } from "node:fs";
import { example, openData, fitsWidth } from "../support/data.mjs";

// One listing card everywhere a property appears: the catalog examples and the docs Property card must compute
// the same price type and the same photo ratio, the price comes before the name, and the whole card is the
// one link with its inner icon buttons still pressable.
const fix = (html) =>
  html
    .replaceAll("/design/media/", "/site/media/")
    .replaceAll("/design/icons.svg", "/dist/icons.svg")
    .replaceAll('src="media/', 'src="/site/media/')
    .replaceAll('href="dist/icons.svg', 'href="/dist/icons.svg')
    .replaceAll('src="listing-photo.webp"', 'src="/site/media/townhouse/exterior-480.webp"');
const docs = fix(readFileSync(new URL("../../site/examples/property.html", import.meta.url), "utf8"));
const catalog = fix(example("card"));
const listings = ".u-card:has(.u-card__price)";

const measure = (page) =>
  page.locator(listings).evaluateAll((cards) =>
    cards
      .filter((c) => !c.classList.contains("u-card--horizontal"))
      .map((c) => {
        const price = getComputedStyle(c.querySelector(".u-card__price"));
        const media = c.querySelector(".u-card__media").getBoundingClientRect();
        return {
          size: price.fontSize,
          weight: price.fontWeight,
          tabular: price.fontVariantNumeric,
          ratio: Math.round((media.width / media.height) * 100) / 100,
        };
      }),
  );

test("the catalog examples and the docs Property card share price type and photo ratio", async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 900 });
  await openData(page, catalog);
  const a = await measure(page);
  await openData(page, `<div style="max-inline-size:25rem">${docs}</div>`);
  const b = await measure(page);
  const all = [...a, ...b];
  expect(a).toHaveLength(1);
  expect(b).toHaveLength(1);
  for (const m of all) expect(m).toEqual(all[0]);
  expect(all[0].ratio).toBeCloseTo(4 / 3, 1);
  expect(all[0].tabular).toContain("tabular-nums");
});

test("the price is the largest text and comes before the name in the DOM", async ({ page }) => {
  await openData(page, catalog);
  const order = await page.locator(listings).evaluateAll((cards) =>
    cards.map((c) => {
      const price = c.querySelector(".u-card__price");
      const facts = c.querySelector(".u-card__facts");
      const title = c.querySelector(".u-card__title");
      const follows = (x, y) => !!(x.compareDocumentPosition(y) & Node.DOCUMENT_POSITION_FOLLOWING);
      const size = (el) => parseFloat(getComputedStyle(el).fontSize);
      return [follows(price, facts), follows(facts, title), size(price) > size(title)];
    }),
  );
  for (const o of order) expect(o).toEqual([true, true, true]);
});

test("the facts read as a line and the sample is one tag outside the photo", async ({ page }) => {
  await openData(page, `<div style="max-inline-size:25rem">${docs}</div>`);
  await expect(page.locator(".u-card__facts")).toHaveText(/3\s*bd\s*2\.5\s*ba\s*2,100 sq ft/);
  await expect(page.locator(".u-card__media .u-card__sample, .u-card__media figcaption")).toHaveCount(0);
  // A page may carry one honesty note instead of a tag per card; a card that does carry the tag says so plainly.
  const samples = page.locator(".u-card__sample");
  expect(await samples.count()).toBeLessThanOrEqual(1);
  if (await samples.count()) await expect(samples).toHaveText("AI-generated sample");
  const { violations } = await new AxeBuilder({ page }).include("main").analyze();
  expect(violations.map((v) => v.id)).toEqual([]);
});

test("the whole card is the link; the overlay save button keeps its own press", async ({ page }) => {
  await openData(page, `<div style="max-inline-size:25rem">${docs}</div>`);
  const box = await page.locator(".u-card").boundingBox();
  const save = page.getByRole("button", { name: /^Save/ });
  const b = await save.boundingBox();
  expect(Math.min(b.width, b.height)).toBeGreaterThanOrEqual(44);
  const hit = await page.evaluate(
    ([x, y, sx, sy]) => [
      document.elementFromPoint(x, y).closest(".u-card__link") !== null,
      document.elementFromPoint(sx, sy).closest(".u-icon-button") !== null,
    ],
    [box.x + box.width / 2, box.y + box.height - 8, b.x + b.width / 2, b.y + b.height / 2],
  );
  expect(hit).toEqual([true, true]);
});

test("the compact horizontal row uses the list proportions", async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 900 });
  await openData(page, cardCases(catalog).get("horizontal"));
  const m = await page.locator(".u-card--horizontal").evaluate((card) => {
    const media = card.querySelector(".u-card__media").getBoundingClientRect();
    const body = card.querySelector(".u-card__body").getBoundingClientRect();
    const image = card.querySelector("img").getBoundingClientRect();
    return {
      width: media.width,
      mediaHeight: media.height,
      bodyHeight: body.height,
      imageHeight: image.height,
    };
  });
  expect(m.width).toBeGreaterThanOrEqual(180);
  expect(m.width).toBeLessThanOrEqual(320);
  expect(Math.abs(m.mediaHeight - m.bodyHeight)).toBeLessThan(1);
  expect(Math.abs(m.imageHeight - m.mediaHeight)).toBeLessThan(1);
  await page.setViewportSize({ width: 320, height: 800 });
  expect(await fitsWidth(page)).toBe(true);
  const stacked = await page.locator(".u-card--horizontal").evaluate((card) => {
    const media = card.querySelector(".u-card__media").getBoundingClientRect();
    const body = card.querySelector(".u-card__body").getBoundingClientRect();
    return { ratio: media.width / media.height, gap: body.top - media.bottom };
  });
  expect(stacked.ratio).toBeCloseTo(1.6, 1);
  expect(Math.abs(stacked.gap)).toBeLessThan(1);
});
