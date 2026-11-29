import { test, expect } from "@playwright/test";
import { SITE } from "./support/browser.mjs";

// Forced colors: the review bar, the ledger tags, the step progress, the selected choice and the focus ring
// stay visible in system colors on the dashboard and the intake.
test.use({ forcedColors: "active" });

const visible = (page, selector) =>
  page
    .locator(selector)
    .first()
    .evaluate((el) => {
      const s = getComputedStyle(el);
      const edges = ["Top", "Right", "Bottom", "Left"].some(
        (side) => parseFloat(s[`border${side}Width`]) > 0 && s[`border${side}Style`] !== "none",
      );
      return edges || s.outlineStyle !== "none";
    });

test("the dashboard keeps its edges, tags and focus visible", async ({ page }) => {
  await page.goto(SITE + "/playground/examples/status-dashboard.html");
  expect(await page.evaluate(() => matchMedia("(forced-colors: active)").matches)).toBe(true);
  expect(await visible(page, ".u-review")).toBe(true);
  expect(await visible(page, ".u-hero-action__message")).toBe(true);
  const edge = await page
    .locator("#hero")
    .evaluate((el) => parseFloat(getComputedStyle(el).borderInlineStartWidth));
  expect(edge).toBeGreaterThanOrEqual(4);
  for (const tag of await page.locator(".u-dashboard__queue .u-tag").all()) {
    expect(
      await tag.evaluate((el) => parseFloat(getComputedStyle(el).borderInlineStartWidth)),
    ).toBeGreaterThan(0);
    await expect(tag).toBeVisible();
  }
  const approve = page.getByRole("button", { name: "Approve", exact: true });
  await approve.focus();
  const ring = await approve.evaluate((el) => {
    const s = getComputedStyle(el);
    return s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0;
  });
  expect(ring).toBe(true);
});

test("the intake keeps its progress, selected choice and focus visible", async ({ page }) => {
  await page.goto(SITE + "/playground/examples/multi-step-intake.html");
  const segments = page.locator(".u-intake__segments li");
  const color = (i) => segments.nth(i).evaluate((el) => getComputedStyle(el).backgroundColor);
  // The current segment and an upcoming one are drawn in different system colors.
  expect(await color(0)).not.toBe(await color(2));
  expect(await visible(page, ".u-intake__choice")).toBe(true);
  const choice = page.locator(".u-intake__choice:has(input[value=Buy])");
  await choice.click();
  const outline = await choice.evaluate((el) => getComputedStyle(el).outlineStyle);
  expect(outline).not.toBe("none");
  await page.locator("input[value=Buy]").focus();
  const ring = await choice.evaluate((el) => {
    const s = getComputedStyle(el);
    return s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0;
  });
  expect(ring).toBe(true);
  await page.locator("#next").click();
  await expect(page.locator(".u-intake__saved")).toBeVisible();
  await expect(page.locator("#step-count")).toBeVisible();
});
