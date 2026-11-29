import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { SITE } from "./support/browser.mjs";
import { withMetrics } from "../site/data/draftline.mjs";

// "Today at Draftline": the hero decision, the figures, the states, and the words the page may not use.
const url = SITE + "/playground/examples/status-dashboard.html";
const data = withMetrics(
  JSON.parse(readFileSync(new URL("../site/data/draftline.json", import.meta.url), "utf8")),
);
const approve = (page) => page.getByRole("button", { name: "Approve", exact: true });
const reviewCount = (page) => page.locator("#kpi-review [data-u-review-count]");
const state = async (page, name) => {
  await page
    .locator(".u-segmented__option")
    .filter({ has: page.locator(`input[value="${name}"]`) })
    .click();
};

test("the hero action comes first and states what each choice does", async ({ page }) => {
  await page.goto(url);
  const hero = page.locator("#hero");
  await expect(hero).toContainText("Counter on The Northfield Brick Bungalow expires in 3 hours");
  await expect(hero).toContainText("The assistant drafted the reply.");
  await expect(hero.locator(".u-diff ins")).toContainText("$638,000");
  await expect(hero.locator(".u-diff del")).toContainText("$625,000");
  await expect(hero.locator(".u-provenance__who").first()).toHaveText("Drafted by assistant");
  for (const id of ["hero-approve", "hero-edit", "hero-reject"])
    await expect(page.locator(`#${id}`)).toContainText(/^\s*(Approve|Edit|Reject): /);
  await expect(approve(page)).toHaveAccessibleDescription(/sends the email to Tobias Merrifield/);
  // Hero first: above the figures on every width, so on a phone it leads.
  const [h, k] = await Promise.all([hero.boundingBox(), page.locator("#kpis").boundingBox()]);
  expect(h.y).toBeLessThan(k.y);
  if (page.viewportSize().width <= 700) expect(h.y).toBeLessThan(page.viewportSize().height);
});

test("the figures are the loader's derived metrics, each with a unit and an as-of time", async ({ page }) => {
  await page.goto(url);
  const number = async (id) =>
    Number((await page.locator(id).innerText()).replace(/[^0-9]/g, "").split(/\s/)[0]);
  const m = data.metrics;
  expect(await number("#kpi-pipeline")).toBe(m.pipeline);
  expect(await page.locator("#kpi-closings").innerText()).toBe(`${m.closingsIn30Days} closings`);
  expect(await number("#kpi-commission")).toBe(m.commissionPending);
  expect(Number(await reviewCount(page).innerText())).toBe(m.reviewQueue);
  const notes = await page.locator("#kpis .u-stat__note").allInnerTexts();
  expect(notes).toHaveLength(4);
  for (const note of notes) expect(note).toMatch(/as of Nov 2, 9:00 AM UTC$/);
  await expect(page.locator("#kpi-pipeline")).toContainText("$");
});

test("approving collapses the hero into the activity, ticks the count down and Undo restores it", async ({
  page,
}) => {
  await page.goto(url);
  await approve(page).click();
  const entry = page.locator("#timeline li").first();
  await expect(entry).toContainText("You approved");
  await expect(entry).toContainText("sent 10:42");
  await expect(page.locator("#hero")).toBeHidden();
  await expect(page.locator("#all-clear")).toBeVisible();
  await expect(page.locator("#all-clear")).toContainText("Nothing needs you");
  await expect(reviewCount(page)).toHaveText(String(data.metrics.reviewQueue - 1));
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.locator("#hero")).toBeVisible();
  await expect(page.locator("#all-clear")).toBeHidden();
  await expect(reviewCount(page)).toHaveText(String(data.metrics.reviewQueue));
  await expect(page.locator("#timeline li").first()).not.toContainText("You approved · sent");
  await expect(page.locator("#timeline li")).toHaveCount(5);
  await expect(approve(page)).toBeVisible();
});

