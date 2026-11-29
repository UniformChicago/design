import { test, expect } from "@playwright/test";
import { SITE } from "./support/browser.mjs";

// Pages follow the device setting, a stored choice overrides it, and "System" follows live changes.
const PAGES = [
  "/",
  "/playground/",
  "/components/",
  "/theme/",
  "/agent/",
  "/playground/examples/multi-step-intake.html",
  "/playground/examples/status-dashboard.html",
  "/playground/examples/searchable-collection.html",
  "/playground/examples/component-states.html",
  "/playground/examples/map-list.html",
  "/playground/examples/calculator.html",
];
const luminance = (page) =>
  page.evaluate(() => {
    const parse = (c) => c.match(/[\d.]+/g).map(Number);
    let [r, g, b, a = 1] = parse(getComputedStyle(document.body).backgroundColor);
    if (a === 0) [r, g, b] = parse(getComputedStyle(document.documentElement).backgroundColor);
    return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  });
// Light must be bright; dark must be dim.
const check = async (page, scheme) => {
  if (scheme === "light") await expect.poll(() => luminance(page)).toBeGreaterThan(0.6);
  else await expect.poll(() => luminance(page)).toBeLessThan(0.3);
};

for (const scheme of ["light", "dark"])
  test(`empty storage follows the device setting (${scheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    for (const path of PAGES) {
      await page.goto(SITE + path);
      await expect(page.locator("html")).toHaveAttribute("data-u-theme", scheme);
      await check(page, scheme);
    }
  });

for (const [device, stored] of [
  ["dark", "light"],
  ["light", "dark"],
])
  test(`a stored ${stored} choice overrides a ${device} device`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: device });
    await page.addInitScript((s) => localStorage.setItem("u-docs-theme", s), stored);
    for (const path of ["/", "/playground/", "/playground/examples/multi-step-intake.html"]) {
      await page.goto(SITE + path);
      await expect(page.locator("html")).toHaveAttribute("data-u-theme", stored);
      await check(page, stored);
    }
  });

test("System follows a live change, and Light or Dark stops following", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto(SITE + "/components/");
  const toggle = page.locator("#s-theme");
  await expect(toggle).toHaveAccessibleName("Theme: System. Switch to Light.");
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.locator("html")).toHaveAttribute("data-u-theme", "dark");
  await check(page, "dark");
  // System -> Light -> Dark -> System, stored for Light and Dark only.
  await toggle.click();
  await expect(toggle).toHaveAccessibleName("Theme: Light. Switch to Dark.");
  await expect(page.locator("html")).toHaveAttribute("data-u-theme", "light");
  await page.emulateMedia({ colorScheme: "light" });
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.locator("html")).toHaveAttribute("data-u-theme", "light");
  await toggle.click();
  await expect(toggle).toHaveAccessibleName("Theme: Dark. Switch to System.");
  expect(await page.evaluate(() => localStorage.getItem("u-docs-theme"))).toBe("dark");
  await toggle.click();
  await expect(toggle).toHaveAccessibleName("Theme: System. Switch to Light.");
  expect(await page.evaluate(() => localStorage.getItem("u-docs-theme"))).toBeNull();
  await page.emulateMedia({ colorScheme: "light" });
  await expect(page.locator("html")).toHaveAttribute("data-u-theme", "light");
});

test("the workflow page control is the same three-state control, named from the string catalog", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto(SITE + "/playground/examples/status-dashboard.html");
  await expect(page.locator("html")).toHaveAttribute("data-u-theme", "dark");
  const toggle = page.locator("#s-theme");
  await expect(toggle).toHaveAccessibleName("Theme: System. Switch to Light.");
  await toggle.click();
  await expect(toggle).toHaveAccessibleName("Theme: Light. Switch to Dark.");
  await expect(page.locator("html")).toHaveAttribute("data-u-theme", "light");
  await toggle.click();
  await toggle.click();
  await expect(toggle).toHaveAccessibleName("Theme: System. Switch to Light.");
  await expect(page.locator("html")).toHaveAttribute("data-u-theme", "dark");
});

test("the Playground preview follows the page, overrides on its own and flags a difference", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto(SITE + "/playground/");
  const preview = page.frameLocator("#preview").locator("html");
  const badge = page.getByRole("button", { name: "Differs from page · Reset" });
  const group = page.getByRole("group", { name: "Preview theme", exact: true });
  await expect(preview).toHaveAttribute("data-u-theme", "light");
  await expect(group.getByRole("radio", { name: "Light" })).toBeChecked();
  await expect(badge).toBeHidden();
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(preview).toHaveAttribute("data-u-theme", "dark");
  await expect(badge).toBeHidden();
  await group.locator("label", { hasText: "Light" }).click();
  await expect(preview).toHaveAttribute("data-u-theme", "light");
  await expect(page.locator("html")).toHaveAttribute("data-u-theme", "dark");
  await expect(badge).toBeVisible();
  await badge.click();
  await expect(preview).toHaveAttribute("data-u-theme", "dark");
  await expect(badge).toBeHidden();
});
