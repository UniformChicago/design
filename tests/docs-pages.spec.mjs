import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { SITE } from "./support/browser.mjs";

const catalog = JSON.parse(readFileSync(new URL("../dist/catalog.json", import.meta.url), "utf8"));
const ids = [...catalog.foundations, ...catalog.components, ...catalog.patterns].map((e) => e.id);
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];
const overflow = (page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test("every catalog entry has a page, with no overflow at 320 and 1280 and axe clean in both themes", async ({
  page,
}) => {
  test.setTimeout(600_000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  for (const id of [...ids, ""]) {
    const response = await page.goto(`${SITE}/docs/${id ? id + "/" : ""}`);
    expect(response.status(), id).toBe(200);
    await expect(page.locator("h1"), id).toHaveCount(1);
    for (const width of [320, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      expect(await overflow(page), `${id} at ${width}`).toBeLessThanOrEqual(0);
    }
    await page.evaluate(async () => {
      const anims = Array.from(document.querySelectorAll("[data-u-arrive] *")).flatMap((el) =>
        el.getAnimations(),
      );
      await Promise.all(anims.map((a) => a.finished));
    });
    for (const theme of ["light", "dark"]) {
      await page.evaluate((t) => document.documentElement.setAttribute("data-u-theme", t), theme);
      const found = (await new AxeBuilder({ page }).setLegacyMode().withTags(TAGS).analyze()).violations.map(
        (v) => `${v.id}: ${v.nodes.length}`,
      );
      expect(found, `${id} (${theme})`).toEqual([]);
    }
  }
  expect(errors).toEqual([]);
});

test("the docs home links each section to its page", async ({ page }) => {
  await page.goto(SITE + "/components/");
  const link = page.locator("#tags .s-ref a");
  await expect(link).toHaveText(/Full reference/);
  await expect(link).toHaveAttribute("href", "../docs/status/");
  await expect(page.locator(".s-side li a[href='../docs/']")).toHaveCount(1);
});

test("a page shows the demo, its HTML closed with a visible Copy, tests and related", async ({ page }) => {
  await page.goto(SITE + "/docs/status/");
  await expect(page.locator(".s-example .s-preview .u-tag").first()).toBeVisible();
  expect(await page.locator(".s-example details").evaluate((d) => d.open)).toBe(false);
  await expect(page.locator(".s-example .s-source__copy")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Tests" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Related" })).toBeVisible();
});

const searchBox = (page) =>
  page.locator(".s-search--header input, .s-search--sheet input").filter({ visible: true });

test("search: '/' focuses it, 'listing status' finds Tags, arrows and Enter pick a result", async ({
  page,
  isMobile,
}) => {
  await page.goto(SITE + "/docs/button/");
  await page.waitForFunction(() => document.documentElement.dataset.sSearch === "on");
  if (isMobile) {
    await page.getByRole("link", { name: "Contents" }).click();
  } else {
    await page.keyboard.press("/");
    await expect(searchBox(page).first()).toBeFocused();
  }
  const input = searchBox(page).first();
  await input.fill("listing status");
  const options = page.locator(".s-results:visible [role=option]");
  await expect(options.first()).toContainText("Tag and status");
  await expect(options.first()).toHaveAttribute("aria-selected", "true");
  // Results are grouped, and the arrow keys move through them.
  expect(await page.locator(".s-results:visible [role=group]").count()).toBeGreaterThan(0);
  if ((await options.count()) > 1) {
    await input.press("ArrowDown");
    await expect(options.nth(1)).toHaveAttribute("aria-selected", "true");
    await input.press("ArrowUp");
    await expect(options.first()).toHaveAttribute("aria-selected", "true");
  }
  await input.press("Enter");
  await expect(page).toHaveURL(/\/docs\/status\/$/);
});

test("search: Escape closes the results, then clears the field", async ({ page, isMobile }) => {
  await page.goto(SITE + "/docs/");
  await page.waitForFunction(() => document.documentElement.dataset.sSearch === "on");
  const input = page.locator(isMobile ? ".s-search--page input" : ".s-search--header input");
  await input.fill("photo");
  await expect(page.locator(".s-results:visible")).toHaveCount(1);
  await input.press("Escape");
  await expect(page.locator(".s-results:visible")).toHaveCount(0);
  await input.press("Escape");
  await expect(input).toHaveValue("");
});

test("on the docs home '/' reaches the site search", async ({ page, isMobile }) => {
  test.skip(isMobile, "a phone opens Contents instead");
  await page.goto(SITE + "/");
  await page.waitForFunction(() => document.documentElement.dataset.sSearch === "on");
  await page.keyboard.press("/");
  await expect(page.locator(".s-search--header input")).toBeFocused();
});

// The pattern-language fields render on the page, from the fragment, for the six complete entries.
const COMPLETE = ["card", "dialog", "field", "status", "map-list", "layout"];
for (const id of COMPLETE) {
  test(`the ${id} page renders every pattern-language field`, async ({ page }) => {
    const entry = [...catalog.foundations, ...catalog.components, ...catalog.patterns].find(
      (e) => e.id === id,
    );
    await page.goto(`${SITE}/docs/${id}/`);
    const guide = page.locator("#dp-guide");
    await expect(page.getByRole("heading", { name: "When to use it" })).toBeVisible();
    await expect(guide.locator("dl.u-facts")).toBeVisible();
    for (const term of [
      "Use when",
      "Use instead",
      "Where it lives",
      "What it balances",
      "When not to use it",
    ])
      await expect(guide.locator("dt", { hasText: term })).toBeVisible();
    await expect(guide).toContainText(entry.useWhen);
    await expect(guide).toContainText(entry.context.replace(/\.$/, ""));
    for (const line of [...entry.forces, ...entry.whenNotToUse]) await expect(guide).toContainText(line);
    // Each alternative is a link to its page, with the reason to pick it.
    for (const alt of entry.useInstead) {
      await expect(guide.locator(`a[href$="/docs/${alt.id}/"]`).first()).toBeVisible();
      await expect(guide).toContainText(alt.when);
    }
    const { contains, containedBy } = entry.relationships;
    if (contains.length) await expect(guide.locator("dt", { hasText: /^Contains$/ })).toBeVisible();
    if (containedBy.length) await expect(guide.locator("dt", { hasText: /^Used inside$/ })).toBeVisible();
    for (const rid of [...contains, ...containedBy])
      await expect(guide.locator(`a[href$="/docs/${rid}/"]`).first()).toBeVisible();
    expect(await overflow(page)).toBeLessThanOrEqual(0);
  });
}

test("every reference page shows the full pattern language", async ({ page }) => {
  // The allowlist is empty: every entry carries every field, so every page shows them.
  expect(ids).toHaveLength(66);
  for (const id of ids) {
    await page.goto(`${SITE}/docs/${id}/`);
    const guide = page.locator("#dp-guide");
    for (const term of ["Use when", "What it balances", "When not to use"])
      await expect(guide.locator("dt", { hasText: term }), `${id}: ${term}`).toBeVisible();
  }
});
