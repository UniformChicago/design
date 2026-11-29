import { test, expect } from "@playwright/test";
import { openKitPage } from "./support/kit-page.mjs";

const head = '<meta name="viewport" content="width=device-width,initial-scale=1">';
for (const dir of ["ltr", "rtl"]) {
  test(`overflow: links remain reachable with focus clearance in ${dir}`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await openKitPage(page, {
      head,
      scripts: [],
      stylesheets: ["design.css"],
      body: `<nav class="u-overflow u-overflow--row" dir="${dir}" aria-label="Sections">${Array.from({ length: 8 }, (_, i) => `<a class="u-button u-button--quiet" href="#result">Section ${i + 1}</a>`).join("")}</nav><p id="result">Result</p>`,
    });
    const nav = page.getByRole("navigation", { name: "Sections" });
    expect(await nav.evaluate((node) => node.scrollWidth > node.clientWidth)).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    for (const link of [nav.getByRole("link").last(), nav.getByRole("link").first()]) {
      await link.focus();
      await expect(link).toBeFocused();
      const box = await link.boundingBox();
      const frame = await nav.boundingBox();
      expect(box.x).toBeGreaterThanOrEqual(frame.x + 3);
      expect(box.x + box.width).toBeLessThanOrEqual(frame.x + frame.width - 3);
    }
    expect(await nav.getAttribute("role")).toBeNull();
  });

  test(`overflow: a radio track preserves native arrow selection in ${dir}`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await openKitPage(page, {
      head,
      scripts: [],
      stylesheets: ["design.css"],
      body: `<fieldset class="u-segmented u-overflow" dir="${dir}"><legend>Example</legend><div class="u-segmented__track u-overflow__content">${Array.from({ length: 8 }, (_, i) => `<label class="u-segmented__option"><input class="u-segmented__input" type="radio" name="example" ${i === 0 ? "checked" : ""}><span class="u-segmented__label">Example ${i + 1}</span></label>`).join("")}</div></fieldset>`,
    });
    await page.getByRole("radio").first().focus();
    // Down advances native radios across engines, independently of their horizontal RTL conventions.
    await page.keyboard.press("ArrowDown");
    await expect(page.getByRole("radio").nth(1)).toBeChecked();
    await page.getByRole("radio").last().focus();
    await expect(page.getByRole("radio").last()).toBeFocused();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  });
}

test("overflow: noninteractive content is keyboard reachable and works without scripts", async ({
  browser,
}) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 320, height: 600 },
  });
  const page = await context.newPage();
  await openKitPage(page, {
    head,
    scripts: [],
    stylesheets: ["design.css"],
    body: '<div class="u-overflow" role="region" aria-label="Detailed text" tabindex="0"><p class="u-overflow__content">A sufficiently long line of content with every original word preserved for the reader to scroll through.</p></div>',
  });
  await page.keyboard.press("Tab");
  await expect(page.getByRole("region", { name: "Detailed text" })).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await context.close();
});

// The utility must compose without replacing a material or a component's inset-focus spacing.
test("overflow: glass tabs retain their material and inset focus spacing", async ({ page }) => {
  await openKitPage(page, {
    head,
    stylesheets: ["design.css"],
    body: '<div class="u-glass" id="material">Material</div><div class="u-tabs"><div class="u-tabs__list u-glass"></div><section class="u-tabs__panel" id="one"><h2 class="u-tabs__heading">One</h2></section><section class="u-tabs__panel" id="two"><h2 class="u-tabs__heading">Two</h2></section></div>',
  });
  await page.evaluate(() => UniformInteractions.mount(document));
  const list = page.getByRole("tablist");
  await expect(list).toHaveClass(/u-overflow/);
  const material = await page.locator("#material").evaluate((node) => {
    const css = getComputedStyle(node);
    return { color: css.backgroundColor, image: css.backgroundImage };
  });
  expect(
    await list.evaluate((node) => {
      const css = getComputedStyle(node);
      return { color: css.backgroundColor, image: css.backgroundImage };
    }),
  ).toEqual(material);
  await expect(list).toHaveCSS("padding-top", "0px");
  await expect(list).toHaveCSS("padding-bottom", "0px");
});
