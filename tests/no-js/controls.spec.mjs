import { test, expect } from "@playwright/test";
import { CONTROL_EXAMPLES, example, openControls } from "../support/controls.mjs";

// The controls with scripts off: every control works natively. The form validates with the browser and
// submits to the server, the combobox is a datalist input with a submit button, the switch and the segmented
// control toggle, and nothing that needs the script (the search clear button) is offered.
const open = (page, name) => openControls(page, { body: example(name), mount: false });

test("every control example renders its controls without scripts", async ({ page }) => {
  for (const name of CONTROL_EXAMPLES) {
    await open(page, name);
    await expect(
      page.locator("main :is(input:not([type=hidden]), select, button, textarea)").first(),
    ).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth),
    ).toBe(true);
  }
});

test("the form has no novalidate and the browser's own validation stops an empty submit", async ({
  page,
}) => {
  await open(page, "forms");
  const form = page.locator("form[data-u-validate]");
  await expect(form).not.toHaveAttribute("novalidate", /.*/);
  await expect(form).not.toHaveAttribute("data-u-ready", /.*/);
  await expect(page.locator(".u-error-summary")).toHaveCount(0);
  const url = page.url();
  await page.getByRole("button", { name: "Send offer" }).click();
  expect(page.url()).toBe(url);
  expect(await form.evaluate((el) => el.checkValidity())).toBe(false);
  await expect(page.locator("#ex-deal")).toBeFocused();
  // Error text stays hidden until a server renders it; nothing names a hidden error.
  await expect(page.locator(".u-field__error").first()).toBeHidden();
  await expect(page.locator("#ex-deal")).not.toHaveAttribute("aria-describedby", /error/);
});

test("the combobox is a datalist input that submits", async ({ page }) => {
  await open(page, "combobox");
  const input = page.locator("#combobox-area");
  await expect(input).toHaveAttribute("list", "combobox-area-list");
  await expect(input).not.toHaveAttribute("role", /.*/);
  await expect(page.locator("datalist#combobox-area-list option")).toHaveCount(6);
  await expect(page.getByRole("button", { name: "Search" })).toBeVisible();
  await input.fill("Lakeview");
  await page.getByRole("button", { name: "Search" }).click();
  await expect(page).toHaveURL(/area=Lakeview/);
});

test("the search field offers no clear button without the script", async ({ page }) => {
  await open(page, "search");
  await page.locator("#search-listings").fill("Lakeview");
  await expect(page.locator(".u-search__clear")).toBeHidden();
  await expect(page.getByRole("button", { name: "Search" })).toBeVisible();
});

test("switch and segmented control toggle natively", async ({ page }) => {
  await open(page, "switch");
  const sms = page.getByRole("switch", { name: "Text me about showings" });
  await page.getByText("Text me about showings").click();
  await expect(sms).toBeChecked();
  await open(page, "segmented");
  await page.getByRole("radio", { name: "List" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("radio", { name: "Gallery" })).toBeChecked();
});
