import { test, expect } from "@playwright/test";
import { SITE } from "./support/browser.mjs";
import { routes, examplePath, previewPath } from "../build/patterns.mjs";

for (const width of [390, 1440]) {
  test(`Playground begins at the landing page's content inset at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto(SITE + "/");
    const landing = await page
      .locator(".h-main")
      .evaluate(
        (main) =>
          main.firstElementChild.getBoundingClientRect().top -
          document.querySelector("header.u-shell-header").getBoundingClientRect().bottom,
      );
    await page.goto(SITE + "/playground/");
    const playground = await page
      .locator(".g-workspace")
      .evaluate(
        (box) =>
          box.getBoundingClientRect().top -
          document.querySelector("header.u-shell-header").getBoundingClientRect().bottom,
      );
    expect(Math.abs(playground - landing)).toBeLessThanOrEqual(1);
    expect(playground).toBeGreaterThanOrEqual(8);
    expect(playground).toBeLessThanOrEqual(24);
  });
}

test("the Playground owns every full example, preview and return path", async ({ page, request }) => {
  for (const route of routes) {
    await page.goto(SITE + "/" + examplePath(route));
    await expect(page.locator("header.u-shell-header")).toHaveCount(1);
    await expect(page.locator(".u-app__nav")).toHaveCount(0);
    await page.getByRole("link", { name: "Back to Playground", exact: true }).click();
    await expect(page).toHaveURL(SITE + "/playground/#" + route.id);
    // The address changes before the preview frame is pointed at the new pattern, so wait for its source
    // (the previous pattern's frame would otherwise pass the class check below).
    await expect
      .poll(async () => new URL(await page.locator("#live-preview").getAttribute("src"), SITE).pathname)
      .toBe("/" + previewPath(route));
    await expect(page.frameLocator("#live-preview").locator("body")).toHaveClass(/p-live/);
    expect((await request.get(SITE + "/workflows/" + route.file)).status()).toBe(404);
  }
});

test("agent setup commands keep their keyword intact on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 844 });
  await page.goto(SITE + "/agent/");
  const command = page.locator("#cmd-claude");
  await expect(command).toContainText("claude mcp add uniform-design");
  const lines = await command
    .locator(".s-tk-kw")
    .first()
    .evaluate((word) => {
      const range = document.createRange();
      range.selectNodeContents(word);
      return [...range.getClientRects()].filter((rect) => rect.width > 0).length;
    });
  expect(lines).toBe(1);
});
