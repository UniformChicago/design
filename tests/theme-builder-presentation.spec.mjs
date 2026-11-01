import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { SITE } from "./support/browser.mjs";
import { ready, openColors, closeColors, openTech, setMode } from "./support/theme-builder.mjs";

// The theme builder as a brokerage owner meets it: one plain verdict, the evidence behind a closed
// disclosure, controls that stay in view, forgiving color fields and a short page.
const URL = SITE + "/theme/";
const AA = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];
const phone = (page) => page.locator("#t-bar-colors").isVisible();
const visibleText = (page) => page.evaluate(() => document.body.innerText);

test("the verdict appears exactly once, and the technical details are closed", async ({ page }) => {
  await page.goto(URL);
  await ready(page);
  await expect(page.locator("#t-result")).toBeVisible();
  const text = await visibleText(page);
  expect(text.split("All colors readable").length - 1).toBe(1);
  expect(text).not.toMatch(/Every check passes/);
  expect(text).not.toMatch(/\b\d{3} (contrast )?(pairs|checks)\b/);
  await expect(page.locator("#t-tech")).toHaveJSProperty("open", false);
  await expect(page.locator("#t-tech > summary")).toHaveText("Contrast and technical details");
  // The reason is a tooltip on the badge, not a sentence in the toolbar.
  expect(text).not.toContain("Text passes accessibility contrast");
});

test("no token names or numeric lightness deltas show until the details are opened", async ({ page }) => {
  await page.goto(URL);
  await ready(page);
  const text = await visibleText(page);
  expect(text).not.toMatch(/color\.[a-z]/);
  expect(text).not.toMatch(/palette\.|key\.|glass\.[a-z]/);
  expect(text).not.toMatch(/\d\.\d{2,3} to \d\.\d{2,3}/);
  expect(text).not.toMatch(/APCA|Lightness/);
  await openTech(page);
  const open = await visibleText(page);
  expect(open).toMatch(/color\.on-surface/);
});

test("a failing brand opens the details and lists what failed in plain words first", async ({ page }) => {
  // A solver that reports one failing pair, served in place of the real Worker script.
  await page.route(/\/theme\/worker\.js/, (route) =>
    route.fulfill({
      contentType: "text/javascript",
      body: `import { createTheme } from "../dist/theme.js";
self.addEventListener("message", ({ data }) => {
  const { brand, css, dtcg, report } = createTheme(data.input);
  report.pairs.find((p) => p.role === "color.link" && p.mode === "dark").pass = false;
  self.postMessage({ id: data.id, ok: true, theme: { brand, css, dtcg, report } });
});`,
    }),
  );
  await page.goto(URL);
  await ready(page);
  await expect(page.locator("#t-tech")).toHaveJSProperty("open", true);
  await expect(page.locator("#t-failing li").first()).toHaveText(
    "Links on the page background is too faint in dark mode.",
  );
  await expect(page.locator("#t-result-tag")).toContainText("needs attention");
  expect(await page.locator("#t-failing").evaluate((el) => el.getBoundingClientRect().top)).toBeLessThan(
    await page.locator("#t-checks").evaluate((el) => el.getBoundingClientRect().top),
  );
});

test("the controls sit in a panel beside the preview on wide screens and in the sheet on a phone", async ({
  page,
}) => {
  await page.goto(URL);
  await ready(page);
  await expect(page.locator("#t-brand-toggle")).toHaveCount(0);
  if (await phone(page)) {
    await page.evaluate(() => window.scrollTo(0, 1500));
    await expect(page.locator("#t-bar")).toBeInViewport({ ratio: 1 });
    await expect(page.locator("#t-bar #t-result")).toBeVisible();
    const before = await page.locator("#t-bar-swatch").evaluate((el) => getComputedStyle(el).backgroundColor);
    await openColors(page);
    await expect(page.locator("#t-primary-hex")).toBeInViewport();
    await page.locator("#t-primary-hex").fill("#8a1b4c");
    await ready(page);
    await expect
      .poll(() => page.locator("#t-bar-swatch").evaluate((el) => getComputedStyle(el).backgroundColor))
      .not.toBe(before);
    await closeColors(page);
  } else {
    const width = page.viewportSize().width;
    const panel = await page.locator("#t-form").boundingBox();
    const preview = await page.locator("#t-preview").boundingBox();
    if (width >= 1024) {
      // Two panes: the panel at the inline start, the preview beside it, tops aligned.
      expect(panel.x + panel.width).toBeLessThanOrEqual(preview.x);
      expect(Math.abs(panel.y - preview.y)).toBeLessThan(80);
      await page.evaluate(() => window.scrollTo(0, 1400));
      await expect(page.locator("#t-form")).toBeInViewport();
      await expect(page.locator("#t-toolbar")).toBeInViewport({ ratio: 1 });
    } else {
      expect(panel.y + panel.height).toBeLessThanOrEqual(preview.y + 1);
    }
    await expect(page.locator("#t-primary-hex")).toBeVisible();
    await page.evaluate(() => window.scrollTo(0, 1400));
    await expect(page.locator("#t-toolbar")).toBeInViewport({ ratio: 1 });
    await setMode(page, "dark");
    await expect(page.locator("#t-stage-light")).toBeHidden();
  }
});

