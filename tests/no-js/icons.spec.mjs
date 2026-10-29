import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";

const manifest = JSON.parse(readFileSync(new URL("../../dist/icons.json", import.meta.url), "utf8"));

test("without a script the icon grid, names, shelves and quickstart show, and each tile links to its file", async ({
  page,
}) => {
  await page.goto(`${process.env.UNIFORM_SITE_URL}/icons/`);
  await expect(page.locator(".ip-tile")).toHaveCount(manifest.count);
  await expect(page.locator("#custom .ip-tile")).toHaveCount(
    manifest.icons.filter((i) => i.source === "custom").length,
  );
  await expect(page.locator('.ip-tile[data-icon="bed"] .ip-tile__name')).toHaveText("bed");
  await expect(page.locator('.ip-tile[data-icon="bed"]')).toHaveAttribute(
    "href",
    /^\.\.\/dist\/icons\/bed\.svg(\?v=[0-9a-f]+)?$/,
  );
  await expect(page.locator("#ip-quick")).toContainText("icons.svg#u-icon-house");
  await expect(page.locator("header.u-shell-header")).toBeVisible();
  await expect(page.locator(".ip-license")).toBeVisible();
  // Controls that need the script stay out of the way instead of sitting dead.
  await expect(page.locator("#ip-toolbar")).toBeHidden();
  await expect(page.locator('[data-copy-target="ip-quick"]')).toBeHidden();
  await expect(page.locator("#s-theme")).toBeHidden();
  const painted = await page.locator('.ip-tile[data-icon="bed"] svg').boundingBox();
  expect(painted.width).toBe(24);
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
});
