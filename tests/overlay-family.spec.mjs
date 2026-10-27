import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { example, openKit } from "./support/nav-feedback.mjs";

// The overlay family (dialog, sheet, popover, toast) differs in size and anchor only. Drift fails here:
// every titled overlay's header title computes the same type role, its close control sits at the inline end
// at the same offset from the surface, and the toast follows one placement rule.
const site = (name) => readFileSync(new URL(`../site/examples/${name}.html`, import.meta.url), "utf8");
const markup = site("dialog") + example("sheet") + example("popover");
// The popover and the sheet have no close in their markup: give them the family's, as an adopter would.
const withClose = (html, id) =>
  html.replace(
    new RegExp(`(id="${id}"[\\s\\S]*?</h2>)`),
    `$1<button type="button" class="u-icon-button u-overlay__close" data-u-sheet-close aria-label="Close"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12" /></svg></button>`,
  );
const page_ = withClose(withClose(markup, "popover-price"), "sheet-filters-title");

// Distance of the close button's visible edge from the surface's inline end, and the title's role.
const measure = (surface) => {
  const title = surface.querySelector(".u-overlay__title");
  const t = getComputedStyle(title);
  const close = surface.querySelector(".u-overlay__close");
  const box = surface.getBoundingClientRect();
  const c = close.getBoundingClientRect();
  const surfaceEdge = box.right - parseFloat(getComputedStyle(surface).borderRightWidth);
  return {
    role: [t.fontFamily, t.fontSize, t.fontWeight, t.lineHeight, t.letterSpacing].join("|"),
    end: Math.round((surfaceEdge - c.right) * 10) / 10,
    width: Math.round(c.width),
    height: Math.round(c.height),
  };
};

test("every overlay header has the same title role and the same close position", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openKit(page, page_);
  const seen = {};
  await page.getByRole("button", { name: "Review action" }).click();
  seen.dialog = await page.evaluate(`(${measure})(document.getElementById("example-dialog"))`);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "About this price" }).click();
  seen.popover = await page.evaluate(`(${measure})(document.getElementById("popover-price"))`);
  await page.keyboard.press("Escape");
  await page.getByRole("link", { name: "Filters" }).click();
  await page.waitForFunction(() => !document.getAnimations().some((a) => a.playState === "running"));
  seen.sheet = await page.evaluate(`(${measure})(document.getElementById("sheet-filters"))`);
  // The title is one role and the close button is the same 44px box at the same inline-end offset.
  const roles = new Set(Object.values(seen).map((m) => m.role));
  expect([...roles], JSON.stringify(seen)).toHaveLength(1);
  const ends = Object.values(seen).map((m) => m.end);
  expect(Math.max(...ends) - Math.min(...ends), JSON.stringify(seen)).toBeLessThanOrEqual(0.5);
  for (const m of Object.values(seen)) {
    expect(m.width).toBeGreaterThanOrEqual(44);
    expect(m.height).toBeGreaterThanOrEqual(44);
  }
});

test("a phone sheet's close button keeps the same inline-end offset as the dialog's", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await openKit(page, page_);
  await page.getByRole("button", { name: "Review action" }).click();
  const dialog = await page.evaluate(`(${measure})(document.getElementById("example-dialog"))`);
  await page.keyboard.press("Escape");
  await page.getByRole("link", { name: "Filters" }).click();
  await page.waitForFunction(() => !document.getAnimations().some((a) => a.playState === "running"));
  const sheet = await page.evaluate(`(${measure})(document.getElementById("sheet-filters"))`);
  expect(sheet.role).toBe(dialog.role);
  expect(Math.abs(sheet.end - dialog.end)).toBeLessThanOrEqual(0.5);
});

test("the footer puts the primary action at the inline end", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openKit(page, page_);
  await page.getByRole("button", { name: "Review action" }).click();
  const [cancel, confirm, surface] = await Promise.all([
    page.getByRole("button", { name: "Cancel" }).boundingBox(),
    page.getByRole("button", { name: "Confirm" }).boundingBox(),
    page.locator("#example-dialog").boundingBox(),
  ]);
  expect(confirm.x).toBeGreaterThan(cancel.x);
  expect(surface.x + surface.width - (confirm.x + confirm.width)).toBeLessThan(40);
});