test("the preview toolbar is one row with the mode, the verdict and the share and download actions", async ({
  page,
}) => {
  await page.goto(URL);
  await ready(page);
  test.skip(await phone(page), "on a phone the verdict sits in the bottom bar");
  const width = page.viewportSize().width;
  test.skip(width < 1024, "the toolbar wraps in the narrow single column");
  const tops = await page
    .locator("#t-toolbar .u-segmented, #t-result-tag, #t-copy-link, .t-jump")
    .evaluateAll((els) =>
      els.map((el) => Math.round(el.getBoundingClientRect().top + el.getBoundingClientRect().height / 2)),
    );
  expect(Math.max(...tops) - Math.min(...tops)).toBeLessThanOrEqual(4);
  // The detail is a tooltip, not a sentence in the toolbar.
  await expect(page.locator("#t-result-why")).toBeHidden();
  await page.locator("#t-result-button").focus();
  await expect(page.locator("#t-result-why")).toBeVisible();
  await expect(page.locator("#t-result-why")).toContainText("accessibility contrast");
});

test("an optional color is either the primary's or set: Add and Reset, and Neutral is a switch", async ({
  page,
}) => {
  await page.goto(URL);
  await ready(page);
  await openColors(page);
  // One line high: a set row is a coarse-pointer target tall, and the hex fields share one column.
  const boxes = await page
    .locator('.t-pick[data-set="true"]')
    .evaluateAll((els) => els.map((el) => el.getBoundingClientRect()));
  for (const box of boxes) expect(box.height).toBeLessThanOrEqual(56);
  const lefts = await page
    .locator(".t-pick__hex:visible")
    .evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().left)));
  expect(new Set(lefts).size).toBe(1);
  const row = page.locator('.t-pick[data-slot="tertiary"]');
  await expect(row).toHaveAttribute("data-set", "true");
  await expect(page.locator("#t-tertiary-add")).toBeHidden();
  await page.locator("#t-tertiary-reset").click();
  await expect(row).toHaveAttribute("data-set", "false");
  await expect(row).toContainText("Same as primary");
  await expect(page.locator("#t-tertiary-hex")).toBeHidden();
  await expect(page.locator("#t-tertiary-add")).toBeFocused();
  await ready(page);
  await expect
    .poll(() => page.evaluate(() => location.hash))
    .toMatch(/^#1\.draftline-realty\.1b6a8a\.2f7d5b\.\./);
  await page.locator("#t-tertiary-add").click();
  await expect(row).toHaveAttribute("data-set", "true");
  await expect(page.locator("#t-tertiary-hex")).toBeFocused();
  await expect(page.locator("#t-tertiary-hex")).toHaveValue(/^#[0-9a-f]{6}$/);
  const neutral = page.locator("#t-neutral-use");
  await expect(neutral).toHaveAttribute("role", "switch");
  await expect(neutral).not.toBeChecked();
  await expect(page.locator("#t-neutral-hex")).toBeHidden();
  await page.locator('label[for="t-neutral-use"]').click();
  await expect(neutral).toBeChecked();
  await expect(page.locator("#t-neutral-hex")).toHaveValue("#6b7378");
  await closeColors(page);
});

test("the view defaults to one mode below 1600px", async ({ page }) => {
  await page.goto(URL);
  await ready(page);
  const width = await page.evaluate(() => innerWidth);
  if (width < 1600) await expect(page.locator("#t-stage-dark")).toBeHidden();
  else await expect(page.locator("#t-stage-dark")).toBeVisible();
  await expect(page.locator(".u-segmented input[name='t-mode']")).toHaveCount(3);
});

