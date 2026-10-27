import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";

// Kit scripts must run on a page that enforces Trusted Types. Enforcement exists in Chromium only; the
// other engines ignore the directive, so the same behaviors are still exercised there.
const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const shell = read("./fixtures/trusted-types.html");
const html = shell.replace(/<!--pattern:([a-z-]+)-->/g, (_, name) =>
  read(`../dist/patterns/${name}.html`).replaceAll("../media/", "/site/media/"),
);
const POLICY = "require-trusted-types-for 'script'";

test.beforeEach(async ({ page }) => {
  await page.route("**/gallery/trusted-types.html", (route) =>
    route.fulfill({
      contentType: "text/html",
      headers: { "Content-Security-Policy": POLICY },
      body: html,
    }),
  );
});

test("kit scripts run under enforced Trusted Types with zero violations", async ({ page, browserName }) => {
  const logged = [];
  page.on("console", (message) => {
    if (["error", "warning"].includes(message.type())) logged.push(message.text());
  });
  page.on("pageerror", (error) => logged.push(String(error)));
  await page.goto("/gallery/trusted-types.html");
  await expect(page.locator("html")).toHaveAttribute("data-u-booted", "true");

  if (browserName === "chromium") {
    // The control: the policy is really enforced, so a markup string assignment is refused.
    const refused = await page.evaluate(() => {
      try {
        document.body.innerHTML = "<b>x</b>";
        return "assigned";
      } catch (error) {
        return error.name;
      }
    });
    expect(refused).toBe("TypeError");
    await page.evaluate(() => (window.__violations.length = 0));
    logged.length = 0;
  }

  // Dialogs: open, close, and focus returns to the trigger.
  const opener = page.locator("[data-u-dialog-open]").first();
  const dialog = page.locator(`#${await opener.getAttribute("data-u-dialog-open")}`);
  await opener.click();
  await expect(dialog).toBeVisible();
  await dialog.locator("[data-u-dialog-close]").first().click();
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();

  // Collection filter.
  const collection = page.locator("[data-u-collection]");
  await collection.locator("[data-u-search]").fill("zzzz-no-match");
  await expect(collection.locator("[data-u-empty]")).toBeVisible();
  await collection.locator("[data-u-clear]").click();
  await expect(collection.locator("[data-u-count]")).toContainText("3");

  // Stepper: validation, advance, back.
  const form = page.locator("[data-u-stepper]");
  await form.locator("[data-u-next]").click();
  await expect(form.locator("#stage-error")).toBeVisible();
  await form.locator("#stage").selectOption({ index: 1 });
  await form.locator("[data-u-next]").click();
  await expect(form.locator("[data-u-step-count]")).toHaveText("Step 2 of 3");
  await form.locator("[data-u-back]").click();
  await expect(form.locator("[data-u-step-count]")).toHaveText("Step 1 of 3");

  // Map list without a renderer: filter and selection update the list and the details.
  const list = page.locator("[data-u-map-list]");
  await list.locator('[data-u-select="courtyard"]').click();
  await expect(list.locator('[data-u-select="courtyard"]')).toHaveAttribute("aria-current", "true");
  await expect(list.locator("[data-u-selection-title]")).toHaveText("The Cedar & Glass Courtyard Residence");
  await list.locator("#property-kind").selectOption("Condo");
  await expect(list.locator("[data-u-record]:not([hidden])").first()).toHaveAttribute("data-kind", "Condo");

  // Context menu: the visible trigger opens it, Escape closes it.
  await list.locator("#property-kind").selectOption("all");
  const trigger = list.locator("[data-u-context-open]").first();
  await trigger.click();
  const menu = page.locator("#property-context");
  await expect(menu).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();

  // Dispose every mount, which also runs through the kit's removal paths.
  await page.evaluate(() =>
    window.__disposers.forEach((dispose) => (typeof dispose === "function" ? dispose() : dispose.destroy())),
  );

  expect(await page.evaluate(() => window.__violations)).toEqual([]);
  expect(logged).toEqual([]);
});
