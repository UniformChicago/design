import { test, expect } from "@playwright/test";
import { SITE } from "../support/browser.mjs";

// With scripts off, every documented page still shows its content and keeps no section hidden that the
// scripted page would reveal. Pattern-specific no-JS behavior is tested beside each pattern.

for (const path of [
  "/",
  "/components/",
  "/playground/",
  "/workflows/",
  "/workflows/map.html",
  "/workflows/states.html",
  "/workflows/workspace.html",
  "/workflows/dashboard.html",
  "/workflows/calculator.html",
])
  test(`no-JS ${path} renders its main content`, async ({ page }) => {
    const response = await page.goto(SITE + path);
    expect(response.ok()).toBe(true);
    await expect(page.locator("main").first()).toBeVisible();
    expect(await page.locator("main").first().innerText()).not.toBe("");
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth),
    ).toBe(true);
  });

test("no-JS: the home is its finished story and links to the components page", async ({ page }) => {
  await page.goto(SITE + "/");
  await expect(page.getByRole("link", { name: "Browse components" }).first()).toHaveAttribute(
    "href",
    "components/",
  );
  // Every demo is its finished state: the result in words, the brief in full, the steps done, the install command.
  await expect(page.locator(".h-find__count > span:visible")).toHaveText("2 homes match");
  await expect(page.locator(".h-find__cards > li:visible")).toHaveCount(2);
  await expect(page.locator('[data-h-demo="deal"] .u-tag:visible', { hasText: "Accepted" })).toBeVisible();
  await expect(page.locator('[data-h-demo="deal"] details')).toHaveJSProperty("open", true);
  await expect(page.locator(".h-bubble")).toContainText("It must work well on a phone.");
  await expect(page.locator('.h-run__steps [data-u-complete="true"]')).toHaveCount(4);
  await expect(page.locator(".h-run__result")).toBeVisible();
  await expect(page.locator("[data-h-replay]:visible")).toHaveCount(0);
  await expect(page.locator("#get-started pre code").first()).toContainText("npm install");
  await page.getByRole("link", { name: "Browse components" }).first().click();
  await expect(page).toHaveURL(/\/components\/$/);
  await expect(page.locator("#tags")).toHaveCount(1);
});