test("an invalid hex says so beside the field, marks the preview out of date and moves nothing", async ({
  page,
}) => {
  await page.goto(URL);
  await ready(page);
  await openColors(page);
  // Offsets from the name field: scrolling inside the colors panel cannot hide a shift.
  const top = (selector) =>
    page
      .locator(selector)
      .evaluate(
        (el) =>
          Math.round(el.getBoundingClientRect().top) -
          Math.round(document.getElementById("t-name").getBoundingClientRect().top),
      );
  const before = [await top("#t-primary-hex"), await top("#t-secondary-hex"), await top("#t-logo")];
  await expect(page.locator("#t-stale")).toHaveAttribute("aria-hidden", "true");
  await page.locator("#t-primary-hex").fill("zzzzzzz");
  await expect(page.locator("#t-primary-error")).toBeVisible();
  await expect(page.locator("#t-primary-error")).toHaveText("Use a hex color like #1b6a8a.");
  await expect(page.locator("#t-primary-hex")).toHaveAttribute("aria-invalid", "true");
  await expect(page.locator("#t-stale")).toHaveAttribute("aria-hidden", "false");
  await expect(page.locator("#t-stale")).toHaveText("Preview out of date");
  const now = async () => [await top("#t-primary-hex"), await top("#t-secondary-hex"), await top("#t-logo")];
  expect(await now()).toEqual(before);
  await page.locator("#t-primary-hex").fill("#1b6a8a");
  await ready(page);
  await expect(page.locator("#t-primary-error")).toBeHidden();
  await expect(page.locator("#t-stale")).toHaveAttribute("aria-hidden", "true");
  expect(await now()).toEqual(before);
});

test("hex reads with or without the hash, in three digits, and pasted with spaces", async ({ page }) => {
  await page.goto(URL);
  await ready(page);
  await openColors(page);
  const hex = page.locator("#t-primary-hex");
  for (const [typed, expected] of [
    ["1b6a8a", "#1b6a8a"],
    ["abc", "#aabbcc"],
    ["  #1B 6A 8A ", "#1b6a8a"],
    ["#A1B2C3\n", "#a1b2c3"],
  ]) {
    await hex.fill(typed);
    await hex.blur();
    await expect(hex).toHaveValue(expected);
    await expect(page.locator("#t-primary-error")).toBeHidden();
  }
});

test("a sample brand applies its colors in one click", async ({ page }) => {
  await page.goto(URL);
  await ready(page);
  await openColors(page);
  await expect(page.locator("[data-sample]")).toHaveCount(3);
  const before = await page
    .locator("#t-stage-light")
    .evaluate((el) => getComputedStyle(el).getPropertyValue("--u-color-primary"));
  await page.locator('[data-sample="prairie"]').click();
  await expect(page.locator("#t-primary-hex")).toHaveValue("#2f6b3a");
  await expect(page.locator("#t-secondary-hex")).toHaveValue("#8a5a12");
  await expect(page.locator('[data-sample="prairie"]')).toHaveAttribute("aria-pressed", "true");
  await ready(page);
  await expect
    .poll(() =>
      page
        .locator("#t-stage-light")
        .evaluate((el) => getComputedStyle(el).getPropertyValue("--u-color-primary")),
    )
    .not.toBe(before);
  await expect(page.locator("#t-name")).toHaveValue("Draftline Realty");
  await expect(page.locator("#t-name")).not.toHaveValue(/my-brand/);
});

test("what we changed shows your color beside the one used, and hides moves too small to see", async ({
  page,
}) => {
  await page.goto(URL + "#1.draftline-realty.f5d90a.2f7d5b.c8402a..f");
  await ready(page);
  const change = page.locator(".t-change").first();
  await expect(change).toBeVisible();
  await expect(change.locator(".t-swatch")).toHaveCount(2);
  await expect(change).toContainText(/Darkened( slightly)? so white button text stays readable\./);
  await page.goto(URL + "#1.draftline-realty.1b6a8a.2f7d5b.c8402a..f");
  await page.reload();
  await ready(page);
  await expect(page.locator(".t-change")).toHaveCount(0);
  await expect(page.locator("#t-changes-list")).toContainText("too small to see");
});

