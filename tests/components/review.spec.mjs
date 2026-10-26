import { test, expect } from "@playwright/test";
import { example, openKit, axe, smallestTarget } from "../support/nav-feedback.mjs";
import { eachBundle } from "../support/bundles.mjs";

// Agent review: effects stated before acting, apply plus Undo through the toast part, diff marks that are not
// color, provenance time through Intl, and the needs-review marker.
const markup = example("review");

for (const theme of ["dark", "light"])
  for (const contrast of ["", "more"])
    test(`review: no axe violations in the ${theme} theme${contrast ? " with more contrast" : ""}`, async ({
      page,
    }) => {
      await openKit(page, markup, { theme, contrast });
      expect(await axe(page)).toEqual([]);
    });

test("without the script the page renders and every action names its effect", async ({ page }) => {
  await openKit(page, markup, { mount: false });
  await expect(page.locator(".u-review")).toBeVisible();
  for (const [name, effect] of [
    ["Approve", /sends the email to 3 recipients/],
    ["Edit", /nothing is sent/],
    ["Reject", /discards the draft/],
  ]) {
    const button = page.getByRole("button", { name, exact: true });
    await expect(button).toHaveAccessibleDescription(effect);
    await expect(page.locator(`#review-${name.toLowerCase()}`)).toBeVisible();
  }
});

test("diff marks are glyph plus text label plus line style, not color alone", async ({ page }) => {
  await openKit(page, markup, { mount: false });
  const ins = page.locator(".u-diff__ins").first();
  const del = page.locator(".u-diff__del").first();
  await expect(ins).toContainText("Added:");
  await expect(del).toContainText("Removed:");
  expect(await ins.evaluate((el) => getComputedStyle(el, "::before").content)).toContain("+");
  expect(await del.evaluate((el) => getComputedStyle(el, "::before").content)).toContain("−");
  expect(await ins.evaluate((el) => getComputedStyle(el).textDecorationLine)).toBe("underline");
  expect(await del.evaluate((el) => getComputedStyle(el).textDecorationLine)).toBe("line-through");
});

test("split diff is two columns wide and stacks on a phone; nothing scrolls sideways", async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 800 });
  await openKit(page, markup, { mount: false });
  const sides = page.locator(".u-diff--split .u-diff__side");
  const [a, b] = await sides.evaluateAll((all) => all.map((el) => el.getBoundingClientRect()));
  expect(Math.abs(a.top - b.top)).toBeLessThan(2);
  await page.setViewportSize({ width: 360, height: 800 });
  const [c, d] = await sides.evaluateAll((all) => all.map((el) => el.getBoundingClientRect()));
  expect(d.top).toBeGreaterThan(c.bottom - 1);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth),
  ).toBe(true);
});

test("needs-review is data-u-state with a glyph and words, and no state class", async ({ page }) => {
  await openKit(page, markup, { mount: false });
  const row = page.locator('[data-u-state="needs-review"]').first();
  await expect(row.locator(".u-review-mark")).toHaveText("Needs review");
  expect(
    await row.locator(".u-review-mark").evaluate((el) => getComputedStyle(el, "::before").content),
  ).toContain("!");
  expect(await row.evaluate((el) => getComputedStyle(el).borderInlineStartWidth)).toBe("3px");
});

eachBundle(["toast", "review"], () => {
  test("provenance time is formatted with Intl in the page language", async ({ page }) => {
    await openKit(page, markup, { lang: "de" });
    const expected = await page.evaluate(() =>
      new Intl.DateTimeFormat("de", { dateStyle: "medium", timeStyle: "short" }).format(
        new Date("2026-10-26T14:05:00Z"),
      ),
    );
    await expect(page.locator(".u-review .u-provenance__time")).toHaveText(expected);
  });

  test("Approve applies at once, the toast offers Undo for the stated window, and Undo restores", async ({
    page,
  }) => {
    await openKit(page, markup);
    await page.evaluate(() => {
      globalThis.events = [];
      document.addEventListener("uniform:review", (e) => globalThis.events.push(e.detail));
    });
    await page.getByRole("button", { name: "Approve", exact: true }).click();
    const bar = page.locator(".u-review");
    await expect(bar).toHaveAttribute("data-u-state", "approved");
    await expect(page.locator(".u-review__actions")).toBeHidden();
    await expect(page.locator(".u-toast")).toContainText("waits a few seconds");
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(bar).toHaveAttribute("data-u-state", "pending");
    await expect(page.getByRole("button", { name: "Approve", exact: true })).toBeFocused();
    const events = await page.evaluate(() => globalThis.events);
    expect(events.map((e) => e.decision)).toEqual(["approve", "undo"]);
    expect(events[0].key).toBeTruthy();
    expect(events[1].key).not.toBe(events[0].key);
  });

  test("a canceled uniform:review applies nothing; Reject and Edit behave as stated", async ({ page }) => {
    await openKit(page, markup);
    await page.evaluate(() =>
      document.addEventListener(
        "uniform:review",
        (e) => e.detail.decision === "approve" && e.preventDefault(),
      ),
    );
    await page.getByRole("button", { name: "Approve", exact: true }).click();
    await expect(page.locator(".u-review")).toHaveAttribute("data-u-state", "pending");
    await expect(page.locator(".u-toast")).toHaveCount(0);
    await page.getByRole("button", { name: "Edit", exact: true }).click();
    await expect(page.locator(".u-review")).toHaveAttribute("data-u-state", "pending");
    await page.getByRole("button", { name: "Reject", exact: true }).click();
    await expect(page.locator(".u-review")).toHaveAttribute("data-u-state", "rejected");
    await expect(page.locator(".u-review__status")).toContainText("Nothing was applied");
  });

  test("the bar fits a 320px screen and its buttons meet the 24px minimum", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await openKit(page, markup);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth),
    ).toBe(true);
    const size = await smallestTarget(page.locator(".u-review__action > .u-button"));
    expect(size.height).toBeGreaterThanOrEqual(24);
  });
});
