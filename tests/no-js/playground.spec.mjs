import { test, expect } from "@playwright/test";
import { SITE } from "../support/browser.mjs";

// With scripts off the Playground keeps its picker as real links to static previews, hides the controls that
// need scripts, and shows the HTML as plain text.
test("no-JS Playground: patterns are links, JS-only controls are hidden, the HTML is a code block", async ({
  page,
}) => {
  await page.goto(SITE + "/playground/");
  const links = page.locator("a[data-preset]");
  expect(await links.count()).toBeGreaterThan(10);
  for (const href of await links.evaluateAll((as) => as.map((a) => a.getAttribute("href"))))
    expect(href).toMatch(/^preview\/[\w-]+\.html$/);
  for (const selector of ["#copy", "#reset", ".g-controls", "#customize-toggle", "#editor"])
    await expect(page.locator(selector)).toBeHidden();
  await expect(page.locator(".g-code")).toBeVisible();
  expect(await page.locator(".g-code").innerText()).toContain("<");
  await page.locator('a[data-preset="records"]').click();
  await expect(page).toHaveURL(/playground\/preview\/records\.html$/);
  await expect(page.getByRole("heading", { level: 1, name: "Record list" })).toBeVisible();
  await expect(page.locator(".g-code")).toContainText("u-table");
  await page.getByRole("link", { name: "← Playground" }).click();
  await expect(page.locator("#workspace")).toBeVisible();
});

test("no-JS: a full-page pattern's static preview shows the live page and its HTML", async ({ page }) => {
  await page.goto(SITE + "/playground/preview/map-list.html");
  await expect(page.locator("iframe.g-static-frame")).toBeVisible();
  await expect(page.locator(".g-code")).toContainText("data-u-map-list");
});
