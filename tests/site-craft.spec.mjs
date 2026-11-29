import { test, expect } from "@playwright/test";
import { SITE } from "./support/browser.mjs";

for (const width of [390, 1440]) {
  test(`theme preview has useful content before scripts load at ${width}px`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width, height: 1000 } });
    const page = await context.newPage();
    let release;
    const pending = new Promise((resolve) => {
      release = resolve;
    });
    await page.route("**/theme/theme.js*", async (route) => {
      await pending;
      await route.continue();
    });
    await page.goto(SITE + "/theme/", { waitUntil: "commit" });
    await expect(page.locator("#t-stage-light")).toBeVisible();
    for (const mode of ["light", "dark"]) {
      await expect(page.locator(`#t-stage-${mode} .u-card`)).toHaveCount(3);
      // Below 1600px the builder shows one mode at a time (light first); the dark stage waits for "Dark" or "Both".
      if (mode === "dark" && width < 1600) await expect(page.locator("#t-stage-dark")).toBeHidden();
      else expect((await page.locator(`#t-stage-${mode}`).boundingBox()).height).toBeGreaterThan(300);
    }
    await expect(page.locator("#t-install")).not.toBeEmpty();
    await expect(page.locator("#t-samples button:disabled")).toHaveCount(3);
    const desktop = width >= 768;
    if (desktop) {
      await expect(page.locator("#t-upload")).toBeVisible();
      expect((await page.locator("#t-samples").boundingBox()).height).toBeGreaterThan(60);
    } else await expect(page.locator("#t-form")).not.toBeVisible();
    const before = desktop ? await page.locator("#t-upload").boundingBox() : null;
    const heading = desktop ? await page.locator("#t-start-title").boundingBox() : null;
    const vision = await page.locator("#t-vision").boundingBox();
    release();
    await expect(page.locator("#t-vision")).toHaveAttribute("aria-busy", "false", { timeout: 30000 });
    const after = await page.locator("#t-upload").boundingBox();
    const readyVision = await page.locator("#t-vision").boundingBox();
    if (desktop) {
      expect(Math.abs(after.y - before.y)).toBeLessThan(2);
      expect(Math.abs((await page.locator("#t-start-title").boundingBox()).y - heading.y)).toBeLessThan(2);
    } else await expect(page.locator("#t-form")).not.toBeVisible();
    expect(Math.abs(readyVision.y - vision.y)).toBeLessThan(2);
    await expect(page.locator('input[name="t-mode"][value="light"]')).toBeChecked();
    await context.close();
  });

  test(`theme setup alignment and plain role table at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto(SITE + "/theme/");
    // One mode by default below 1600px (both side by side from there up).
    await expect(page.locator('input[name="t-mode"][value="light"]')).toBeChecked();
    await expect(page.locator("#t-vision")).toHaveAttribute("aria-busy", "false", { timeout: 30000 });
    const disclosure = await page.locator("#t-dev").boundingBox();
    const install = await page.locator("#t-install").locator("..").boundingBox();
    expect(Math.abs(disclosure.x - install.x)).toBeLessThan(2);
    await expect(page.locator(".t-locked__table")).toHaveCSS("background-image", "none");
  });
}

test("a property deep link opens its full detail inside Playground", async ({ page }) => {
  await page.goto(SITE + "/playground/#map-list/property-bungalow");
  await expect(page.locator("#property-detail")).toBeVisible();
  await expect(page.frameLocator("#property-frame").locator(".u-listing__title")).toHaveText(
    "The Northfield Brick Bungalow",
  );
  await page.getByRole("button", { name: "Close property details", exact: true }).click();
  await expect(page.locator("#property-detail")).not.toBeVisible();
  await expect(page.locator(".g-library")).toHaveCount(1);
});
