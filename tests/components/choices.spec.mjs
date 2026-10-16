import { test, expect } from "@playwright/test";
import { example, openControls, roleColor } from "../support/controls.mjs";
import { tabKey } from "../support/browser.mjs";

// Checkboxes, radios and the switch: native controls inside their labels, the switch exposed as a switch,
// its thumb travelling to the end side in either direction, and a visible state in forced colors.
const thumb = (page, name) =>
  page.getByRole("switch", { name }).evaluate((el) => {
    const css = getComputedStyle(el.nextElementSibling, "::before");
    return { transform: css.transform, background: css.backgroundColor };
  });
const shift = (transform) =>
  transform === "none" ? 0 : Number(transform.match(/matrix\(([^)]+)\)/)[1].split(",")[4]);

test("the switch is a native checkbox exposed as a switch; a click on its words or Space toggles it", async ({
  page,
  browserName,
}) => {
  await openControls(page, { body: example("switch") });
  const alerts = page.getByRole("switch", { name: "Email me new listings" });
  const sms = page.getByRole("switch", { name: "Text me about showings" });
  await expect(alerts).toBeChecked();
  await expect(sms).not.toBeChecked();
  await page.getByText("Text me about showings").click();
  await expect(sms).toBeChecked();
  await sms.focus();
  await page.keyboard.press("Space");
  await expect(sms).not.toBeChecked();
  await expect(page.getByRole("switch", { name: "Phone calls (unavailable)" })).toBeDisabled();
  // Focus reached from the keyboard is drawn on the track, since the checkbox itself is transparent.
  await alerts.focus();
  await page.keyboard.press(tabKey(browserName));
  await expect(sms).toBeFocused();
  expect(await sms.evaluate((el) => getComputedStyle(el.nextElementSibling).outlineStyle)).toBe("solid");
});

test("the thumb shows the state by position: it travels to the end side, mirrored right to left", async ({
  page,
}) => {
  await openControls(page, { body: example("switch") });
  await page.emulateMedia({ reducedMotion: "reduce" });
  const on = await thumb(page, "Email me new listings");
  const off = await thumb(page, "Text me about showings");
  expect(shift(on.transform)).toBeGreaterThan(15);
  expect(shift(off.transform)).toBe(0);
  expect(on.background).not.toBe(off.background);
  await openControls(page, { body: example("switch"), html: 'lang="ar" dir="rtl"' });
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(shift((await thumb(page, "Email me new listings")).transform)).toBeLessThan(-15);
});

test("forced colors draw the switch in system colors, on and off distinct", async ({ page }) => {
  await openControls(page, { body: example("switch") });
  await page.emulateMedia({ forcedColors: "active", reducedMotion: "reduce" });
  test.skip(
    !(await page.evaluate(() => matchMedia("(forced-colors: active)").matches)),
    "no forced colors here",
  );
  const on = await thumb(page, "Email me new listings");
  const off = await thumb(page, "Text me about showings");
  expect(on.background).not.toBe(off.background);
  const track = (name) =>
    page
      .getByRole("switch", { name })
      .evaluate((el) => getComputedStyle(el.nextElementSibling).backgroundColor);
  expect(await track("Email me new listings")).not.toBe(await track("Text me about showings"));
});

test("checkboxes and radios: the label is the target, groups are named fieldsets", async ({ page }) => {
  await openControls(page, { body: example("choice") });
  await expect(page.getByRole("group", { name: "Property type" })).toBeVisible();
  await page.getByText("Condo").click();
  await expect(page.getByRole("checkbox", { name: "Condo" })).toBeChecked();
  await page.getByText("Cash").click();
  await expect(page.getByRole("radio", { name: "Cash" })).toBeChecked();
  await expect(page.getByRole("radio", { name: "Mortgage" })).not.toBeChecked();
  await expect(page.getByRole("checkbox", { name: "Land" })).toBeDisabled();
  // A stacked group puts one choice per line.
  const [a, b] = await Promise.all(
    ["Mortgage", "Cash"].map((name) => page.getByText(name, { exact: true }).boundingBox()),
  );
  expect(b.y).toBeGreaterThan(a.y + a.height - 1);
  const coarse = await page.evaluate(() => matchMedia("(any-pointer: coarse)").matches);
  for (const label of await page.locator(".u-choice").all())
    expect((await label.boundingBox()).height).toBeGreaterThanOrEqual(coarse ? 43.5 : 23.5);
});

test("an invalid group is edged in the danger role, and an indeterminate checkbox stays native", async ({
  page,
}) => {
  await openControls(page, { body: example("choice") });
  await page.getByRole("checkbox", { name: "House", exact: true }).evaluate((el) => {
    el.setAttribute("aria-invalid", "true");
  });
  expect(
    await page
      .locator(".u-choice-group")
      .first()
      .evaluate((el) => getComputedStyle(el).borderTopColor),
  ).toBe(await roleColor(page, "--u-color-danger"));
  await page.getByRole("checkbox", { name: "Condo" }).evaluate((el) => (el.indeterminate = true));
  await expect(page.getByRole("checkbox", { name: "Condo" })).toHaveJSProperty("indeterminate", true);
});

test("on a coarse pointer switches and choices keep 44px in the compact density", async ({ page }) => {
  await openControls(page, {
    body: `<div data-u-density="compact">${example("switch")}${example("choice")}</div>`,
  });
  test.skip(!(await page.evaluate(() => matchMedia("(any-pointer: coarse)").matches)), "fine pointer");
  for (const label of await page.locator(".u-switch, .u-choice").all())
    expect((await label.boundingBox()).height).toBeGreaterThanOrEqual(43.5);
});
