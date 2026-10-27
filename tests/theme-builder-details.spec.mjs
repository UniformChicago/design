import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { SITE } from "./support/browser.mjs";
import { ready, openColors, closeColors, openTech, openDev } from "./support/theme-builder.mjs";

// More theme builder behavior: bad links, refused files, the Worker fallback, waiting actions, the preview
// image's layout, the install snippet and touch targets.
const URL = SITE + "/theme/";
const LOGO = new globalThis.URL("./fixtures/logo-two-colors.png", import.meta.url).pathname;
const catalog = (page, key) => page.evaluate((k) => globalThis.UniformStrings.catalog()[k], key);

test("a malformed share link never breaks the page", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(URL + "#1.%E0");
  await ready(page);
  await expect(page.locator("#t-app")).toBeVisible();
  await expect(page.locator("#t-notice")).toHaveText(await catalog(page, "theme.error.share"));
  await openColors(page);
  await expect(page.locator("#t-primary-hex")).toHaveValue("#1b6a8a");
  expect(errors).toEqual([]);
});

test("the logo field takes PNG, JPEG and WebP, and says why SVG and other files are refused", async ({
  page,
}) => {
  await page.goto(URL);
  await ready(page);
  await openColors(page);
  const accept = await page.locator("#t-logo").getAttribute("accept");
  expect(accept).toMatch(/image\/png.*image\/jpeg.*image\/webp/);
  expect(accept).not.toMatch(/svg|image\/\*/);
  await expect(page.locator("#t-logo-hint")).toContainText("SVG is not supported");
  await page.setInputFiles("#t-logo", {
    name: "logo.svg",
    mimeType: "image/svg+xml",
    buffer: Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10"/></svg>',
    ),
  });
  await expect(page.locator("#t-notice")).toHaveText(await catalog(page, "theme.status.imageSvg"));
  await expect(page.locator(".t-candidate")).toHaveCount(0);
  await page.setInputFiles("#t-logo", {
    name: "notes.png",
    mimeType: "image/png",
    buffer: Buffer.from("not an image"),
  });
  await expect(page.locator("#t-notice")).toHaveText(await catalog(page, "theme.status.imageFailed"));
  await expect(page.locator(".t-candidate")).toHaveCount(0);
});

test("when the Worker cannot start the solve runs on the page and both notices stay", async ({ page }) => {
  await page.route(/\/theme\/worker\.js/, (route) => route.abort());
  await page.goto(URL + "#1.harbor.1b6a8a..c8402a..f");
  await ready(page);
  await expect(page.locator("#t-stage-light")).toHaveAttribute("data-u-brand", "harbor");
  await expect(page.locator("#t-notice-system")).toHaveText(
    await catalog(page, "theme.status.workerFallback"),
  );
  await expect(page.locator("#t-notice")).toHaveText(await catalog(page, "theme.status.shared"));
  await openColors(page);
  await page.locator("#t-primary-hex").fill("#334455");
  await ready(page);
  await expect.poll(() => page.evaluate(() => location.hash)).toContain("334455");
  await expect(page.locator("#t-notice-system")).toBeVisible();
});

test("a download pressed while a solve is running waits for it", async ({ page }) => {
  await page.goto(URL);
  await ready(page);
  await openColors(page);
  await page.locator("#t-primary-hex").fill("#8a1b4c");
  await closeColors(page);
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.locator("#t-download-css").click({ force: true }),
  ]);
  const expected = await page.evaluate(async () => {
    const { createTheme } = await import("/dist/theme.js");
    return createTheme({
      name: "draftline-realty",
      colors: { primary: "#8a1b4c", secondary: "#2f7d5b", tertiary: "#c8402a" },
      material: "frosted",
    }).css;
  });
  expect(readFileSync(await download.path(), "utf8")).toBe(expected);
});