test("the locked panel is a bounded table of the status colors and the focus ring, with one lock", async ({
  page,
}) => {
  await page.goto(URL);
  await ready(page);
  const rows = page.locator("#t-locked-list tr");
  await expect(rows).toHaveCount(5);
  await expect(page.locator(".t-locked svg use[href$='u-icon-lock']")).toHaveCount(1);
  await expect(page.locator("#t-locked-text")).toHaveText(
    "Your brand never changes these, so a red 'Sold' is never mistaken for your logo color.",
  );
  await expect(page.locator("#t-locked-note")).toHaveText(
    "AA needs 4.5:1 for text and 3:1 for the focus ring",
  );
  await expect(page.locator("#t-locked-focus")).toHaveText("Shows where the keyboard is");
  for (const role of ["success", "warning", "danger", "info"]) {
    const row = rows.filter({ has: page.locator(`.t-locked__text--${role}`) });
    await expect(row.locator(".t-locked__ratio").first()).toHaveText(/^\d+\.\d:1$/);
    await expect(row.locator(".t-locked__result")).toHaveText("AA");
    const colors = await row.locator(".t-locked__text").evaluate((el) => {
      const style = getComputedStyle(el);
      return {
        ink: style.color,
        surface: style.backgroundColor,
        neutral: getComputedStyle(document.body).color,
      };
    });
    expect(colors.ink).not.toBe(colors.neutral);
    expect(colors.ink).not.toBe(colors.surface);
  }
  const focus = page.getByRole("button", { name: "Try focus", exact: true });
  await focus.focus();
  await expect(focus).toBeFocused();
  expect(await focus.evaluate((el) => parseFloat(getComputedStyle(el).outlineWidth))).toBeGreaterThan(0);
  await expect(rows.last().locator(".t-locked__result")).toHaveText("AA");
  // Bounded: no wider than the workspace, and the table does not stretch across a wide screen.
  const table = await page.locator(".t-locked__table").boundingBox();
  expect(table.width).toBeLessThanOrEqual(768 + 1);
});

test("every disclosure is one framed row with a chevron, and the install lines follow the Name field", async ({
  page,
}) => {
  await page.goto(URL);
  await ready(page);
  for (const id of ["#t-tech", "#t-dev"]) {
    await expect(page.locator(`${id} > summary .t-disclosure__chevron`)).toBeVisible();
    await expect(page.locator(id)).toHaveClass(/t-disclosure/);
  }
  await openColors(page);
  await expect(page.locator("#t-install")).toContainText('data-u-brand="draftline-realty"');
  await page.locator("#t-name").fill("Prairie Home & Co");
  await expect(page.locator("#t-install")).toContainText('href="/prairie-home-and-co.css"');
  await expect(page.locator("#t-install")).toContainText('data-u-brand="prairie-home-and-co"');
  // The copy control sits in the corner of the framed block.
  const block = await page.locator("#t-install").locator("xpath=..").boundingBox();
  const copy = await page.locator("#t-copy-install").boundingBox();
  expect(copy.x + copy.width).toBeLessThanOrEqual(block.x + block.width);
  expect(copy.y).toBeGreaterThanOrEqual(block.y);
  expect(copy.y + copy.height).toBeLessThanOrEqual(block.y + 64);
  await closeColors(page);
});

test("the downloads lead with brand.css and keep the developer choices closed", async ({ page }) => {
  await page.goto(URL);
  await ready(page);
  await expect(page.locator("#t-download-css")).toContainText("Download brand.css");
  await expect(page.locator("#t-install")).toBeVisible();
  await expect(page.locator("#t-copy-install")).toBeVisible();
  await expect(page.locator("#t-copy-link")).toBeVisible();
  await expect(page.locator("#t-dev")).toHaveJSProperty("open", false);
  await expect(page.locator("#t-download-json")).toBeHidden();
  await expect(page.locator("#t-snippet-source")).toBeHidden();
});

test("the preview is a Draftline page whose listings come from the shared dataset", async ({ page }) => {
  await page.goto(URL);
  await ready(page);
  const stage = page.locator("#t-stage-light");
  await expect(stage.locator(".u-card")).toHaveCount(3);
  await expect(stage.locator(".t-photo img")).toBeVisible();
  await expect(stage.locator(".t-glass__badge")).toBeVisible();
  await expect(stage.locator(".t-components")).toHaveJSProperty("open", false);
  await expect(stage.locator("#c-actions-light")).toBeHidden();
  await expect(stage.locator('[data-t="name"]')).toHaveText("Draftline Realty");
});

test("at 1280px the page is at most 60% of its old 6,716px height", async ({ page }) => {
  const size = page.viewportSize();
  test.skip(size.width !== 1280, "measured at 1280");
  await page.goto(URL);
  await ready(page);
  await page.waitForLoadState("load");
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  expect(height).toBeLessThanOrEqual(Math.round(6716 * 0.6));
});

for (const scheme of ["light", "dark"])
  test(`axe passes in ${scheme} with the sheet, the badge and the disclosures`, async ({ page }) => {
    await page.addInitScript((s) => localStorage.setItem("u-docs-theme", s), scheme);
    await page.goto(URL);
    await ready(page);
    await page.locator("#t-stage-light .t-components > summary").first().click();
    const results = await new AxeBuilder({ page }).setLegacyMode().withTags(AA).analyze();
    expect(
      results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`),
    ).toEqual([]);
    if (await phone(page)) {
      await openColors(page);
      const sheet = await new AxeBuilder({ page }).setLegacyMode().withTags(AA).analyze();
      expect(sheet.violations.map((v) => v.id)).toEqual([]);
    }
  });
