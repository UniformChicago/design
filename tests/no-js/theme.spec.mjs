import { test, expect } from "@playwright/test";
import { SITE } from "../support/browser.mjs";

test("no-JS: the theme builder says it needs JavaScript and points to the CLI and docs", async ({ page }) => {
  await page.goto(SITE + "/theme/");
  await expect(page.getByRole("heading", { name: "The builder needs JavaScript" })).toBeVisible();
  await expect(page.locator('.t-nojs a[href$="scripts/brand.mjs"]')).toBeVisible();
  await expect(page.locator('.t-nojs a[href$="docs/theming.md"]')).toBeVisible();
  await expect(page.locator("#t-app")).toBeHidden();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth),
  ).toBe(true);
});
