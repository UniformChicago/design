import { test, expect } from "@playwright/test";
import { SITE } from "../support/browser.mjs";

// The multi-step intake is one complete page without scripts: every step shows, native validation guards the
// submit, and the form submits normally. The stepper only hides steps once it has mounted.
const url = SITE + "/workflows/";

test("every step and field is visible and nothing a scripted page reveals is hidden", async ({ page }) => {
  await page.goto(url);
  const form = page.locator("#onboarding");
  await expect(form).not.toHaveAttribute("novalidate", /.*/);
  await expect(form).not.toHaveAttribute("data-u-ready", /.*/);
  for (const index of [0, 1]) await expect(form.locator(`[data-u-step="${index}"]`)).toBeVisible();
  for (const field of ["stage", "goal", "checkin", "notes"])
    await expect(form.locator(`#${field}`)).toBeVisible();
  // Only inline error messages (shown on invalid input) carry hidden; script-only controls are disabled and say so.
  const hidden = await form.evaluate(
    (root) =>
      [...root.querySelectorAll("[hidden]")].filter((el) => !el.classList.contains("u-field__error")).length,
  );
  expect(hidden).toBe(0);
  // What needs the script is not offered: no Back, no Save draft, and no review step (it is filled in by
  // the script and would be an empty heading).
  await expect(form.locator('[data-u-step="2"]')).toBeHidden();
  await expect(page.locator("#back")).toBeHidden();
  await expect(page.locator("#save")).toBeHidden();
  await expect(page.locator("#save")).toBeDisabled();
  // The submit names what it does: its final label is in the markup.
  await expect(page.locator("#next")).toHaveText("Open dashboard");
  await expect(page.locator("noscript")).not.toContainText("cannot be navigated");
  await expect(page.locator("main")).toContainText("shown on one page");
});

test("required fields block submission through native validation", async ({ page }) => {
  await page.goto(url);
  await page.getByRole("button", { name: "Open dashboard" }).click();
  await expect(page).toHaveURL(url);
  expect(await page.locator("#stage").evaluate((el) => el.validity.valueMissing)).toBe(true);
  expect(await page.locator("#stage").evaluate((el) => el.matches(":focus"))).toBe(true);
});

test("the form submits natively with every step's values", async ({ page }) => {
  await page.goto(url);
  await page.locator("#stage").selectOption("Preparing an application");
  await page.locator("#notes").fill("Gather records");
  // Without script the browser POSTs every step's values in the body; nothing lands in the URL.
  let request;
  await page.route("**/dashboard.html*", async (route) => {
    request = route.request();
    await route.fulfill({ contentType: "text/html", body: "<p>received</p>" });
  });
  await page.getByRole("button", { name: "Open dashboard" }).click();
  await expect.poll(() => request?.method()).toBe("POST");
  expect(new URL(request.url()).search).toBe("");
  const body = new URLSearchParams(request.postData());
  expect(body.get("stage")).toBe("Preparing an application");
  expect(body.get("notes")).toBe("Gather records");
});
