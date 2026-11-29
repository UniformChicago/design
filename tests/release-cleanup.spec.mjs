import { test, expect } from "@playwright/test";
import { SITE, dismissWhenSettled, showPhoneList } from "./support/browser.mjs";
const swipe = dismissWhenSettled;
test.describe("gallery swipe", () => {
  // Phone gestures need touch input on every engine, desktop WebKit and Firefox included.
  test.use({ hasTouch: true });
  test("component gallery locks scrolling and closes once it settles dismissed; compact code and timeline stay clean", async ({
    page,
    browserName,
    isMobile,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(SITE + "/components/");
    await expect(page.locator(".s-code--single code").first()).toHaveCSS("font-size", /^14\.5\d*px$/);
    await expect(page.locator(".u-activity").first()).toHaveCSS("border-left-width", "0px");
    await page.locator("#gallery .u-gallery__open").first().click();
    const modal = page.locator("#photo-viewer");
    await expect(modal).toBeVisible();
    await expect(page.locator("html")).toHaveCSS("overflow-y", "hidden");
    // Mobile WebKit has no wheel input; there the lock is checked on a real device.
    if (!(browserName === "webkit" && isMobile)) {
      const before = await page.evaluate(() => scrollY);
      await page.mouse.wheel(0, 400);
      await page.waitForTimeout(100);
      expect(await page.evaluate(() => scrollY)).toBe(before);
    }
    // Let the wheel's smooth scroll finish, so the jump to the dismissed position is the last scroll.
    await expect
      .poll(async () => {
        const first = await modal.evaluate((element) => element.scrollTop);
        await page.waitForTimeout(150);
        return first === (await modal.evaluate((element) => element.scrollTop));
      })
      .toBe(true);
    await swipe(modal);
    await expect(modal).toBeHidden();
    await expect(page.locator("html")).not.toHaveCSS("overflow-y", "hidden");
    for (const theme of ["light", "dark"]) {
      await page.evaluate((value) => (document.documentElement.dataset.uTheme = value), theme);
      await page.locator("#releases").scrollIntoViewIfNeeded();
      await page.screenshot({ path: test.info().outputPath(`components-${theme}.png`) });
    }
  });
});
test("context trigger toggles, native sharing uses the selected property and fallback copies its link", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "share", {
      configurable: true,
      value: async (data) => {
        window.shared = data;
      },
    });
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: async (text) => {
          window.copied = text;
        },
      },
    });
  });
  await page.goto(SITE + "/playground/examples/map-list.html");
  await showPhoneList(page);
  const trigger = page.locator('[data-u-record="courtyard"] .u-context-trigger');
  const menu = page.locator("#property-context");
  await trigger.click();
  await expect(menu).toBeVisible();
  // A menu is not modal: the page behind it keeps scrolling (only modal dialogs lock it).
  await expect(page.locator("html")).not.toHaveCSS("overflow-y", "hidden");
  await trigger.click();
  await expect(menu).toBeHidden();
  await trigger.click();
  await menu.getByRole("menuitem", { name: "Share property" }).click();
  const data = await page.evaluate(() => window.shared);
  expect(data.title).toBe("The Cedar & Glass Courtyard Residence");
  // The shared link opens the property inside Playground, not a bare example page.
  expect(data.url).toBe(SITE + "/playground/#map-list/property-courtyard");
  await expect(menu).toBeHidden();
  await page.evaluate(() => Object.defineProperty(navigator, "share", { value: undefined }));
  await trigger.click();
  await menu.getByRole("menuitem", { name: "Share property" }).click();
  expect(await page.evaluate(() => window.copied)).toBe(data.url);
  await page.goto(data.url);
  await expect(page.locator("#property-detail")).toBeVisible();
  await expect(page.frameLocator("#property-frame").locator(".u-listing__title")).toHaveText(
    "The Cedar & Glass Courtyard Residence",
  );
});
test.describe("details swipe", () => {
  // Phone gestures need touch input on every engine, desktop WebKit and Firefox included.
  test.use({ hasTouch: true });
  test("closing mobile details leaves the Playground background in place", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(SITE + "/playground/#map-list");
    const preview = page.locator("#live-preview");
    const live = page.frameLocator("#live-preview");
    await live.locator('[data-u-select="courtyard"]').scrollIntoViewIfNeeded();
    const position = await page.evaluate(() => scrollY);
    const documentHeight = await page.evaluate(() => document.documentElement.scrollHeight);
    await live.locator('[data-u-select="courtyard"]').click();
    await expect(preview).toHaveClass(/g-preview-fullscreen/);
    expect(
      Math.abs((await page.evaluate(() => document.documentElement.scrollHeight)) - documentHeight),
    ).toBeLessThan(2);
    // The sheet can still be placing itself when the first swipe lands (Firefox): swipe again until it is closed.
    await expect(async () => {
      if (/g-preview-fullscreen/.test((await preview.getAttribute("class")) ?? ""))
        await swipe(live.locator(".u-sheet__dialog"));
      await expect(preview).not.toHaveClass(/g-preview-fullscreen/, { timeout: 1500 });
    }).toPass({ timeout: 10000 });
    await page.waitForTimeout(350);
    expect(Math.abs((await page.evaluate(() => scrollY)) - position)).toBeLessThan(2);
    await expect(page.locator(".g-overlay-spacer")).toHaveCount(0);
  });
});
