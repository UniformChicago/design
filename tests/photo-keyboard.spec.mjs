import { test, expect } from "@playwright/test";
import { SITE } from "./support/browser.mjs";

// The details sheet's photos are links to their files: a keyboard reaches them, Enter opens the viewer at that
// photo, and Escape returns focus to it. The fixture pages stay out of search results, and the sample tour
// scrolls with its buttons and arrow keys and counts its rooms.
const map = SITE + "/playground/examples/map-list.html";

test("a details photo opens the viewer from the keyboard and focus returns on close", async ({ page }) => {
  await page.goto(map);
  await page.locator('[data-u-select="courtyard"]').click();
  const links = page.locator("[data-u-selection-facts] a.u-gallery__open");
  await expect(links).toHaveCount(3);
  await expect(links.nth(1)).toHaveAttribute("aria-label", /^Open photo 2 of 3: .*living room/);
  await expect(links.nth(1).locator("img")).toHaveAttribute("alt", /living room/);
  await links.nth(1).focus();
  await page.keyboard.press("Enter");
  const viewer = page.locator("#gallery-modal");
  await expect(viewer).toBeVisible();
  await expect(viewer.locator(".u-viewer__count")).toContainText("2 of 3");
  await page.keyboard.press("Escape");
  await expect(viewer).toBeHidden();
  await expect(links.nth(1)).toBeFocused();
});

test("the fixture pages carry noindex", async ({ page }) => {
  for (const path of ["/workflows/agent-test.html", "/gallery/img/sample_tour.html"]) {
    await page.goto(path);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex");
  }
});

test("the sample tour counts its rooms and moves with buttons and arrow keys", async ({ page }) => {
  await page.goto(SITE + "/gallery/img/sample_tour.html");
  const count = page.locator(".tour-count");
  await expect(count).toHaveText("1 / 3");
  await expect(page.locator(".tour-back")).toBeVisible(); // not framed
  await expect(page.locator("main img").nth(0)).not.toHaveAttribute("loading", "lazy");
  await expect(page.locator("main img").nth(2)).toHaveAttribute("loading", "lazy");
  await page.locator(".tour-next").click();
  await expect(count).toHaveText("2 / 3");
  await page.locator("main").focus();
  await page.keyboard.press("ArrowRight");
  await expect(count).toHaveText("3 / 3");
  await expect(page.locator(".tour-next")).toBeDisabled();
  await page.keyboard.press("ArrowLeft");
  await expect(count).toHaveText("2 / 3");
  await page.locator(".tour-prev").click();
  await expect(count).toHaveText("1 / 3");
});
