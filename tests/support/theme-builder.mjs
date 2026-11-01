import { expect } from "@playwright/test";

// Helpers for the theme builder specs. On a phone the colors live in a sheet behind the bottom bar, the
// technical details are a closed disclosure and the developer downloads sit in another one.
export const ready = (page) =>
  expect(page.locator("#t-vision")).toHaveAttribute("aria-busy", "false", { timeout: 20_000 });

// Open the inline editor on desktop or the colors sheet on a phone.
export async function openColors(page) {
  const bar = page.locator("#t-bar-colors");
  if (!(await bar.isVisible())) {
    const settings = page.locator("#t-brand-settings");
    if (!(await settings.evaluate((el) => el.open))) await page.locator("#t-brand-toggle").click();
    return;
  }
  if ((await page.locator(".u-sheet__dialog[open]").count()) === 0) await bar.click();
  await expect(page.locator(".u-sheet__dialog[open]")).toHaveCount(1);
  // The sheet opens at peek; the handle expands it so every field is reachable.
  const handle = page.locator(".u-sheet__handle");
  if ((await handle.getAttribute("aria-expanded")) === "false") await handle.click();
  await expect(handle).toHaveAttribute("aria-expanded", "true");
}
export async function closeColors(page) {
  if ((await page.locator(".u-sheet__dialog[open]").count()) === 0) return;
  // Escape closes it only while focus is inside; the kit's own call closes it from anywhere.
  await page.evaluate(() => globalThis.UniformInteractions.sheet(document.getElementById("t-form"), false));
  await expect(page.locator(".u-sheet__dialog[open]")).toHaveCount(0);
}
// The mode radios are the kit's segmented control: the segment's label is what a finger or mouse hits.
export async function setMode(page, value) {
  await page.locator(`.u-segmented__option:has(input[name="t-mode"][value="${value}"])`).click();
  await expect(page.locator(`input[name="t-mode"][value="${value}"]`)).toBeChecked();
}
export async function openDetails(page, id) {
  const details = page.locator(id);
  if (!(await details.evaluate((el) => el.open))) await details.locator("> summary").click();
  await expect(details).toHaveJSProperty("open", true);
}
export const openTech = (page) => openDetails(page, "#t-tech");
export const openDev = (page) => openDetails(page, "#t-dev");
