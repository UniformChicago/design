import { test, expect } from "@playwright/test";
import { all, example, openMedia } from "../support/media.mjs";

// The media family with scripts off: every photo link opens its full-size file, room jump links work, the
// carousel track still scrolls with its controls hidden, the hotspot list is the content, and the tour's
// link goes to the tour's own page with nothing third-party loaded.
const open = (page, body) => openMedia(page, body, { mount: false });

test("every media example renders and fits without scripts", async ({ page }) => {
  await open(page, all());
  await expect(page.locator(".u-gallery figure").first()).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth),
  ).toBe(true);
});

test("a gallery photo is a link to its full-size file", async ({ page }) => {
  await open(page, example("gallery"));
  const link = page.locator(".u-gallery__open").first();
  await expect(link).toHaveAttribute("href", "/gallery/img/house_exterior.jpg");
  await link.click();
  await expect(page).toHaveURL(/house_exterior\.jpg$/);
});

test("the carousel scrolls and its script-only controls stay hidden", async ({ page }) => {
  await open(page, example("carousel"));
  await expect(page.locator(".u-carousel__nav--next")).toBeHidden();
  await expect(page.locator(".u-carousel__count")).toBeHidden();
  await expect(page.locator(".u-carousel__track")).toHaveCSS("overflow-x", "auto");
});

test("the hotspot list beneath the plan is the content, numbered", async ({ page }) => {
  await open(page, example("hotspots"));
  await expect(page.locator(".u-hotspots__marker")).toHaveCount(0);
  const items = page.locator(".u-hotspots__item");
  await expect(items).toHaveCount(5);
  await expect(items.nth(1)).toContainText("Kitchen");
  await expect(items.nth(1)).toContainText("Island with seating");
  expect(await items.nth(1).evaluate((li) => getComputedStyle(li, "::before").content)).toBe(
    "counter(u-hotspots)",
  );
});

test("the tour's link goes to its own page; nothing loads before that", async ({ page }) => {
  const requests = [];
  page.on("request", (r) => requests.push(new URL(r.url()).pathname));
  await open(page, example("tour"));
  expect(requests).not.toContain("/gallery/img/sample_tour.html");
  await page.locator(".u-tour__load").click();
  await expect(page).toHaveURL(/sample_tour\.html$/);
});
