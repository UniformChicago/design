import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { SITE } from "./support/browser.mjs";

// "Tell us about your move": the intake path end to end, its errors, autosave, history and the phone action.
const url = SITE + "/playground/examples/multi-step-intake.html";
const data = JSON.parse(readFileSync(new URL("../site/data/draftline.json", import.meta.url), "utf8"));
const next = (page) => page.locator("#next");
const choose = (page, name) => page.locator(`.u-intake__choice:has(input[value="${name}"])`).click();

async function fillAll(page) {
  await choose(page, "Buy");
  await next(page).click();
  await page.locator("#area").fill("Harbor Commons");
  await page.locator("#budget").fill("650000");
  await next(page).click();
  await page.locator("#name").fill("Tobias Merrifield");
  await page.locator("#email").fill("tobias@example.com");
  await page.locator(".u-intake__consent").click();
  await next(page).click();
}

test("a request goes from choice to confirmation without leaving the page", async ({ page }) => {
  await page.goto(url);
  await expect(page.locator("#request-form")).toHaveAttribute("data-u-ready", "");
  await expect(page.locator("#step-count")).toHaveText("Step 1 of 3 · about a minute");
  // The playground navigation is not drawn beside the intake.
  await expect(page.locator(".u-app__nav")).toBeHidden();
  await fillAll(page);
  await expect(page).toHaveURL(/#review$/);
  await expect(page.locator("#step-count")).toContainText("Review");
  const summary = page.locator(".u-intake__summary");
  await expect(summary).toContainText("Buy");
  await expect(summary).toContainText("Harbor Commons");
  await expect(summary).toContainText("$650,000");
  await expect(summary).toContainText("tobias@example.com");
  await expect(next(page)).toHaveText("Send my request");
  await next(page).click();
  const done = page.locator("#done");
  await expect(done).toBeVisible();
  await expect(done.locator(".u-tag--ok")).toBeVisible();
  await expect(done.locator("#reference")).toHaveText(/^DR-[A-Z0-9]{6}$/);
  await expect(done).toContainText("An agent replies within 1 business day");
  await expect(done.locator(".u-intake__next li")).toHaveCount(3);
  await expect(done.getByRole("link", { name: "Go to the dashboard" })).toHaveAttribute(
    "href",
    "/playground/#status-dashboard",
  );
  await expect(page.locator("#request-form")).toBeHidden();
  await expect(page).toHaveURL(/#done$/);
  await expect(page.locator("main")).not.toContainText(/license|Preview|Sample/i);
  await expect(page.locator("main")).toContainText("Example data");
});

test("each Edit link in the review jumps to its step and keeps the answers", async ({ page }) => {
  await page.goto(url);
  await fillAll(page);
  for (const [section, heading, url] of [
    ["Plan", "What are you planning?", /multi-step-intake\.html(?:#step-1)?$/],
    ["Area and budget", "Where and when?", /#step-2$/],
    ["Contact", "How can we reach you?", /#step-3$/],
  ]) {
    if (section !== "Plan") {
      await page.goBack();
      await expect(page.locator("#step-count")).toContainText("Review");
    } else await expect(page.locator("#step-count")).toContainText("Review");
    await page
      .locator(".u-intake__summary-row")
      .filter({ hasText: section })
      .getByRole("link", { name: /Edit/ })
      .click();
    await expect(page.getByRole("heading", { name: heading })).toBeFocused();
    await expect(page).toHaveURL(url);
  }
  await expect(page.locator("#email")).toHaveValue("tobias@example.com");
});

test("one failing field shows its own error and no summary; two show the summary", async ({ page }) => {
  await page.goto(url);
  await next(page).click();
  await expect(page.locator("#move-error")).toBeVisible();
  await expect(page.locator(".u-error-summary")).toBeHidden();
  await expect(page.locator("input[name=move]").first()).toBeFocused();
  await choose(page, "Sell");
  await next(page).click();
  await next(page).click();
  // Area and budget both fail: the summary lists both and takes focus.
  const summary = page.locator(".u-error-summary");
  await expect(summary).toBeVisible();
  await expect(summary.locator("li")).toHaveCount(2);
  await expect(summary).toBeFocused();
  await summary.getByRole("link", { name: /area/i }).click();
  await expect(page.locator("#area")).toBeFocused();
  await page.locator("#area").fill("Canal District");
  // One left: the summary goes, the field's own error stays.
  await expect(summary).toBeHidden();
  await expect(page.locator("#budget-error")).toBeVisible();
  await expect(page.locator("#area-error")).toBeHidden();
  // Selling relabels the amount.
  await expect(page.locator("#budget-label")).toHaveText("Price you have in mind");
});

test("consent is required and the email must be an email", async ({ page }) => {
  await page.goto(url);
  await choose(page, "Both");
  await next(page).click();
  await page.locator("#area").fill("Ravine Bluffs");
  await page.locator("#budget").fill("900,000");
  await next(page).click();
  await page.locator("#name").fill("Wren Halloway");
  await page.locator("#email").fill("not-an-email");
  await next(page).click();
  await expect(page.locator("#email-error")).toBeVisible();
  await expect(page.locator("#consent-error")).toBeVisible();
  await expect(page.locator(".u-error-summary li")).toHaveCount(2);
  await page.locator("#email").fill("wren@example.com");
  await page.locator(".u-intake__consent").click();
  await expect(page.locator(".u-error-summary")).toBeHidden();
  await next(page).click();
  await expect(page.locator("#step-count")).toContainText("Review");
});

test("answers save quietly, come back after a reload and leave consent unchecked", async ({ page }) => {
  await page.goto(url);
  await expect(page.getByRole("button", { name: /save draft/i })).toHaveCount(0);
  const saved = page.locator(".u-intake__saved");
  await expect(saved).toBeHidden();
  await choose(page, "Buy");
  await expect(saved).toBeVisible();
  await expect(saved).toHaveText("Saved");
  await next(page).click();
  await page.locator("#area").fill("Founders Square");
  await page.locator("#budget").fill("700000");
  await next(page).click();
  await page.locator("#name").fill("Odalys Brightwater");
  await page.locator(".u-intake__consent").click();
  await expect(saved).toBeVisible();
  await page.waitForTimeout(500);
  await page.reload();
  await expect(page.locator("input[name=move][value=Buy]")).toBeChecked();
  await next(page).click();
  await expect(page.locator("#area")).toHaveValue("Founders Square");
  await expect(page.locator("#budget")).toHaveValue("700000");
  await next(page).click();
  await expect(page.locator("#name")).toHaveValue("Odalys Brightwater");
  await expect(page.locator("#consent")).not.toBeChecked();
});

test("each step has its own history entry, so Back returns one step", async ({ page }) => {
  await page.goto(url);
  await choose(page, "Both");
  await next(page).click();
  await expect(page).toHaveURL(/#step-2$/);
  await page.locator("#area").fill("Canal District");
  await page.locator("#budget").fill("500000");
  await next(page).click();
  await expect(page).toHaveURL(/#step-3$/);
  await page.goBack();
  await expect(page.getByRole("heading", { name: "Where and when?" })).toBeFocused();
  await expect(page.locator("#area")).toHaveValue("Canal District");
  await page.goBack();
  await expect(page.getByRole("heading", { name: "What are you planning?" })).toBeFocused();
  await expect(page.locator("#step-count")).toHaveText("Step 1 of 3 · about a minute");
  await page.goForward();
  await expect(page.getByRole("heading", { name: "Where and when?" })).toBeVisible();
  // The page's own Back button goes the same way.
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(page.getByRole("heading", { name: "What are you planning?" })).toBeVisible();
});

test("the neighborhoods offered are the example dataset's", async ({ page }) => {
  await page.goto(url);
  const offered = await page.locator("#area-list option").evaluateAll((all) => all.map((o) => o.value));
  expect(offered.sort()).toEqual(
    data.properties.map((p) => p.neighborhoodLabel.replace(/ \(Fictional\)$/, "")).sort(),
  );
});

test("on a phone the primary action is a full-width bar that stays on screen", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 700 });
  await page.goto(url);
  const bar = page.locator(".u-intake__actions");
  const box = async () => {
    const [b, n] = await Promise.all([bar.boundingBox(), next(page).boundingBox()]);
    return { b, n };
  };
  const { b, n } = await box();
  const form = await page.locator("#request-form").boundingBox();
  expect(Math.abs(n.width - form.width)).toBeLessThanOrEqual(1);
  expect(b.y + b.height).toBeLessThanOrEqual(700 + 1);
  // Long second step: the bar is still at the bottom edge after scrolling.
  await choose(page, "Buy");
  await next(page).click();
  await page.evaluate(() => window.scrollTo(0, 0));
  const second = await box();
  expect(second.b.y + second.b.height).toBeGreaterThan(700 - 4);
  expect(second.b.y + second.b.height).toBeLessThanOrEqual(700 + 1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

for (const width of [320, 390, 1280]) {
  test(`the intake does not overflow at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto(url);
    const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
    expect(await fits()).toBe(true);
    await fillAll(page);
    expect(await fits()).toBe(true);
    await next(page).click();
    await expect(page.locator("#done")).toBeVisible();
    expect(await fits()).toBe(true);
  });
}
