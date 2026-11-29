import { test, expect } from "@playwright/test";
import { SITE } from "../support/browser.mjs";

// With scripts off no theme attribute is set, so the kit's prefers-color-scheme CSS follows the device.
for (const scheme of ["light", "dark"])
  test(`no-JS: pages follow the device setting (${scheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    for (const path of ["/", "/playground/examples/multi-step-intake.html"]) {
      await page.goto(SITE + path);
      await expect(page.locator("html")).not.toHaveAttribute("data-u-theme", /.*/);
      const bright = await page.evaluate(() => {
        const [r, g, b] = getComputedStyle(document.body)
          .backgroundColor.match(/[\d.]+/g)
          .map(Number);
        return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
      });
      if (scheme === "light") expect(bright).toBeGreaterThan(0.6);
      else expect(bright).toBeLessThan(0.3);
    }
  });
