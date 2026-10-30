import { test, expect } from "@playwright/test";
import { example, openKit, axe, smallestTarget } from "../support/nav-feedback.mjs";
import { eachBundle } from "../support/bundles.mjs";

// Toast: one polite live region, text set as text, focus never taken, a real Undo button, the time paused
// on hover and focus, at most three, shown where the person acted, and strings from the catalog.
const markup = `<p class="room"></p>${example("toast")}`;
const head = "<style>.room{height:200px}</style>";
const toast = (page, message, options = {}) =>
  page.evaluate(
    ([message, options]) => {
      const near = options.near && document.querySelector(options.near);
      const undo = options.undo ? () => (globalThis.undone = (globalThis.undone || 0) + 1) : undefined;
      UniformInteractions.toast(message, { ...options, near, undo });
    },
    [message, options],
  );
const toasts = (page) => page.locator(".u-toast");

// Each test runs on interactions.js and again on behaviors/core.js with only the toast part.
eachBundle(["toast"], () => {
  test("one polite region, the message as text, and focus stays where it was", async ({ page }) => {
    await openKit(page, markup, { head });
    const button = page.getByRole("button", { name: "Archive example" });
    await button.focus();
    await toast(page, "Example <b>archived</b>.");
    await toast(page, "Second.");
    await expect(page.locator(".u-toaster")).toHaveCount(1);
    await expect(page.locator(".u-toaster")).toHaveAttribute("role", "status");
    await expect(page.locator(".u-toaster")).toHaveAttribute("aria-live", "polite");
    await expect(toasts(page).first().locator(".u-toast__message")).toHaveText("Example <b>archived</b>.");
    await expect(button).toBeFocused();
    expect(await axe(page)).toEqual([]);
  });

  test("a page without a region gets one, and its first toast still arrives", async ({ page }) => {
    await openKit(page, `<p>Nothing else</p>`);
    await toast(page, "Saved.");
    await expect(page.locator(".u-toaster")).toHaveCount(1);
    await expect(toasts(page)).toHaveText(["Saved.Dismiss"].map(() => /Saved\./));
  });

  test("Undo is a real button: it calls undo once and the toast leaves", async ({ page }) => {
    await openKit(page, markup, { head });
    await toast(page, "Example archived.", { undo: true });
    const undo = page.getByRole("button", { name: "Undo" });
    await expect(undo).toHaveJSProperty("type", "button");
    await undo.click();
    expect(await page.evaluate(() => globalThis.undone)).toBe(1);
    await expect(toasts(page)).toHaveCount(0);
  });

  test("it leaves after its time, waits while hovered or focused, and Dismiss closes it", async ({
    page,
  }, info) => {
    await openKit(page, markup, { head });
    await toast(page, "Short.", { timeout: 400 });
    await expect(toasts(page)).toHaveCount(1);
    await expect(toasts(page)).toHaveCount(0, { timeout: 2000 });
    await toast(page, "Held.", { timeout: 400 });
    if (!info.project.use.hasTouch) {
      await toasts(page).hover();
      await page.waitForTimeout(700);
      await expect(toasts(page)).toHaveCount(1);
      await page.mouse.move(1, 1);
      await expect(toasts(page)).toHaveCount(0, { timeout: 2000 });
      await toast(page, "Focused.", { timeout: 400 });
    }
    await page.getByRole("button", { name: "Dismiss" }).focus();
    await page.waitForTimeout(700);
    await expect(toasts(page)).toHaveCount(1);
    await page.getByRole("button", { name: "Dismiss" }).click();
    await expect(toasts(page)).toHaveCount(0);
  });

  test("at most three show; a fourth sends the oldest away", async ({ page }) => {
    await openKit(page, markup, { head });
    for (const n of [1, 2, 3, 4]) await toast(page, `Toast ${n}`, { timeout: 0 });
    await expect(toasts(page).locator(".u-toast__message")).toHaveText(["Toast 2", "Toast 3", "Toast 4"]);
  });

  test("on a wider screen it appears next to where the person acted; on a phone at the bottom", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await openKit(page, markup, { head });
    await toast(page, "Near.", { placement: "near", near: "#toast-archive", timeout: 0 });
    // Measured once its entrance has finished.
    await page.waitForFunction(() => !document.getAnimations().some((a) => a.playState === "running"));
    const [button, item] = await Promise.all([
      page.locator("#toast-archive").boundingBox(),
      toasts(page).boundingBox(),
    ]);
    expect(Math.abs(item.y - (button.y + button.height + 8))).toBeLessThan(2);
    expect(Math.abs(item.x - Math.max(16, button.x))).toBeLessThan(2); // kept 16px inside the viewport
    await page.setViewportSize({ width: 390, height: 800 });
    await toast(page, "Phone.", { placement: "near", near: "#toast-archive", timeout: 0 });
    await page.waitForFunction(() => !document.getAnimations().some((a) => a.playState === "running"));
    const phone = await toasts(page).last().boundingBox();
    expect(phone.y + phone.height).toBeGreaterThan(800 - 40);
  });

  test("focus inside a toast that leaves goes back to where the person acted", async ({ page }) => {
    await openKit(page, markup, { head });
    await toast(page, "Archived.", { placement: "near", near: "#toast-archive", undo: true, timeout: 0 });
    await page.getByRole("button", { name: "Undo" }).focus();
    await page.keyboard.press("Enter");
    await expect(page.locator("#toast-archive")).toBeFocused();
  });

  test("the button words come from the string catalog", async ({ page }) => {
    await openKit(page, markup, { head });
    await toast(page, "Archivé.", {
      undo: true,
      strings: { "toast.undo": "Annuler", "toast.close": "Fermer" },
    });
    await expect(page.getByRole("button", { name: "Annuler" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Fermer" })).toBeVisible();
  });

  test("its buttons are at least 44px, a long message wraps, and the page never scrolls sideways", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await openKit(page, markup, { head });
    await toast(page, "A".repeat(200), { undo: true, timeout: 0 });
    const target = await smallestTarget(page.locator(".u-toast button"));
    expect(target.height).toBeGreaterThanOrEqual(44);
    expect(target.width).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const box = await toasts(page).boundingBox();
    expect(box.x + box.width).toBeLessThanOrEqual(320);
  });

  test("three toasts near an element low on the screen all fit, above it", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await openKit(page, '<p class="low"></p><button type="button" id="act">Archive</button>', {
      head: "<style>.low{height:700px;margin:0}</style>",
    });
    for (const n of [1, 2, 3])
      await toast(page, `Example notice ${n}.`, { placement: "near", near: "#act", undo: true });
    await page.waitForFunction(() => !document.getAnimations().some((a) => a.playState === "running"));
    const button = await page.locator("#act").boundingBox();
    const boxes = await toasts(page).evaluateAll((all) => all.map((t) => t.getBoundingClientRect().toJSON()));
    expect(boxes).toHaveLength(3);
    for (const box of boxes) {
      expect(box.top).toBeGreaterThanOrEqual(0);
      expect(box.bottom).toBeLessThanOrEqual(800);
      expect(box.bottom).toBeLessThanOrEqual(button.y);
    }
  });

  test("while a modal dialog is open the toast is inside it and Undo works; after, it is back in the page", async ({
    page,
  }) => {
    await openKit(
      page,
      '<dialog id="d" aria-label="Example"><p>Example dialog</p><button type="button" id="b">Archive</button></dialog>',
    );
    await page.evaluate(() => document.getElementById("d").showModal());
    await toast(page, "Example archived.", { placement: "near", near: "#b", undo: true });
    // A page without a region gets one; its first toast arrives a beat later.
    await expect.poll(() => page.locator(".u-toaster").evaluate((el) => el.parentElement.id)).toBe("d");
    await page.getByRole("button", { name: "Undo" }).click();
    expect(await page.evaluate(() => globalThis.undone)).toBe(1);
    await page.evaluate(() => document.getElementById("d").close());
    await expect
      .poll(() => page.locator(".u-toaster").evaluate((el) => el.parentElement === document.body))
      .toBe(true);
  });

  test("a toast with a button stays until it is dismissed; one without leaves after 6 seconds", async ({
    page,
  }) => {
    await page.clock.install({ time: 0 });
    await openKit(page, markup, { head });
    await page.clock.pauseAt(10000);
    await toast(page, "With undo.", { undo: true });
    await toast(page, "Plain.");
    await page.clock.runFor(5000);
    await expect(toasts(page)).toHaveCount(2);
    await page.clock.runFor(1500);
    await expect(toasts(page).locator(".u-toast__message")).toHaveText(["With undo."]);
    await page.clock.runFor(60000);
    await expect(toasts(page)).toHaveCount(1);
  });

  test("a stack placed next to an element follows it when the page scrolls", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await openKit(page, `${markup}<p class="tall"></p>`, {
      head: `${head}<style>.tall{height:2000px}</style>`,
    });
    await toast(page, "Follows.", { placement: "near", near: "#toast-archive", undo: true });
    await page.waitForFunction(() => !document.getAnimations().some((a) => a.playState === "running"));
    const gap = async () => {
      const [button, item] = await Promise.all([
        page.locator("#toast-archive").boundingBox(),
        toasts(page).boundingBox(),
      ]);
      return Math.round(item.y - (button.y + button.height));
    };
    expect(await gap()).toBe(8);
    await page.evaluate(() => scrollBy(0, 100));
    await expect.poll(gap).toBe(8);
  });

  test("reduced motion: it appears without moving", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openKit(page, markup, { head });
    await toast(page, "Still.", { timeout: 0 });
    expect(await toasts(page).evaluate((el) => getComputedStyle(el).animationName)).toBe("none");
  });
});