test("under reduced motion the hero is gone at once", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(url);
  await approve(page).click();
  await expect(page.locator("#hero")).toBeHidden({ timeout: 100 });
  await expect(page.locator("#all-clear-title")).toBeFocused();
});

test("rejecting records it, sends nothing and can be undone", async ({ page }) => {
  await page.goto(url);
  await page.getByRole("button", { name: "Reject", exact: true }).click();
  await expect(page.locator("#timeline li").first()).toContainText("You rejected");
  await expect(page.locator("#timeline li").first()).toContainText("nothing sent");
  await expect(reviewCount(page)).toHaveText(String(data.metrics.reviewQueue - 1));
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.locator("#hero")).toBeVisible();
  await expect(page.locator("#timeline li")).toHaveCount(5);
});

test("Edit opens the draft in a sheet and the saved text replaces the preview", async ({ page }) => {
  await page.goto(url);
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  const area = page.getByLabel("Message to Tobias Merrifield");
  await expect(area).toBeVisible();
  await area.fill("Hello Tobias, the sellers counter at $638,000.");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.locator("#email-body")).toHaveText("Hello Tobias, the sellers counter at $638,000.");
  await expect(page.locator("#email-provenance .u-provenance__who")).toHaveText("Edited by you");
  // Nothing was sent: the hero is still waiting for a decision.
  await expect(approve(page)).toBeVisible();
});

test("every state renders", async ({ page }) => {
  await page.goto(url);
  await expect(page.locator("#hero")).toBeVisible();
  await state(page, "clear");
  await expect(page.locator("#all-clear")).toContainText("Nothing needs you");
  await expect(page.locator("#hero")).toBeHidden();
  await expect(reviewCount(page)).toHaveText("0");
  await state(page, "first");
  await expect(page.locator("#first-day")).toContainText("Set up Draftline");
  await expect(page.locator("#first-day li")).toHaveCount(3);
  await expect(page.locator("#kpis-first")).toBeVisible();
  await state(page, "loading");
  await expect(page.locator("#kpis-loading .u-stat[aria-busy='true']")).toHaveCount(4);
  await expect(page.locator("#loading")).toBeVisible();
  await state(page, "error");
  await expect(page.locator("#failed")).toContainText("Last updated");
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
  // Retrying goes through loading and returns to today.
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.locator("#kpis-loading")).toBeVisible();
  await expect(page.locator("#hero")).toBeVisible();
  await expect(page.locator("input[name=state][value=today]")).toBeChecked();
});

test("the page uses the dataset's words and none of the old sample copy", async ({ page }) => {
  await page.goto(url);
  const text = await page.locator("main").innerText();
  for (const word of [/Sample/i, /license/i, /Plan details/i, /Property context/i, /Preview/i])
    expect(text).not.toMatch(word);
  expect(text.match(/Example data/g)).toHaveLength(1);
  await expect(page.locator(".u-panel--accent")).toHaveCount(0);
  await expect(page.locator("h1")).toHaveText("Today at Draftline");
  await expect(page.locator(".u-dashboard__queue li")).toHaveCount(4);
  await expect(page.locator(".u-dashboard__queue .u-tag")).toHaveCount(4);
  await expect(page.locator(".u-dashboard__calendar li")).toHaveCount(3);
  await expect(page.locator("#timeline .u-provenance__who").first()).toHaveText("Drafted by assistant");
});

for (const width of [320, 390, 1280])
  test(`the dashboard does not overflow at ${width}px in any state`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto(url);
    for (const name of ["today", "clear", "first", "loading", "error"]) {
      await state(page, name);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name).toBe(true);
    }
  });

for (const scheme of ["light", "dark"])
  test(`axe is clean in ${scheme} for each state`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.addInitScript((value) => localStorage.setItem("u-docs-theme", value), scheme);
    await page.goto(url);
    for (const name of ["today", "clear", "first", "loading", "error"]) {
      await state(page, name);
      const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
      expect(result.violations, name).toEqual([]);
    }
  });
