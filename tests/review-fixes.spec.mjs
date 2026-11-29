import { test, expect } from "@playwright/test";
import { openKitPage, pattern } from "./support/kit-page.mjs";

// Regressions from the PR #16 review: each test fails on the behavior that review found.

test("two openers of one dialog: only the one that opened it hears the close and gets focus back", async ({
  page,
}) => {
  await openKitPage(page, {
    body: `<button id="a" data-u-dialog-open="ask">A</button><button id="b" data-u-dialog-open="ask">B</button>
      <dialog id="ask"><p>Sure?</p><button data-u-dialog-close="yes">Yes</button></dialog>`,
  });
  await page.evaluate(() => {
    window.closes = [];
    document.addEventListener("uniform:dialog-close", (event) => window.closes.push(event.target.id));
    UniformInteractions.mount(document);
  });
  await page.locator("#a").click();
  await page.locator("[data-u-dialog-close]").click();
  await expect.poll(() => page.evaluate(() => window.closes.length)).toBeGreaterThan(0);
  expect(await page.evaluate(() => window.closes)).toEqual(["a"]);
  await expect(page.locator("#a")).toBeFocused();
});

test("mounting an element that is itself a component sets it up", async ({ page }) => {
  await openKitPage(page, {
    body: `<div data-u-date-range><input type="date" value="2026-01-01" /><input type="date" value="2026-01-31" /></div>`,
  });
  await page.evaluate(() => UniformInteractions.mount(document.querySelector("[data-u-date-range]")));
  await expect(page.locator("[data-u-date-range]")).toHaveAttribute("data-u-ready", "");
});

test("a date range follows a form reset back to its original values", async ({ page }) => {
  await openKitPage(page, {
    body: `<form id="f"><div data-u-date-range>
      <input id="s" type="date" value="2026-01-01" /><input id="e" type="date" value="2026-01-31" />
    </div><button type="reset">Reset</button></form>`,
  });
  await page.evaluate(() => UniformInteractions.mount(document));
  await page.locator("#s").fill("2026-07-01");
  await page.locator("#e").fill("2026-07-31");
  await page.locator("[type=reset]").click();
  await expect(page.locator("#e")).toHaveValue("2026-01-31");
  await expect(page.locator("#e")).toHaveAttribute("min", "2026-01-01");
  await expect(page.locator("#s")).toHaveAttribute("max", "2026-01-31");
});

test("disposing the stepper shows every step again", async ({ page }) => {
  await openKitPage(page, { body: pattern("multi-step-intake") });
  const steps = page.locator("#request-form [data-u-step]");
  await page.evaluate(() => {
    window.dispose = UniformInteractions.mount(document);
  });
  await expect(steps.nth(1)).toBeHidden();
  await page.evaluate(() => window.dispose());
  expect(await steps.evaluateAll((all) => all.every((step) => !step.hidden))).toBe(true);
});

test("a listing page without a share or save control still sets up", async ({ page }) => {
  await openKitPage(page, {
    body: `<div data-u-listing><button data-u-listing-save aria-pressed="false">Save</button></div>`,
  });
  const errors = [];
  page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
  await page.evaluate(() => UniformInteractions.mount(document));
  await page.locator("[data-u-listing-save]").click();
  await expect(page.locator("[data-u-listing-save]")).toHaveAttribute("aria-pressed", "true");
  expect(errors).toEqual([]);
});