test("viewport placement defaults to bottom-center even when an action provides near", async ({ page }) => {
  await openKit(page, markup, { head });
  await toast(page, "Saved", { near: "#toast-archive", timeout: 0 });
  await expect(page.locator(".u-toaster")).toHaveAttribute("data-u-toast-placement", "bottom-center");
  await expect(page.locator(".u-toaster")).not.toHaveAttribute("data-u-state", "placed");
});
for (const placement of [
  "bottom-start",
  "bottom-center",
  "bottom-end",
  "top-start",
  "top-center",
  "top-end",
]) {
  test(`viewport toast supports ${placement}`, async ({ page }) => {
    await openKit(page, markup, { head });
    await toast(page, "Saved", { placement, timeout: 0 });
    const region = page.locator(".u-toaster");
    await expect(region).toHaveAttribute("data-u-toast-placement", placement);
    const style = await region.evaluate((el) => ({
      position: getComputedStyle(el).position,
      align: getComputedStyle(el).alignItems,
    }));
    expect(style.position).toBe("fixed");
    expect(style.align).toBe(
      placement.endsWith("start") ? "flex-start" : placement.endsWith("end") ? "flex-end" : "center",
    );
  });
}

test("an Undo toast stays by default so a keyboard user can reach it; a timeout makes it leave", async ({
  page,
}) => {
  await openKit(page, markup, { head });
  await page.mouse.move(0, 0);
  await page.clock.install();
  await toast(page, "Persistent Undo", { undo: true });
  await page.clock.fastForward(60000);
  await expect(toasts(page)).toHaveCount(1);
  await toasts(page).getByRole("button", { name: "Dismiss" }).click();
  await expect(toasts(page)).toHaveCount(0);
  // Off the region, so hover does not hold the timer.
  await page.mouse.move(0, 0);
  await toast(page, "Timed Undo", { undo: true, timeout: 6000 });
  await page.clock.runFor(200);
  await expect(toasts(page)).toHaveCount(1);
  await page.clock.fastForward(6200);
  await expect(toasts(page)).toHaveCount(0);
});