test("a destructive dialog has a verb-labelled danger primary and starts on the quiet cancel", async ({
  page,
}) => {
  await openKit(page, page_);
  await page.getByRole("button", { name: "Delete sample" }).first().click();
  const modal = page.getByRole("alertdialog", { name: "Delete this sample?" });
  await expect(modal).toBeVisible();
  await expect(modal.getByRole("button", { name: "Keep sample" })).toBeFocused();
  await expect(modal.getByRole("button", { name: "Delete sample" })).toHaveClass(/u-button--danger/);
  await expect(modal.locator(".u-status")).toBeVisible();
});

test("the sticky footer stays in view above the safe area when a phone dialog scrolls", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 420 });
  await openKit(
    page,
    page_.replace("No records will be changed.", "No records will be changed. ".repeat(60)),
  );
  await page.getByRole("button", { name: "Review action" }).click();
  const footer = page.locator("#example-dialog .u-overlay__footer");
  await expect(footer).toBeInViewport({ ratio: 1 });
  await expect(page.locator("#example-dialog .u-overlay__footer")).toHaveCSS("position", "sticky");
});

// Toast placement: near the trigger on a wide screen and never under a sticky header; bottom-center above the
// safe area on a phone.
const header = `<header class="u-shell-header"><span>Site</span></header>`;
const body = (gap) =>
  `${header}<p style="height:${gap}px;margin:0"></p><button type="button" id="act">Archive</button><p style="height:2000px"></p>`;
const toast = (page, near) =>
  page.evaluate((near) => {
    UniformInteractions.toast("Archived.", {
      near: near && document.querySelector(near),
      undo: () => {},
      timeout: 0,
    });
  }, near);
const settled = (page) =>
  page.waitForFunction(() => !document.getAnimations().some((a) => a.playState === "running"));

test("on a wide screen the toast never overlaps the sticky header, even when its trigger is under it", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openKit(page, body(40), {
    head: "<style>.u-shell-header{position:sticky;top:0;height:64px;background:Canvas;z-index:20}</style>",
  });
  await page.evaluate(() => window.scrollTo(0, 900));
  await page.evaluate(() => document.getElementById("act").scrollIntoView({ block: "start" }));
  await page.evaluate(() => window.scrollBy(0, 20)); // the trigger now sits beneath the header
  await toast(page, "#act");
  await settled(page);
  const [bar, item] = await Promise.all([
    page.locator(".u-shell-header").boundingBox(),
    page.locator(".u-toast").boundingBox(),
  ]);
  expect(item.y).toBeGreaterThanOrEqual(bar.y + bar.height);
});

test("on a phone the toast is bottom-center above the safe area, whatever its trigger", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await openKit(page, body(40), {
    head: "<style>.u-shell-header{position:sticky;top:0;height:64px;background:Canvas;z-index:20}</style>",
  });
  await toast(page, "#act");
  await settled(page);
  const item = await page.locator(".u-toast").boundingBox();
  const height = await page.evaluate(() => innerHeight);
  expect(item.y + item.height).toBeLessThanOrEqual(height - 8);
  expect(item.y + item.height).toBeGreaterThan(height - 40);
  expect(Math.abs(item.x + item.width / 2 - 390 / 2)).toBeLessThan(2);
});

test("Undo reads as a control: its text is the primary text color, not the muted one", async ({ page }) => {
  await openKit(page, body(40));
  await toast(page, "#act");
  await page.locator(".u-toast .u-button").waitFor();
  const [undo, muted] = await page.evaluate(() => {
    const color = (el) => getComputedStyle(el).color;
    const probe = document.createElement("span");
    probe.style.color = "var(--u-color-on-surface-muted)";
    document.body.append(probe);
    const result = [color(document.querySelector(".u-toast .u-button")), color(probe)];
    probe.remove();
    return result;
  });
  expect(undo).not.toBe(muted);
});
