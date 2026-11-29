import { test, expect } from "@playwright/test";
import { SITE, dismissWhenSettled, showPhoneList } from "./support/browser.mjs";
const dismissBySnap = dismissWhenSettled;
test.describe("phone overlays", () => {
  // Phone gestures need touch input on every engine, desktop WebKit and Firefox included.
  test.use({ hasTouch: true });
  test("mobile Playground overlays fit the phone and all photos scroll without arrows", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.route("https://tiles.openfreemap.org/styles/*", (route) =>
      route.fulfill({ json: { version: 8, sources: {}, layers: [] } }),
    );
    await page.goto(SITE + "/playground/#map-list");
    const frame = page.locator("#live-preview");
    const live = page.frameLocator("#live-preview");
    await showPhoneList(live);
    await live.locator('[data-u-select="courtyard"]').click();
    await expect(frame).toHaveClass(/g-preview-fullscreen/);
    // The details are the listing card's pieces and the shared sheet, not the u-property facts block.
    await expect(live.locator(".u-property")).toHaveCount(0);
    expect(await frame.boundingBox()).toEqual({ x: 0, y: 0, width: 390, height: 844 });
    await live.locator("[data-u-selection-save]").scrollIntoViewIfNeeded();
    await page.screenshot({ path: test.info().outputPath("mobile-property-details.png") });
    await live.locator(".u-map__sheet .u-gallery__open >> nth=0").click();
    const modal = live.locator("#gallery-modal");
    await expect(modal).toBeVisible();
    await expect(modal.locator(".u-viewer__nav--next")).toBeHidden();
    await expect(modal.locator(".u-viewer__nav--prev")).toBeHidden();
    const images = modal.locator(".u-viewer__stack img");
    await expect(images).toHaveCount(3);
    await expect(live.locator("#gallery-image")).toBeHidden();
    // The first photo sits under the bar that holds the grab handle (centered in it) and the close control.
    const photoTop = (await images.first().boundingBox()).y;
    expect(photoTop).toBeGreaterThanOrEqual(44);
    expect(photoTop).toBeLessThan(72);
    await expect(images.first()).toHaveCSS("user-select", "none");
    await expect(images.first()).toHaveAttribute("draggable", "false");
    await images.last().scrollIntoViewIfNeeded();
    await expect(images.last()).toBeInViewport();
    await expect(modal.locator(".u-viewer__close")).toBeVisible();
    await expect(modal.locator(".u-viewer__close")).toHaveCSS("clip-path", "none");
    await page.screenshot({ path: test.info().outputPath("mobile-gallery.png") });
    // Settling on the dismissed snap position closes the viewer; the sheet sits below the top meanwhile.
    await dismissBySnap(modal);
    expect((await modal.locator(".u-viewer__content").boundingBox()).y).toBeGreaterThan(5);
    expect((await modal.boundingBox()).y).toBe(0);
    await expect(modal).toBeHidden();
    await expect(frame).toHaveClass(/g-preview-fullscreen/);
    const details = live.locator(".u-map__sheet");
    const closingFrames = details.evaluate(
      (element) =>
        new Promise((resolve) => {
          const frames = [];
          const started = performance.now();
          const record = () => {
            const closed = !element.querySelector("[data-u-selection-empty]").hidden;
            frames.push({ closed, visible: element.getClientRects().length > 0 });
            if (performance.now() - started < 650) requestAnimationFrame(record);
            else resolve(frames);
          };
          record();
        }),
    );
    await dismissBySnap(live.locator(".u-sheet__dialog"));
    await expect(frame).not.toHaveClass(/g-preview-fullscreen/);
    const frames = await closingFrames;
    expect(frames.some((frame) => frame.closed)).toBe(true);
    expect(frames.filter((frame) => frame.closed && frame.visible)).toEqual([]);
    await expect(page.locator("body")).not.toHaveClass(/g-preview-open/);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await live.locator('[data-u-select="courtyard"]').click();
    await expect(frame).toHaveClass(/g-preview-fullscreen/);
    await expect(live.locator(".u-map__sheet")).toHaveAttribute("data-u-state", "peek");
    await expect
      .poll(() => live.locator(".u-sheet__dialog").evaluate((element) => element.scrollTop))
      .toBeGreaterThan(100);
    await dismissBySnap(live.locator(".u-sheet__dialog"));
    await expect(frame).not.toHaveClass(/g-preview-fullscreen/);
    for (const theme of ["light", "dark"]) {
      await page.goto("/gallery/index.html");
      await page.evaluate((value) => (document.documentElement.dataset.uTheme = value), theme);
      await page.locator(`label:has([data-theme-choice="${theme}"])`).click();
      await page.screenshot({ path: test.info().outputPath(`gallery-${theme}.png`) });
    }
  });
});

test("desktop photo viewer retains one photo and arrow navigation", async ({ page }, info) => {
  test.skip(Boolean(info.project.use.hasTouch), "Desktop pointer controls");
  await page.goto(SITE + "/playground/examples/map-list.html");
  await page.locator('[data-u-select="courtyard"]').click();
  await page.locator(".u-map__sheet .u-gallery__open >> nth=0").click();
  const image = page.locator("#gallery-image");
  await expect(image).toBeVisible();
  await expect(page.locator(".u-viewer__stack")).toBeHidden();
  const before = await image.getAttribute("src");
  await page.getByRole("button", { name: "Next image" }).click();
  await expect(image).not.toHaveAttribute("src", before);
});
