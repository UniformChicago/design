import { test, expect } from "@playwright/test";
import { SITE, showPhoneList } from "./support/browser.mjs";
const site = SITE;

test("calculator stays finite and complete at extreme inputs", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(`${site}/playground/examples/calculator.html`);
  await expect(page.locator("#calc-payment")).toHaveText(/\$[\d,]+/);
  for (const [price, rate, down, valid = true] of [
    ["342,000", "6.5", 20],
    ["450000", "0", 20],
    ["450000", "0.000000000000001", 100],
    ["0", "0", 0, false], // a price of 0 is rejected (calculator inputs contract), never NaN
    ["1000000000000", "100", 0],
  ]) {
    await page.locator("#calc-price").fill(price);
    await page.locator("#calc-rate").fill(rate);
    await page.locator("#calc-down").evaluate((input, value) => {
      input.value = value;
      input.dispatchEvent(new Event("input", { bubbles: true }));
    }, String(down));
    if (valid) {
      await expect(page.locator("#calc-price")).not.toHaveAttribute("aria-invalid", "true");
      await expect(page.locator("#calc-payment")).toHaveText(/^\$[\d,]+$/);
    } else {
      await expect(page.locator("#calc-price")).toHaveAttribute("aria-invalid", "true");
      await expect(page.locator("#calc-payment")).not.toContainText(/NaN|Infinity/);
    }
    await expect(page.locator("[data-u-calculator] table")).not.toContainText(/NaN|Infinity/);
  }
  await page.locator("#calc-hoa-input").fill("0");
  // A real zero keeps its amount on screen and is announced as "$0, none".
  await expect(page.locator("#calc-hoa [aria-hidden=true]")).toHaveText("$0");
  await expect(page.locator("#calc-hoa .u-sr")).toHaveText("$0, none");
  expect(errors).toEqual([]);
});

test("document dialogs preserve table row heights and return focus", async ({ page }) => {
  await page.goto(`${site}/playground/examples/searchable-collection.html`);
  const rows = page.locator("[data-u-row]");
  const before = await rows.evaluateAll((items) => items.map((item) => item.getBoundingClientRect().height));
  const trigger = page.getByRole("button", { name: /Review items/ });
  await trigger.click();
  await expect(page.getByRole("dialog")).toBeVisible();
  expect(await rows.evaluateAll((items) => items.map((item) => item.getBoundingClientRect().height))).toEqual(
    before,
  );
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
});

test("property arrow keys select adjacent filtered results", async ({ page }) => {
  await page.route("https://tiles.openfreemap.org/styles/*", (route) =>
    route.fulfill({ json: { version: 8, sources: {}, layers: [] } }),
  );
  // Arrow keys walk a list that stays reachable, which on a phone it is not while the sheet is open.
  await page.setViewportSize({ width: 1000, height: 800 });
  await page.goto(`${site}/playground/examples/map-list.html`);
  const first = page.locator('[data-u-select="courtyard"]');
  await first.focus();
  await page.keyboard.press("ArrowDown");
  await expect(page.locator('[data-u-select="condo"]')).toBeFocused();
  await expect(page.locator('[data-u-select="condo"]')).toHaveAttribute("aria-current", "true");
  await page.keyboard.press("ArrowUp");
  await expect(first).toBeFocused();
  await expect(first).toHaveAttribute("aria-current", "true");
  await expect(page.locator(".u-map-caption")).toHaveCount(0);
});

test("docs slider fill updates and map demo has working price markers", async ({ page }) => {
  await page.route("https://tiles.openfreemap.org/styles/*", (route) =>
    route.fulfill({ json: { version: 8, sources: {}, layers: [] } }),
  );
  await page.goto(`${site}/`);
  await page.evaluate(() => document.fonts.ready);
  for (const theme of ["dark", "light"]) {
    await page.evaluate((value) => (document.documentElement.dataset.uTheme = value), theme);
    await page.locator("#get-started").screenshot({ path: test.info().outputPath(`overview-${theme}.png`) });
  }
  // The demos live on the components page.
  await page.goto(`${site}/components/`);
  const slider = page.locator("#slider-demo");
  await slider.evaluate((input) => {
    input.value = "25";
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await expect(slider).toHaveCSS("--u-slider-progress", "25%");
  const map = page.locator("[data-doc-map]");
  await map.scrollIntoViewIfNeeded();
  await expect(map.locator(".u-map-marker")).toHaveCount(3);
  await map.getByRole("button", { name: /Select Courtyard/ }).click();
  await expect(page.locator("[data-doc-map-status]")).toHaveText(/Selected Courtyard/);
  await page.locator("#gallery .u-gallery__open").first().click();
  await expect(page.locator("#photo-viewer")).toBeVisible();
  await page.keyboard.press("Escape");
});

test("fullscreen sample photos remain labeled and captions clear the viewport edge", async ({ page }) => {
  await page.route("https://tiles.openfreemap.org/styles/*", (route) =>
    route.fulfill({ json: { version: 8, sources: {}, layers: [] } }),
  );
  await page.goto(`${site}/playground/examples/map-list.html`);
  await showPhoneList(page);
  await page.locator('[data-u-select="courtyard"]').click();
  await page.locator(".u-map__sheet .u-gallery__open >> nth=0").click();
  const gallery = page.getByRole("dialog", { name: "Property photo gallery" });
  await expect(gallery).toBeVisible();
  await expect(page.locator("#gallery-caption")).toHaveText(/AI-generated sample/);
  const caption =
    page.viewportSize().width <= 700
      ? gallery.locator(".u-viewer__stack figcaption").first()
      : page.locator("#gallery-caption");
  await expect(caption).toHaveText(/AI-generated sample/);
  const clearance = await caption.evaluate((caption) => innerHeight - caption.getBoundingClientRect().bottom);
  expect(clearance).toBeGreaterThanOrEqual(24);
  await page.keyboard.press("Escape");
  await expect(gallery).toBeHidden();
  await expect(page.locator('[data-u-select="courtyard"]')).toHaveAttribute("aria-current", "true");
});
