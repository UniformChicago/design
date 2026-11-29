import { test, expect } from "@playwright/test";
import { SITE } from "../support/browser.mjs";

// With scripts off, every documented page still shows its content and keeps no section hidden that the
// scripted page would reveal. Pattern-specific no-JS behavior is tested beside each pattern.

for (const path of [
  "/",
  "/components/",
  "/playground/",
  "/playground/examples/multi-step-intake.html",
  "/playground/examples/map-list.html",
  "/playground/examples/component-states.html",
  "/playground/examples/searchable-collection.html",
  "/playground/examples/status-dashboard.html",
  "/playground/examples/calculator.html",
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
  await expect(page.getByRole("link", { name: "Components", exact: true }).first()).toHaveAttribute(
    "href",
    "./components/",
  );
  // Every demo is its finished state: the result in words, the brief in full, the steps done, the install command.
  await expect(page.locator(".h-bubble")).toContainText("It must work well on a phone.");
  await expect(page.locator('.h-run__steps [data-u-complete="true"]')).toHaveCount(4);
  await expect(page.locator(".h-run__result")).toBeVisible();
  await expect(page.locator("[data-h-replay]:visible")).toHaveCount(0);
  await expect(page.locator("#get-started pre code").first()).toContainText("npm install");
  await page.getByRole("link", { name: "Components", exact: true }).first().click();
  await expect(page).toHaveURL(/\/components\/$/);
  await expect(page.locator("#tags")).toHaveCount(1);
});
