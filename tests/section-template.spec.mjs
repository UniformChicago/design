import { test, expect } from "@playwright/test";
import { SITE, allowClipboard } from "./support/browser.mjs";
import { readdirSync } from "node:fs";
import { exampleMarkup } from "../build/example-assets.mjs";

const ROOT = new URL("..", import.meta.url).pathname.replace(/\/$/, "");

// The docs home builds every section from one template: purpose, use-when, live demo, HTML behind a
// closed "Show HTML" disclosure with a copy control that works while it is closed.

test("every example's HTML is closed by default, and its copy control is visible and works closed", async ({
  page,
  context,
  browserName,
}) => {
  await allowClipboard(context, browserName);
  await page.goto(SITE + "/components/");
  const names = readdirSync(new URL("../site/examples/", import.meta.url)).map((f) =>
    f.replace(/\.html$/, ""),
  );
  const examples = page.locator(".s-example");
  expect(await examples.count()).toBe(names.length);
  const open = await examples.evaluateAll((all) => all.map((e) => e.querySelector("details")?.open));
  expect(open.every((o) => o === false)).toBe(true);
  const copy = page.locator(".s-example .s-source__copy");
  expect(await copy.count()).toBe(names.length);
  for (const button of await copy.all()) await expect(button).toBeVisible();
  // Copy the first example without opening it.
  const first = examples.first();
  await first.scrollIntoViewIfNeeded();
  await first.locator(".s-source__copy").click();
  await expect(first.locator(".s-source__copy")).toHaveAttribute("data-u-state", "copied");
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  const sources = names.map((n) => exampleMarkup(ROOT, `site/examples/${n}.html`).trimEnd());
  expect(sources).toContain(clip);
  expect(await first.locator("details").evaluate((d) => d.open)).toBe(false);
  // Opening shows the code.
  await first.locator("summary").click();
  await expect(first.locator("pre")).toBeVisible();
});

test("every section has a purpose line and a use-when line", async ({ page }) => {
  await page.goto(SITE + "/components/");
  const rows = await page.locator(".s-main > section").evaluateAll((all) =>
    all.map((s) => ({
      id: s.id,
      purpose: s.querySelector(":scope > .s-purpose")?.textContent.trim() ?? "",
      use: s.querySelector(":scope > .s-use")?.textContent.trim() ?? "",
      anchor: s.querySelector(":scope > h2 > .s-anchor")?.getAttribute("href"),
      top: !!s.querySelector(":scope > .s-top"),
    })),
  );
  await expect(page.locator(".s-top")).toHaveCount(1);
  expect(rows.length).toBeGreaterThan(40);
  for (const row of rows) {
    expect(row.purpose.length, row.id).toBeGreaterThan(10);
    expect(row.use, row.id).toMatch(/^Use when .+Use instead .+/);
    expect(row.anchor, row.id).toBe("#" + row.id);
    expect(row.top, row.id).toBe(false);
  }
});

test("group bands open Foundations, Components, Visualizations and Project with a count", async ({
  page,
}) => {
  await page.goto(SITE + "/components/");
  const bands = await page.locator(".s-band").evaluateAll((all) =>
    all.map((b) => ({
      title: b.querySelector(".s-band__title").textContent,
      purpose: b.querySelector(".s-band__purpose").textContent.length > 10,
      count: Number(b.querySelector(".s-band__count").textContent.match(/\d+/)[0]),
    })),
  );
  expect(bands.map((b) => b.title)).toEqual(["Foundations", "Components", "Visualizations", "Project"]);
  expect(bands.every((b) => b.purpose && b.count > 0)).toBe(true);
});

test("the docs home is at least 25% shorter than before the template (52621px at 1280px; now far shorter)", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(SITE + "/components/");
  await page.waitForLoadState("load");
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  expect(height).toBeLessThanOrEqual(52621 * 0.75);
});

for (const id of ["tags", "tables", "maps", "licensing"]) {
  test(`a hash load of /components/#${id} lands the heading near the top and does not move later`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(SITE + `/components/#${id}`);
    const top = () => page.locator(`#${id} > h2`).evaluate((h) => h.getBoundingClientRect().top);
    await page.waitForLoadState("load");
    await page.waitForTimeout(300);
    const landed = await top();
    expect(landed).toBeGreaterThanOrEqual(0);
    // licensing is the last section: the page may be too short to scroll it to the very top.
    if (id !== "licensing") expect(landed).toBeLessThanOrEqual(100);
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior)).toBe("auto");
    await page.waitForTimeout(1800);
    expect(Math.abs((await top()) - landed)).toBeLessThanOrEqual(1);
  });
}
