import { test, expect } from "@playwright/test";
import { example, openKit, axe, fitsWidth, smallestTarget } from "../support/nav-feedback.mjs";
import { eachBundle } from "../support/bundles.mjs";

// Tabs: built from the panel headings, APG keyboard (roving tabindex, automatic activation, mirrored right
// to left), selection from markup or the address, dispose back to the script-free page, and the narrow list.
const markup = example("tabs");
const tabs = (page) => page.getByRole("tab");

// Each test runs on interactions.js and again on behaviors/core.js with only the tabs part.
eachBundle(["tabs"], () => {
  test.describe("axe", () => {
    for (const theme of ["dark", "light"])
      for (const width of [390, 1280])
        test(`clean in the ${theme} theme at ${width}px`, async ({ page }) => {
          await page.setViewportSize({ width, height: 800 });
          await openKit(page, markup, { theme });
          expect(await axe(page)).toEqual([]);
        });
  });

  test("the script builds one tab per panel, named by its heading, and shows only the selected panel", async ({
    page,
  }) => {
    await openKit(page, markup);
    await expect(page.getByRole("tablist", { name: "Listing details" })).toBeVisible();
    await expect(tabs(page)).toHaveText(["Overview", "Costs", "Documents"]);
    await expect(tabs(page).first()).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("tabpanel")).toHaveCount(1);
    await expect(page.getByRole("tabpanel")).toHaveAccessibleName("Overview");
    // One tab stop: only the selected tab is in the tab order.
    expect(await tabs(page).evaluateAll((all) => all.map((t) => t.tabIndex))).toEqual([0, -1, -1]);
    await expect(page.locator(".u-tabs")).toHaveAttribute("data-u-ready", "");
  });

  test("arrow keys move and select, wrap at the ends, Home and End jump, and the event fires", async ({
    page,
  }) => {
    await openKit(page, markup);
    await page.evaluate(() => {
      globalThis.changes = [];
      document.addEventListener("uniform:tab-change", (e) => changes.push(e.detail.id));
    });
    await tabs(page).first().focus();
    await page.keyboard.press("ArrowRight");
    await expect(tabs(page).nth(1)).toBeFocused();
    await expect(tabs(page).nth(1)).toHaveAttribute("aria-selected", "true");
    await expect(page.locator("#tabs-costs")).toBeVisible();
    await expect(page.locator("#tabs-overview")).toBeHidden();
    await page.keyboard.press("End");
    await expect(tabs(page).nth(2)).toBeFocused();
    await page.keyboard.press("ArrowRight");
    await expect(tabs(page).first()).toBeFocused();
    await page.keyboard.press("ArrowLeft");
    await expect(tabs(page).nth(2)).toBeFocused();
    await page.keyboard.press("Home");
    await expect(tabs(page).first()).toHaveAttribute("aria-selected", "true");
    expect(await page.evaluate(() => changes)).toEqual([
      "tabs-costs",
      "tabs-documents",
      "tabs-overview",
      "tabs-documents",
      "tabs-overview",
    ]);
    // Tab leaves the list for the panel.
    await page.keyboard.press("Tab");
    await expect(page.locator("#tabs-overview")).toBeFocused();
  });

  test("right to left: ArrowLeft moves forward", async ({ page }) => {
    await openKit(page, markup, { dir: "rtl", lang: "ar" });
    await tabs(page).first().focus();
    await page.keyboard.press("ArrowLeft");
    await expect(tabs(page).nth(1)).toBeFocused();
    await expect(tabs(page).nth(1)).toHaveAttribute("aria-selected", "true");
  });

  test("a click selects; data-u-selected and the address choose the first panel", async ({ page }) => {
    await openKit(page, markup.replace('id="tabs-costs"', 'id="tabs-costs" data-u-selected'));
    await expect(tabs(page).nth(1)).toHaveAttribute("aria-selected", "true");
    await tabs(page).nth(2).click();
    await expect(page.locator("#tabs-documents")).toBeVisible();
    await page.goto("/dist/vars.css#tabs-documents");
    await page.setContent(
      `<html lang="en"><head><link rel="stylesheet" href="/dist/design.css"><script src="/dist/interactions.js"></script></head><body>${markup}</body></html>`,
    );
    await page.evaluate(() => UniformInteractions.mount(document));
    await expect(page.getByRole("tab", { name: "Documents" })).toHaveAttribute("aria-selected", "true");
  });

  test("following a link to something inside another panel selects that panel", async ({ page }) => {
    await openKit(
      page,
      markup.replace(
        "Example monthly costs",
        '<span id="service-charge">Service charge</span> Example monthly costs',
      ),
    );
    await expect(tabs(page).first()).toHaveAttribute("aria-selected", "true");
    await page.evaluate(() => (location.hash = "service-charge"));
    await expect(page.getByRole("tab", { name: "Costs" })).toHaveAttribute("aria-selected", "true");
    await expect(page.locator("#service-charge")).toBeVisible();
    await page.evaluate(() => (location.hash = "tabs-documents"));
    await expect(page.getByRole("tab", { name: "Documents" })).toHaveAttribute("aria-selected", "true");
    // A hash that names nothing in the tabs leaves the selection alone.
    await page.evaluate(() => (location.hash = "elsewhere"));
    await expect(page.getByRole("tab", { name: "Documents" })).toHaveAttribute("aria-selected", "true");
  });

  test("dispose restores every panel with its heading, and a second mount works", async ({ page }) => {
    await openKit(page, markup);
    await page.evaluate(() => dispose());
    await expect(page.getByRole("tab")).toHaveCount(0);
    for (const id of ["tabs-overview", "tabs-costs", "tabs-documents"])
      await expect(page.locator(`#${id}`)).toBeVisible();
    await expect(page.locator(".u-tabs__heading").first()).toBeVisible();
    await page.evaluate(() => UniformInteractions.mount(document));
    await expect(tabs(page)).toHaveCount(3);
  });

  test("a tab list in the markup is filled, may be glass, and sticks", async ({ page }) => {
    await openKit(
      page,
      markup.replace(
        'data-u-tabs-label="Listing details">',
        'data-u-tabs-label="Listing details"><div class="u-tabs__list u-glass"></div>',
      ),
    );
    const list = page.locator(".u-tabs__list.u-glass");
    await expect(list).toHaveAttribute("role", "tablist");
    await expect(list.getByRole("tab")).toHaveCount(3);
    expect(await list.evaluate((el) => getComputedStyle(el).position)).toBe("sticky");
  });

  test("narrow: the list scrolls inside itself, the page never scrolls sideways, tabs are 44px tall", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    const many = Array.from(
      { length: 8 },
      (_, i) =>
        `<section class="u-tabs__panel" id="p${i}"><h3 class="u-tabs__heading">Section heading ${i}</h3><p>Text</p></section>`,
    ).join("");
    await openKit(page, `<div class="u-tabs">${many}</div>`);
    expect(await fitsWidth(page)).toBe(true);
    const list = page.getByRole("tablist");
    expect(await list.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
    await tabs(page).first().focus();
    await page.keyboard.press("End");
    await expect.poll(() => list.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
    expect((await smallestTarget(tabs(page))).height).toBeGreaterThanOrEqual(44);
  });

  test("forced colors: the selected tab keeps a non-color mark", async ({ page, browserName }) => {
    test.skip(browserName !== "chromium", "forced colors is emulated in Chromium");
    await page.emulateMedia({ forcedColors: "active" });
    await openKit(page, markup);
    const width = (i) =>
      tabs(page)
        .nth(i)
        .evaluate((el) => parseFloat(getComputedStyle(el).borderBottomWidth));
    expect(await width(0)).toBeGreaterThan(await width(1));
  });
});
