import { test, expect, devices } from "@playwright/test";
import { SITE } from "../support/browser.mjs";
import { inPage } from "./in-page.mjs";
import { matches } from "../../scripts/visual-critic/pages.mjs";

// These states have no allowlist: surfaces created by an interaction must satisfy the same visual rules.
const enabled = ["opaque", "media", "icons", "overflow"];
for (const width of [390, 768, 1440])
  for (const theme of ["light", "dark"])
    test(`interaction surfaces at ${width}px ${theme}`, async ({ browser }, info) => {
      test.skip(info.project.name === "visual-iphone" && width !== 390, "Phone width only");
      test.skip(
        !matches("/playground/examples/map-list.html", process.env.VISUAL_PAGES),
        "Map interaction scope",
      );
      const iphone = info.project.name === "visual-iphone";
      const { defaultBrowserType, ...profile } =
        devices[width === 390 ? (iphone ? "iPhone 15" : "Pixel 7") : "Desktop Chrome"];
      const context = await browser.newContext({
        ...profile,
        viewport: { width, height: width === 390 ? 844 : 900 },
        colorScheme: theme,
        reducedMotion: "reduce",
        serviceWorkers: "block",
      });
      const page = await context.newPage();
      try {
        await page.route("https://tiles.openfreemap.org/styles/*", (route) =>
          route.fulfill({ json: { version: 8, sources: {}, layers: [] } }),
        );
        const check = async (state) => {
          const failures = await page.evaluate(inPage, { enabled, width });
          await page.screenshot({ path: info.outputPath(`${state}-${width}-${theme}.png`) });
          expect(failures, `${state}: ${JSON.stringify(failures)}`).toEqual([]);
        };
        await page.goto(SITE + "/playground/examples/map-list.html");
        // Below the desktop split the map and the list are alternate views; choose the list to reach the cards.
        if (width < 1024) await page.locator('[data-u-map-view="list"]').check({ force: true });
        await page.locator('[data-u-select="bungalow"]').click();
        await expect(page.locator("[data-u-selection-facts]")).toBeVisible();
        await check("selected-home");
        if (width === 390) await page.locator(".u-sheet__handle").click();
        if (width === 390) await page.locator("[data-u-selection-save]").scrollIntoViewIfNeeded();
        else
          await page
            .locator("[data-u-selection-facts]")
            .evaluate((body) => (body.scrollTop = body.scrollHeight));
        await check("details-scrolled");
        const property = "/playground/examples/property-bungalow.html";
        await page.locator(".u-map__sheet .u-gallery__open").first().click();
        await expect(page.locator("#gallery-modal")).toBeVisible();
        await check("photo-viewer");
        await page.goto(new URL(property, SITE + "/playground/examples/map-list.html").href);
        await page.getByRole("link", { name: "Request a showing", exact: true }).click();
        await expect(page.locator("#showing-dialog")).toBeVisible();
        await check("showing-form");
      } finally {
        await context.close();
      }
    });
