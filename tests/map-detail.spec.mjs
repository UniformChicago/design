import { test, expect } from "@playwright/test";
import { SITE } from "./support/browser.mjs";

const map = SITE + "/playground/examples/map-list.html";
test.beforeEach(async ({ page }) => {
  await page.route("https://tiles.openfreemap.org/styles/*", (route) =>
    route.fulfill({ json: { version: 8, sources: {}, layers: [] } }),
  );
});

for (const width of [768, 1440])
  test(`details preserve the map context and return to results at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto(map);
    const card = page.locator('[data-u-record="bungalow"]');
    const photo = card.locator(".u-card__media img");
    const before = await photo.boundingBox();
    const src = await photo.getAttribute("src");
    await card.locator("[data-u-select]").click();
    await expect(page.locator(".u-map__surface")).toBeVisible();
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
    const body = page.locator(".u-map__detail");
    await body.evaluate((element) => (element.scrollTop = element.scrollHeight));
    expect((await header.boundingBox()).y).toBeCloseTo(top, 1);
    await expect(
      header.getByRole("button", { name: width < 1024 ? "Close details" : "Show map", exact: true }),
    ).toBeInViewport();
    await page
      .getByRole("button", { name: width < 1024 ? "Close details" : "Show map", exact: true })
      .click();
    await expect(page.locator(".u-map__surface")).toBeVisible();
    await expect(page.locator(".u-map__selection")).toBeHidden();
    if (width >= 1024) await expect(card).toHaveAttribute("data-u-state", "selected");
    else await expect(card).not.toHaveAttribute("data-u-state", "selected");
    await expect(card.locator("[data-u-select]")).toBeFocused();
    await card.locator("[data-u-select]").click();
    await expect(page.locator("[data-u-selection-title]")).toHaveText("The Northfield Brick Bungalow");
  });

test("phone selection retains its sheet and dismisses normally", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(map);
  await expect(page.locator(".u-map__surface")).toHaveAttribute("data-u-state", "ready");
  await page.getByLabel("Price", { exact: true }).selectOption("0-600000");
  await page
    .getByRole("button", { name: "Select The Lakeshore Mid-Rise Residence, $515,000", exact: true })
    .click();
  await expect(page.locator(".u-sheet__dialog")).toBeVisible();
  await expect(page.locator(".u-map__surface")).toBeVisible();
  await page.getByRole("button", { name: "Close details", exact: true }).click();
  await expect(page.locator(".u-sheet__dialog")).toBeHidden();
  await expect(page.locator('[data-u-record="condo"]')).toHaveAttribute("data-u-selected", "false");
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

test("phone list view keeps photos and complete listing details readable", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(map);
  await page.locator('[data-u-map-view="list"]').check({ force: true });
  const card = page.locator(".u-map__results > .u-card").first();
  await expect(card).toBeVisible();
  const photo = await card.locator(".u-card__media").boundingBox();
  const body = await card.locator(".u-card__body").boundingBox();
  expect(photo.y + photo.height).toBeLessThanOrEqual(body.y + 1);
  await expect(card.locator(".u-card__facts")).toContainText("1,400 sq ft");
});

test("details keep a stable close/action row and continuously scroll photos and facts", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto(map);
  await page
    .locator(".u-map__results [data-u-select]")
    .first()
    .evaluate((el) => el.click());
  const close = page.getByRole("button", { name: "Show map", exact: true });
  await expect(close).toBeVisible();
  await expect(close.locator("svg")).toHaveCount(1);
  await expect(page.locator(".u-map__surface")).toBeVisible();
  const viewport = page.locator(".u-map__detail");
  expect(await viewport.evaluate((el) => getComputedStyle(el).scrollSnapType)).toBe("none");
  const footer = page.locator(".u-map__sheet > .u-overlay__footer");
  const before = await footer.boundingBox();
  await viewport.evaluate((el) => el.scrollTo({ top: el.scrollHeight, behavior: "instant" }));
  await expect(viewport.locator("[data-u-selection-layout]")).toBeInViewport();
  await expect(close).toBeInViewport();
  const after = await footer.boundingBox();
  expect(after.y).toBeCloseTo(before.y, 1);
  expect(await footer.evaluate((el) => getComputedStyle(el).position)).toBe("static");
});

test("mobile list-only results can open and close the details sheet", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(map);
  await page.locator('[data-u-map-view="list"]').check({ force: true });
  const layout = page.locator(".u-map__layout");
  await expect(layout).toHaveAttribute("data-u-view", "list");
  await page
    .locator(".u-map__results [data-u-select]")
    .first()
    .evaluate((el) => el.click());
  const sheet = page.locator(".u-map__selection .u-sheet__dialog");
  await expect(sheet).toBeVisible();
  await expect(sheet).toHaveAttribute("open", "");
  await expect(page.locator(".u-map__surface")).toBeHidden();
  await sheet.locator("[data-u-map-dismiss]").click();
  await expect(sheet).toBeHidden();
  await expect(layout).toHaveAttribute("data-u-view", "list");
});
