import { test, expect } from "@playwright/test";
import { SITE } from "../support/browser.mjs";

// Without scripts the search stays hidden and the "Documentation" link leads to the plain list of every page.
test("no-JS: the search is hidden, 'Documentation' links to the full list, every page is a link", async ({
  page,
}) => {
  await page.goto(SITE + "/docs/status/");
  await expect(page.locator("[data-s-search]").first()).toBeHidden();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Tag and status/);
  await page.getByRole("link", { name: "Documentation" }).first().click();
  await expect(page).toHaveURL(/\/docs\/$/);
  const links = page.locator(".dp-index__link");
  expect(await links.count()).toBeGreaterThan(60);
  await links.filter({ hasText: "Tabs" }).first().click();
  await expect(page).toHaveURL(/\/docs\/tabs\/$/);
  await expect(page.getByRole("heading", { name: "Demo" })).toBeVisible();
  const demo = page.locator('[data-component-demo="tabs"]');
  await expect(demo.locator(".dp-card-control")).toBeHidden();
  await expect(demo.locator(".dp-card-toolbar")).toBeHidden();
  await expect(demo.locator(".s-source__copy")).toBeHidden();
  await demo.locator("summary", { hasText: "HTML" }).click();
  await expect(demo.locator("#tabs-demo-code")).toBeVisible();
});

test("no-JS: confirmation demos provide offer details without a dead dialog opener", async ({ page }) => {
  await page.goto(SITE + "/docs/dialog/");
  const demo = page.locator('[data-component-demo="dialog"]');
  await expect(demo.locator('[data-u-dialog-open="example-dialog"]')).toBeHidden();
  await expect(demo.locator("noscript p")).toContainText("counter offer is $638,000");
  await expect(demo.locator("noscript p")).toContainText("does not accept or change an offer");
});
