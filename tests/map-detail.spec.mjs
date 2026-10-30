import { test, expect } from "@playwright/test";
import { SITE } from "./support/browser.mjs";

const map = SITE + "/workflows/map.html";
test.beforeEach(async ({ page }) => {
  await page.route("https://tiles.openfreemap.org/styles/*", (route) =>
    route.fulfill({ json: { version: 8, sources: {}, layers: [] } }),
  );
});

for (const width of [768, 1440])
  test(`desktop details replace the map and return with selection kept at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto(map);
    const card = page.locator('[data-u-record="bungalow"]');
    const photo = card.locator(".u-card__media img");
    const before = await photo.boundingBox();
    const src = await photo.getAttribute("src");
    await card.locator("[data-u-select]").click();
    await expect(page.locator(".u-map__surface")).toBeHidden();
    await expect(page.locator(".u-map__selection")).toBeVisible();
    await expect(card.locator("[data-u-select]")).toHaveAttribute("aria-current", "true");
    await expect(card.locator(".u-card__selected")).toHaveCount(0);
    await expect(photo).toHaveAttribute("src", src);
    const after = await photo.boundingBox();
    expect(after.width).toBeCloseTo(before.width, 1);
    expect(after.height).toBeCloseTo(before.height, 1);
    expect(await photo.evaluate((img) => img.style.viewTransitionName)).toBe("");
    const header = page.locator(".u-map__sheet > .u-overlay__header");
    const top = (await header.boundingBox()).y;
    const body = page.locator("[data-u-selection-facts]");
    await body.evaluate((element) => (element.scrollTop = element.scrollHeight));
    expect((await header.boundingBox()).y).toBeCloseTo(top, 1);
    expect((await body.boundingBox()).y).toBeGreaterThanOrEqual(top + (await header.boundingBox()).height);
    await page.getByRole("button", { name: "Show map", exact: true }).click();
    await expect(page.locator(".u-map__surface")).toBeVisible();
    await expect(page.locator(".u-map__selection")).toBeHidden();
    await expect(card).toHaveAttribute("data-u-state", "selected");
    await expect(card.locator("[data-u-select]")).toBeFocused();
    await card.locator("[data-u-select]").click();
    await expect(page.locator("[data-u-selection-title]")).toHaveText("The Northfield Brick Bungalow");
  });

test("phone selection retains its sheet and dismisses normally", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(map);
  await page.locator('[data-u-select="bungalow"]').click();
  await expect(page.locator(".u-sheet__dialog")).toBeVisible();
  await expect(page.locator(".u-map__surface")).toBeVisible();
  await page.getByRole("button", { name: "Close details", exact: true }).click();
  await expect(page.locator(".u-sheet__dialog")).toBeHidden();
  await expect(page.locator('[data-u-record="bungalow"]')).toHaveAttribute("data-u-selected", "false");
});

test("card facts use the single text space between the number and abbreviation", async ({ page }) => {
  await page.goto(map);
  const spacing = await page
    .locator(".u-card__facts li")
    .first()
    .evaluate((item) => {
      const unit = item.querySelector("abbr");
      const range = document.createRange();
      range.selectNodeContents(item.firstChild);
      return {
        gap: unit.getBoundingClientRect().left - range.getBoundingClientRect().right,
        display: getComputedStyle(item).display,
        text: item.textContent.trim(),
      };
    });
  expect(spacing.display).toBe("block");
  expect(spacing.text).toBe("3 bd");
  expect(Math.abs(spacing.gap)).toBeLessThan(1);
});

test("phone map previews use a compact image column and readable text", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/workflows/map.html");
  const card = page.locator('.u-map__layout[data-u-view="both"] .u-map__results > .u-card').first();
  await expect(card).toBeVisible();
  const layout = await card.evaluate((el) => {
    const image = el.querySelector(".u-card__media").getBoundingClientRect();
    const body = el.querySelector(".u-card__body").getBoundingClientRect();
    return {
      display: getComputedStyle(el).display,
      imageEnd: image.right,
      bodyStart: body.left,
      width: el.getBoundingClientRect().width,
      imageWidth: image.width,
    };
  });
  expect(layout.display).toBe("grid");
  expect(layout.imageEnd).toBeLessThanOrEqual(layout.bodyStart + 1);
  expect(layout.imageWidth / layout.width).toBeLessThan(0.4);
});

test("details have a visible icon close and two deliberate snap panels", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(map);
  await page.locator(".u-map__results [data-u-select]").first().click();
  const close = page.getByRole("button", { name: "Show map", exact: true });
  await expect(close).toBeVisible();
  await expect(close.locator("svg")).toHaveCount(1);
  const titleBar = await page.locator(".u-map__sheet > .u-overlay__header").boundingBox();
  expect(titleBar.height).toBeLessThanOrEqual(64);
  expect(
    await page.locator(".u-map__sheet > .u-overlay__footer").evaluate((el) => getComputedStyle(el).position),
  ).toBe("absolute");
  const viewport = page.locator(".u-map__detail");
  expect(await viewport.evaluate((el) => getComputedStyle(el).scrollSnapType)).toBe("y mandatory");
  const photo = await viewport.locator(".u-map__photos").boundingBox();
  const frame = await viewport.boundingBox();
  expect(Math.abs(photo.height - frame.height)).toBeLessThan(2);
  await viewport.evaluate((el) => el.scrollTo({ top: el.clientHeight, behavior: "instant" }));
  await expect(viewport.locator(".u-map__summary")).toBeInViewport();
  await expect(close).toBeInViewport();
  const aligned = await viewport.locator(".u-map__summary").boundingBox();
  expect(Math.abs(aligned.y - frame.y)).toBeLessThan(2);
  await viewport.evaluate((el) => el.scrollTo({ top: 0, behavior: "instant" }));
  await expect(viewport.locator(".u-map__photos")).toBeInViewport();
});

test("mobile list-only results can open and close the details sheet", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(map);
  await page.locator('[data-u-map-view="list"]').check({ force: true });
  const layout = page.locator(".u-map__layout");
  await expect(layout).toHaveAttribute("data-u-view", "list");
  await page.locator(".u-map__results [data-u-select]").first().click();
  const sheet = page.locator(".u-map__selection .u-sheet__dialog");
  await expect(sheet).toBeVisible();
  await expect(sheet).toHaveAttribute("open", "");
  await expect(page.locator(".u-map__surface")).toBeHidden();
  await sheet.locator("[data-u-map-dismiss]").click();
  await expect(sheet).toBeHidden();
  await expect(layout).toHaveAttribute("data-u-view", "list");
});
