import { test, expect } from "@playwright/test";
import { SITE } from "../support/browser.mjs";

// The intake is one complete page without scripts: every question shows, native validation guards the submit,
// and the form submits normally. The stepper only hides steps once it has mounted.
const url = SITE + "/playground/examples/multi-step-intake.html";

test("every question is visible and nothing a scripted page reveals is hidden", async ({ page }) => {
  await page.goto(url);
  const form = page.locator("#request-form");
  await expect(form).not.toHaveAttribute("novalidate", /.*/);
  await expect(form).not.toHaveAttribute("data-u-ready", /.*/);
  for (const index of [0, 1, 2]) await expect(form.locator(`[data-u-step="${index}"]`)).toBeVisible();
  for (const field of ["area", "budget", "name", "email", "consent"])
    await expect(form.locator(`#${field}`)).toBeVisible();
  const hidden = await form.evaluate(
    (root) =>
      [...root.querySelectorAll("[hidden]")].filter((el) => !el.classList.contains("u-field__error")).length,
  );
  expect(hidden).toBe(0);
  // What needs the script is not offered: no Back, no step count, no Saved tag and no review.
  await expect(form.locator('[data-u-step="3"]')).toBeHidden();
  await expect(page.locator("#back")).toBeHidden();
  await expect(page.locator("#step-count")).toBeHidden();
  await expect(page.locator(".u-intake__saved")).toBeHidden();
  await expect(page.locator("#next")).toHaveText("Send my request");
  await expect(page.locator("main")).toContainText("shown on one page", { useInnerText: true });
});

test("required fields block submission through native validation", async ({ page }) => {
  await page.goto(url);
  await page.getByRole("button", { name: "Send my request" }).click();
  await expect(page).toHaveURL(url);
  expect(await page.locator("#move").evaluate((el) => el.validity.valueMissing)).toBe(true);
});

test("the form submits natively with every answer", async ({ page }) => {
  await page.goto(url);
  await page.locator('input[name="move"][value="Sell"]').check();
  await page.locator("#area").fill("Canal District");
  await page.locator("#budget").fill("500000");
  await page.locator("#name").fill("Wren Halloway");
  await page.locator("#email").fill("wren@example.com");
  await page.locator("#consent").check();
  let request;
  await page.route("**/status-dashboard.html*", async (route) => {
    request = route.request();
    await route.fulfill({ contentType: "text/html", body: "<p>received</p>" });
  });
  await page.getByRole("button", { name: "Send my request" }).click();
  await expect.poll(() => request?.method()).toBe("POST");
  expect(new URL(request.url()).search).toBe("");
  const body = new URLSearchParams(request.postData());
  expect(body.get("move")).toBe("Sell");
  expect(body.get("area")).toBe("Canal District");
});
