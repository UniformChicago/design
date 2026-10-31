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

test("no-JS: the home links to the components page, from the entry cards and the header", async ({
  page,
}) => {
  await page.goto(SITE + "/");
  await expect(page.getByRole("link", { name: "Browse all components" }).first()).toHaveAttribute(
    "href",
    "components/",
  );
  await expect(page.locator('.s-want a[href="components/#tags"]')).toHaveCount(1);
  await page.locator(".s-find__all a").click();
  await expect(page).toHaveURL(/\/components\/$/);
  await expect(page.locator("#tags")).toHaveCount(1);
});
