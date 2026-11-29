import { test, expect } from "@playwright/test";
import { example, openData, fitsWidth } from "../support/data.mjs";

// Scripts off: every navigation and feedback component still shows its content. Tabs are panels under
// their headings, the header list is always visible, a sheet is inline content its opener links to, a
// popover opens natively, and nothing a script would add appears.
const open = (page, body, options = {}) =>
  openData(page, body, { scripts: ["strings.js", "interactions.js"], ...options });

test("tabs: every panel shows under its own heading, and no tab list", async ({ page }) => {
  await open(page, example("tabs"));
  await expect(page.getByRole("tab")).toHaveCount(0);
  for (const name of ["Overview", "Costs", "Documents"])
    await expect(page.getByRole("heading", { name })).toBeVisible();
});

test("header navigation: the list is always visible and the toggle hidden, also on a phone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 700 });
  await open(page, example("navbar"));
  await expect(page.locator(".u-navbar__toggle")).toBeHidden();
  for (const name of ["Buy", "Rent", "Sell", "About"])
    await expect(page.getByRole("link", { name })).toBeVisible();
  expect(await fitsWidth(page)).toBe(true);
});

test("sheet: the content is inline and its opener is a link to it; the close button stays hidden", async ({
  page,
}) => {
  await open(page, example("sheet"));
  await expect(page.getByRole("heading", { name: "Filters" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Filters" })).toHaveAttribute("href", "#sheet-filters");
  await expect(page.getByRole("button", { name: "Show results" })).toBeHidden();
});

test("popover: the button opens it without a script", async ({ page }) => {
  await open(page, example("popover"));
  await page.getByRole("button", { name: "About this price" }).click();
  await expect(page.locator("#popover-price")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("#popover-price")).toBeHidden();
});

test("tooltip: hidden, but the control is still described", async ({ page }) => {
  await open(page, example("tooltip"));
  await expect(page.getByRole("button", { name: "Save search" })).toHaveAccessibleDescription(
    /kept on this device/,
  );
});

test("breadcrumbs, pagination, skeleton and progress render without a script", async ({ page }) => {
  await open(
    page,
    example("breadcrumbs") + example("pagination") + example("skeleton") + example("progress"),
  );
  await expect(page.getByRole("navigation", { name: "Breadcrumb" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Next" })).toBeVisible();
  await expect(page.locator(".u-skeleton").first()).toBeVisible();
  await expect(page.getByRole("progressbar", { name: "Example upload" })).toBeVisible();
});
