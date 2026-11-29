import { test, expect } from "@playwright/test";
import { SITE } from "./support/browser.mjs";

for (const width of [390, 768, 1024, 1440]) {
  test(`dashboard warning marker aligns with the heading's first line at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.addInitScript(() => localStorage.setItem("u-docs-theme", "dark"));
    await page.goto(SITE + "/playground/previews/status-dashboard.html");
    const offset = await page.locator("#hero").evaluate((panel) => {
      const heading = panel.querySelector("h2");
      const marker = getComputedStyle(panel, "::before");
      const markerY =
        panel.getBoundingClientRect().top +
        parseFloat(getComputedStyle(panel).borderTopWidth) +
        parseFloat(marker.top) +
        parseFloat(marker.height) / 2;
      const lineY =
        heading.getBoundingClientRect().top + parseFloat(getComputedStyle(heading).lineHeight) / 2;
      return Math.abs(markerY - lineY);
    });
    expect(offset).toBeLessThan(2);
  });

  test(`fifth landing demo shows a selected home and working photo viewer at ${width}px`, async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.addInitScript(() => localStorage.setItem("u-docs-theme", "dark"));
    await page.route("**/home.js*", async (route) => {
      const response = await route.fetch();
      // Start at session five and skip terminal typing; interaction code and its viewing intervals stay real.
      const source = (await response.text())
        .replace("let currentSession = 0;", "let currentSession = 4;")
        .replace("await wait(ms, signal);", "await wait(0, signal);");
      await route.fulfill({ response, body: source });
    });
    await page.route("https://tiles.openfreemap.org/styles/*", (route) =>
      route.fulfill({ json: { version: 8, sources: {}, layers: [] } }),
    );
    await page.goto(SITE + "/");
    const host = page.locator('.h-window[data-h-pattern="map-list"][data-h-pane="2"]');
    await expect(host).toBeVisible({ timeout: 30000 });
    const demo = page.frameLocator(".h-run__frame");
    await expect(demo.locator("[data-u-selection-title]")).toHaveText("The Northfield Brick Bungalow", {
      timeout: 15000,
    });
    const size = await host.locator(".h-window__body").boundingBox();
    const frame = await page.locator(".h-run__frame").boundingBox();
    if (width < 768) {
      await expect(demo.locator(".u-map__sheet")).toHaveAttribute("data-u-state", "expanded");
      expect(Math.abs(size.width - frame.width)).toBeLessThan(2);
    } else {
      await expect(host.locator(".h-term")).toBeVisible();
      expect(Math.abs(frame.width - size.width / 2)).toBeLessThan(2);
    }
    await page.screenshot({ path: testInfo.outputPath("selected-home.png") });
    await expect(demo.locator(".u-viewer[open]")).toBeVisible();
    const view = await demo.locator(".u-viewer[open]").boundingBox();
    expect(view.y).toBeGreaterThanOrEqual(frame.y - 1);
    expect(view.y + view.height).toBeLessThanOrEqual(frame.y + frame.height + 1);
    await page.screenshot({ path: testInfo.outputPath("photo-viewer.png") });
    await expect(demo.locator(".u-viewer[open]")).toHaveCount(0);
    await expect(demo.locator("[data-u-selection-title]")).toHaveText(
      "The Cedar & Glass Courtyard Residence",
    );
  });
}