test("the preview image keeps every swatch and label inside its half", async ({ page }) => {
  await page.goto(URL + "#1.a-rather-long-brand-name.1b6a8a.2f7d5b.c8402a..f");
  await ready(page);
  await openDev(page);
  const rows = await page.locator("#t-card").evaluate(async (canvas) => {
    await new Promise((r) => setTimeout(r, 300));
    const context = canvas.getContext("2d");
    const half = canvas.width / 2;
    const pixel = (x, y) => [...context.getImageData(x, y, 1, 1).data].join(",");
    // Bare surface on both sides of the seam and at the outer edges, on rows holding a swatch and its label.
    return [300, 392].flatMap((y) => [
      [pixel(half - 4, y), pixel(5, y)],
      [pixel(canvas.width - 5, y), pixel(half + 5, y)],
    ]);
  });
  for (const [seam, edge] of rows) expect(seam).toBe(edge);
});

test("the install lines lead, and the developer snippet names where the kit's files live and offers jsDelivr", async ({
  page,
}) => {
  await page.goto(URL);
  await ready(page);
  await expect(page.locator("#t-install")).toHaveText(
    '<link rel="stylesheet" href="/draftline-realty.css" />\n<html lang="en" data-u-brand="draftline-realty">',
  );
  await openDev(page);
  const snippet = page.locator("#t-snippet");
  await expect(snippet).toContainText("/design/design.css");
  await expect(page.locator('[data-t-caption="hosted"]')).toContainText("wherever you copied");
  await expect(page.locator('[data-t-caption="hosted"] a')).toHaveAttribute(
    "href",
    /docs\/distribution\.md$/,
  );
  // npm is not offered until the package is published
  await expect(page.locator('#t-snippet-source option[value="npm"]')).toHaveCount(0);
  await page.locator("#t-snippet-source").selectOption("cdn");
  const cdn = JSON.parse(readFileSync(new globalThis.URL("../dist/cdn.json", import.meta.url), "utf8")).files[
    "design.css"
  ];
  await expect(snippet).toContainText(cdn.url);
  await expect(snippet).toContainText(`integrity="${cdn.integrity}"`);
  await expect(snippet).toContainText('href="/draftline-realty.css"');
  await expect(page.locator('[data-t-caption="cdn"]')).toContainText("the one you host yourself");
});

test("a coarse pointer gets 44px targets on every builder control", async ({ page }) => {
  await page.goto(URL);
  await ready(page);
  test.skip(!(await page.evaluate(() => matchMedia("(pointer: coarse)").matches)), "needs a touch device");
  await openTech(page);
  await openDev(page);
  await page.locator("#t-checks details.t-role").first().locator("summary").click();
  await openColors(page);
  await page.setInputFiles("#t-logo", LOGO);
  await expect(page.locator(".t-candidate")).toHaveCount(2);
  const small = await page.locator("#t-form, #t-app, #t-bar").evaluateAll((nodes) => {
    const app = { querySelectorAll: (sel) => nodes.flatMap((n) => [...n.querySelectorAll(sel)]) };
    const found = [];
    const SELECTOR = 'a[href], button, input:not([type="hidden"]), select, summary';
    for (const el of app.querySelectorAll(SELECTOR)) {
      if (el.closest(".t-stage, [hidden]") || el.disabled || el.getAttribute("aria-disabled") === "true")
        continue;
      const target =
        el.matches('input[type="checkbox"], input[type="radio"]') && el.labels?.[0] ? el.labels[0] : el;
      if (target.matches("a") && getComputedStyle(target).display === "inline") continue;
      const r = target.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) continue;
      if (r.height < 43.5 || r.width < 43.5)
        found.push(`${el.tagName}#${el.id || el.className} ${Math.round(r.width)}x${Math.round(r.height)}`);
    }
    return found;
  });
  expect(small).toEqual([]);
});

test("the jump link reaches the downloads and keeps the share link", async ({ page }) => {
  await page.goto(URL);
  await ready(page);
  const before = await page.evaluate(() => location.hash);
  await page.locator(".t-jump").click();
  await expect(page.locator("#t-outputs-title")).toBeInViewport();
  await expect.poll(() => page.evaluate(() => location.hash)).toBe(before);
});
