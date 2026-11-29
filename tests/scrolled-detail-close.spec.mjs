import { test, expect } from "@playwright/test";
import { SITE } from "./support/browser.mjs";
test("scrolled mobile details close without moving the preview or leaving header content", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 600 });
  await page.goto(SITE + "/playground/#map-list");
  const preview = page.locator("#live-preview");
  const live = page.frameLocator("#live-preview");
  await live.locator('[data-u-map-view="list"]').check({ force: true });
  const card = live.locator('[data-u-select="courtyard"]');
  await card.scrollIntoViewIfNeeded();
  const before = await preview.boundingBox();
  const scroll = await page.evaluate(() => scrollY);
  await card.click();
  await expect(preview).toHaveClass(/g-preview-fullscreen/);
  const details = live.locator(".u-sheet__dialog");
  const sheet = live.locator(".u-map__sheet");
  await expect(sheet).toHaveAttribute("data-u-state", "peek");
  await page.waitForTimeout(350);
  await details.evaluate((e) => (e.scrollTop = e.scrollHeight));
  expect(await details.evaluate((e) => e.scrollTop)).toBeGreaterThan(0);
  await live.locator("#map-sheet-title").focus();
  await page.keyboard.press("Escape");
  await expect(preview).not.toHaveClass(/g-preview-fullscreen/);
  await page.waitForTimeout(400);
  const after = await preview.boundingBox();
  expect(Math.abs(after.height - before.height)).toBeLessThan(2);
  expect(Math.abs(after.y - before.y)).toBeLessThan(2);
  expect(Math.abs((await page.evaluate(() => scrollY)) - scroll)).toBeLessThan(2);
  await expect(details).toBeHidden();
  await card.click();
  // Reopening places the sheet at its peek snap position: the top part of the sheet shows, with the
  // page above it.
  await expect(sheet).toHaveAttribute("data-u-state", "peek");
  await expect.poll(() => sheet.evaluate((e) => e.getBoundingClientRect().top)).toBeGreaterThan(150);
});

test("a tap leaves no sticky hover and no flag, and keyboard focus is visible afterwards", async ({
  page,
}, info) => {
  test.skip(!info.project.use.hasTouch, "Requires a touch pointer");
  await page.goto(SITE + "/playground/examples/map-list.html");
  await page.locator("#property-kind").selectOption("House");
  const filter = page.getByRole("button", { name: "Clear", exact: true });
  const baseline = await filter.evaluate((e) => ({
    color: getComputedStyle(e).color,
    background: getComputedStyle(e).backgroundColor,
  }));
  await filter.tap();
  await expect(page.locator("html")).not.toHaveAttribute("data-u-touch", /.*/);
  // The tap cleared the filter (the button is disabled now); filter again so the same button can be compared.
  await page.locator("#property-kind").selectOption("House");
  expect(
    await filter.evaluate((e) => ({
      color: getComputedStyle(e).color,
      background: getComputedStyle(e).backgroundColor,
    })),
  ).toEqual(baseline);
  await page.keyboard.press("Tab");
  await expect(page.locator(":focus")).toHaveCSS("outline-style", "solid");
});
test("property share pages expose photo metadata without scripts and generic pages retain the default", async ({
  page,
}) => {
  for (const [id, photo] of [
    ["courtyard", "courtyard/exterior-960"],
    ["bungalow", "bungalow/exterior-front-960"],
  ]) {
    const response = await page.request.get(`${SITE}/playground/examples/property-${id}.html`);
    expect(response.status()).toBe(200);
    const html = await response.text();
    expect(html).toContain(
      `property="og:image" content="https://design.uniformrealestate.com/media/${photo}.jpg"`,
    );
    expect(html).toContain(`data-u-listing="${id}"`);
    const image = await page.request.get(`${SITE}/media/${photo}.jpg`);
    expect(image.status()).toBe(200);
    expect(image.headers()["content-type"]).toContain("image/jpeg");
  }
  const home = await page.request.get(SITE + "/");
  expect(await home.text()).toContain(
    'property="og:image" content="https://design.uniformrealestate.com/og.png"',
  );
});
