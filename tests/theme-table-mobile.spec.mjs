import { test, expect } from "@playwright/test";
import { SITE, allowClipboard } from "./support/browser.mjs";

for (const width of [320, 390]) {
  test(`theme variables stay readable and copy resets at ${width}px`, async ({
    page,
    context,
    browserName,
  }) => {
    await allowClipboard(context, browserName);
    await page.setViewportSize({ width, height: 844 });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(SITE + "/components/#theme");
    await page.locator("#theme .s-fold > summary").click();
    const table = page.locator(".s-theme-table");
    await table.scrollIntoViewIfNeeded();
    const names = await table.locator("code").evaluateAll((codes) =>
      codes.map((code) => ({
        height: code.getBoundingClientRect().height,
        lineHeight: parseFloat(getComputedStyle(code).lineHeight),
      })),
    );
    expect(names.length).toBeGreaterThan(5);
    for (const name of names) expect(name.height).toBeLessThanOrEqual(name.lineHeight + 1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const copy = table.locator("button[data-copy]").first();
    await copy.click();
    await expect(copy).toHaveAttribute("data-u-state", "copied");
    await expect(copy).not.toHaveAttribute("data-u-state", "copied");
    expect(errors).toEqual([]);
    for (const theme of ["dark", "light"]) {
      await page.evaluate((value) => (document.documentElement.dataset.uTheme = value), theme);
      await table.screenshot({ path: test.info().outputPath(`tokens-${theme}.png`) });
    }
  });
}
