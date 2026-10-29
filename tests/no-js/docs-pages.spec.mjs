import { test, expect } from "@playwright/test";
import { SITE } from "../support/browser.mjs";

// Without scripts the search stays hidden and the "All components" link leads to the plain list of every page.
test("no-JS: the search is hidden, 'All components' links to the full list, every page is a link", async ({
  page,
}) => {
  await page.goto(SITE + "/docs/status/");
  await expect(page.locator("[data-s-search]").first()).toBeHidden();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Tag and status/);
  await page.getByRole("link", { name: "All components" }).first().click();
  await expect(page).toHaveURL(/\/docs\/$/);
  const links = page.locator(".dp-index__link");
  expect(await links.count()).toBeGreaterThan(60);
  await links.filter({ hasText: "Tabs" }).first().click();
  await expect(page).toHaveURL(/\/docs\/tabs\/$/);
  await expect(page.getByRole("heading", { name: "Demo" })).toBeVisible();
});
