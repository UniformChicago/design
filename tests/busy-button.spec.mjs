import { test, expect } from "@playwright/test";
import { SITE } from "./support/browser.mjs";

// Busy pattern: the button keeps focus and its place in the tab order (aria-disabled, never disabled),
// repeat activations are ignored, and a nearby status explains the wait.
test("the busy button in the state fixtures stays focusable and explained", async ({ page }) => {
  await page.goto(SITE + "/workflows/states.html");
  const busy = page.getByRole("button", { name: "Saving…" });
  await expect(busy).toHaveAttribute("aria-busy", "true");
  await expect(busy).toHaveAttribute("aria-disabled", "true");
  expect(await busy.evaluate((el) => el.disabled)).toBe(false);
  await busy.focus();
  await expect(busy).toBeFocused();
  await expect(page.locator("#saving-status")).toContainText("Saving your changes");
});

test("the stepper submit stays focused, ignores repeats and clears when done", async ({ page }) => {
  await page.goto(SITE + "/workflows/");
  await page.locator("#stage").selectOption("Preparing an application");
  const next = page.locator("#next");
  await next.click();
  await next.click();
  await expect(next).toHaveText("Open dashboard");
  // Take over completion in the capture phase so the page's own navigation does not run.
  await page.evaluate(() => {
    window.__completions = 0;
    document.addEventListener(
      "uniform:complete",
      (event) => {
        event.stopPropagation();
        window.__completions++;
        event.detail.wait(new Promise((resolve) => (window.__finish = resolve)));
      },
      true,
    );
  });
  await next.focus();
  await page.keyboard.press("Enter");
  await expect(next).toHaveAttribute("aria-busy", "true");
  await expect(next).toHaveAttribute("aria-disabled", "true");
  expect(await next.evaluate((el) => el.disabled)).toBe(false);
  await expect(next).toBeFocused();
  await expect(page.locator("#form-status")).toHaveText("Opening your dashboard…");
  await page.keyboard.press("Enter");
  await next.click({ force: true });
  await next.dispatchEvent("click");
  expect(await page.evaluate(() => window.__completions)).toBe(1);
  await page.evaluate(() => window.__finish());
  await expect(next).toHaveAttribute("aria-busy", "false");
  await expect(next).toHaveAttribute("aria-disabled", "false");
  await expect(page.locator("#form-status")).toHaveText("");
  await next.click();
  expect(await page.evaluate(() => window.__completions)).toBe(2);
});

test("a mounted stepper is marked ready and validates itself", async ({ page }) => {
  await page.goto(SITE + "/workflows/");
  const form = page.locator("#onboarding");
  await expect(form).toHaveAttribute("data-u-ready", "");
  expect(await form.evaluate((el) => el.noValidate)).toBe(true);
  await expect(form.locator('[data-u-step="1"]')).toBeHidden();
  await expect(page.locator("#save")).toBeEnabled();
  await expect(page.locator("#back")).toBeDisabled();
});
