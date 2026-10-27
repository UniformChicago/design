import { test, expect } from "@playwright/test";
import { example, openKit, axe } from "../support/nav-feedback.mjs";
import { eachBundle } from "../support/bundles.mjs";

// Sheet and drawer: inline without a script; on a phone a bottom sheet on CSS scroll snap that opens at
// peek (page usable), expands (page inert, focus kept in the sheet) and dismisses by drag; a drawer at the
// inline end on a wider screen; Escape, Back, a close button and the scrim close it; glass at peek only;
// opt-in scroll lock.
const markup = `<button type="button" id="behind">Behind</button>${example("sheet")}<p id="after">After</p>`;
const opener = (page) => page.getByRole("link", { name: "Filters" });
const sheet = (page) => page.locator("#sheet-filters");
const shell = (page) => page.locator(".u-sheet__dialog");
// The sheet rises (or slides) in; snap points move with it, so a drag waits until it has arrived.
const settled = (page) =>
  page.waitForFunction(() => !document.getAnimations().some((a) => a.playState === "running"));
const open = async (page) => {
  await opener(page).click();
  await settled(page);
};
const scrollTo = (page, where) =>
  page.evaluate((where) => {
    const panel = document.getElementById("sheet-filters");
    panel.parentElement.scrollTop = where === "expanded" ? panel.offsetTop : 0;
  }, where);

// Each test runs on interactions.js and again on behaviors/core.js with only the sheet part.
eachBundle(["sheet"], () => {
  test.describe("phone", () => {
    test.beforeEach(async ({ page }) => page.setViewportSize({ width: 390, height: 800 }));

    test("mounting moves the sheet into a closed dialog and shows the opener's close button", async ({
      page,
    }) => {
      await openKit(page, markup);
      await expect(sheet(page)).toBeHidden();
      await expect(sheet(page)).toHaveAttribute("data-u-ready", "");
      await expect(shell(page)).toHaveAttribute("aria-labelledby", "sheet-filters-title");
      expect(await sheet(page).evaluate((el) => el.closest("main"))).toBe(null);
    });

    test("opens at peek with focus in it, the page above still usable, and axe clean", async ({ page }) => {
      await openKit(page, markup);
      await page.evaluate(() =>
        document.getElementById("behind").addEventListener("click", () => (globalThis.pressed = true)),
      );
      await open(page);
      await expect(sheet(page)).toHaveAttribute("data-u-state", "peek");
      // Focus starts on the sheet's heading, not on a control.
      await expect(page.getByRole("heading", { name: "Filters" })).toBeFocused();
      const box = await sheet(page).boundingBox();
      expect(box.y).toBeGreaterThan(800 * 0.45);
      expect(box.y).toBeLessThan(800 * 0.65);
      expect(await page.locator("main").evaluate((el) => el.inert)).toBe(false);
      await page.locator("#behind").click();
      expect(await page.evaluate(() => globalThis.pressed)).toBe(true);
      expect(await axe(page)).toEqual([]);
    });

    test("dragged up it expands: the page is inert and Tab stays in the sheet", async ({ page }) => {
      await openKit(page, markup);
      await open(page);
      await scrollTo(page, "expanded");
      await expect(sheet(page)).toHaveAttribute("data-u-state", "expanded");
      expect(await page.locator("main").evaluate((el) => el.inert)).toBe(true);
      const done = page.getByRole("button", { name: "Show results" });
      await done.focus();
      for (let i = 0; i < 4; i++) {
        await page.keyboard.press("Tab");
        const inside = await page.evaluate(
          () =>
            !document.activeElement ||
            document.activeElement === document.body ||
            !!document.activeElement.closest(".u-sheet__dialog"),
        );
        expect(inside).toBe(true);
      }
      const sheetBox = await sheet(page).boundingBox();
      expect(sheetBox.y).toBeLessThan(2);
    });

    test("dragged down to the end it closes, focus returns to the opener and the event fires", async ({
      page,
    }) => {
      await openKit(page, markup);
      await page.evaluate(() =>
        document.addEventListener(
          "uniform:sheet-close",
          () => (globalThis.sheetClosed = (globalThis.sheetClosed || 0) + 1),
        ),
      );
      await opener(page).focus();
      await page.keyboard.press("Enter");
      await settled(page);
      await expect(sheet(page)).toHaveAttribute("data-u-state", "peek");
      await scrollTo(page, "dismissed");
      await expect(shell(page)).not.toHaveAttribute("open", "");
      await expect(opener(page)).toBeFocused();
      expect(await page.evaluate(() => globalThis.sheetClosed)).toBe(1);
      expect(await page.locator("main").evaluate((el) => el.inert)).toBe(false);
    });

    test("Escape, the close button and Back each close it, and its history entry is gone after", async ({
      page,
    }) => {
      await openKit(page, markup);
      // An entry of the page's own, so Back with no sheet open has somewhere to go.
      await page.evaluate(() => (location.hash = "page"));
      const ours = () => page.evaluate(() => history.state?.uSheet ?? null);
      const hash = () => page.evaluate(() => location.hash);
      await open(page);
      expect(await ours()).toBe("sheet-filters");
      await page.keyboard.press("Escape");
      await expect(shell(page)).not.toHaveAttribute("open", "");
      await expect.poll(ours).toBe(null);
      expect(await hash()).toBe("#page");
      await open(page);
      await page.getByRole("button", { name: "Show results" }).click();
      await expect(shell(page)).not.toHaveAttribute("open", "");
      await expect.poll(ours).toBe(null);
      await open(page);
      await page.goBack();
      await expect(shell(page)).not.toHaveAttribute("open", "");
      await expect(sheet(page)).toBeHidden();
      await expect.poll(hash).toBe("#page");
      // Back with no sheet open is the page's own Back.
      await page.goBack();
      await expect.poll(hash).toBe("");
      await expect(shell(page)).not.toHaveAttribute("open", "");
    });

    test("closed and reopened in one task it stays open, and quick cycles leave no entry behind", async ({
      page,
    }) => {
      await openKit(page, markup);
      const length = await page.evaluate(() => history.length);
      const ours = () => page.evaluate(() => history.state?.uSheet ?? null);
      await page.evaluate(async () => {
        const p = document.getElementById("sheet-filters");
        for (let i = 0; i < 3; i++) {
          UniformInteractions.sheet(p, true);
          await new Promise((r) => setTimeout(r, 60));
          UniformInteractions.sheet(p, false);
          await new Promise((r) => setTimeout(r, 60));
        }
      });
      await expect.poll(ours).toBe(null);
      await expect.poll(() => page.evaluate(() => history.length)).toBe(length + 1);
      await page.evaluate(() => UniformInteractions.sheet(document.getElementById("sheet-filters"), true));
      await page.waitForTimeout(200);
      await page.evaluate(() => {
        const p = document.getElementById("sheet-filters");
        UniformInteractions.sheet(p, false);
        UniformInteractions.sheet(p, true);
      });
      await page.waitForTimeout(400);
      await expect(shell(page)).toHaveAttribute("open", "");
      await expect.poll(ours).toBe("sheet-filters");
      // Back still closes it.
      await page.goBack();
      await expect(shell(page)).not.toHaveAttribute("open", "");
    });

    test("a dialog opened from the expanded sheet is usable, and a second sheet opens over the first", async ({
      page,
    }) => {
      await openKit(
        page,
        markup
          .replace(
            '<footer class="u-overlay__footer">',
            '<button type="button" id="ask">Clear all</button><a href="#sheet-more" data-u-sheet-open="sheet-more">More</a><footer class="u-overlay__footer">',
          )
          .replace(
            "</section>",
            "</section>" +
              '<section class="u-sheet" id="sheet-more" aria-labelledby="more-title"><h2 id="more-title">More filters</h2><button type="button" id="more-done" data-u-sheet-close>Done</button></section>',
          ) +
          '<dialog id="confirm" aria-label="Confirm"><p>Clear?</p><button type="button" id="yes">Yes</button></dialog>',
      );
      await open(page);
      await scrollTo(page, "expanded");
      await expect(sheet(page)).toHaveAttribute("data-u-state", "expanded");
      await page.evaluate(() => {
        document.getElementById("confirm").addEventListener("close", () => (globalThis.answered = true));
        document.getElementById("confirm").showModal();
      });
      expect(await page.locator("#confirm").evaluate((el) => !!el.closest("[inert]"))).toBe(false);
      await page.locator("#yes").click();
      await page.evaluate(() => document.getElementById("confirm").close());
      // A dialog's close event arrives in a later task.
      await expect.poll(() => page.evaluate(() => globalThis.answered)).toBe(true);
      // The second sheet is not left inert by the first.
      await page.getByRole("link", { name: "More" }).click();
      await settled(page);
      const second = page.locator("#sheet-more");
      await expect(second).toBeVisible();
      expect(await second.evaluate((el) => !!el.closest("[inert]"))).toBe(false);
      await page.locator("#more-done").click();
      await expect(second).toBeHidden();
      await expect(page.getByRole("link", { name: "More" })).toBeFocused();
      // The first sheet stays open under it, and Back then closes the first.
      await expect(sheet(page)).toBeVisible();
      await page.goBack();
      await expect(sheet(page)).toBeHidden();
    });

    test("crossing 48em while open: the sheet becomes the drawer and back again", async ({ page }) => {
      await openKit(page, markup);
      await open(page);
      await expect(sheet(page)).toHaveAttribute("data-u-state", "peek");
      await page.setViewportSize({ width: 1024, height: 800 });
      await expect(sheet(page)).toHaveAttribute("data-u-state", "expanded");
      await settled(page);
      const box = await sheet(page).boundingBox();
      expect(Math.round(box.x + box.width)).toBe(1024);
      await page.setViewportSize({ width: 390, height: 800 });
      await expect(sheet(page)).toHaveAttribute("data-u-state", "peek");
      expect(await page.locator("main").evaluate((el) => el.inert)).toBe(false);
    });

    test("a glass sheet is frosted at peek and solid once expanded", async ({ page }) => {
      await openKit(page, markup.replace('class="u-sheet"', 'class="u-sheet u-glass"'));
      await open(page);
      await expect(sheet(page)).toHaveAttribute("data-u-state", "peek");
      const filter = () =>
        sheet(page).evaluate(
          (el) => getComputedStyle(el).backdropFilter || getComputedStyle(el).webkitBackdropFilter,
        );
      const supported = await page.evaluate(
        () =>
          CSS.supports("backdrop-filter: blur(1px)") || CSS.supports("-webkit-backdrop-filter: blur(1px)"),
      );
      if (supported) expect(await filter()).toMatch(/blur/);
      await scrollTo(page, "expanded");
      await expect(sheet(page)).toHaveAttribute("data-u-state", "expanded");
      expect(await filter()).toMatch(/^(none|)$/);
      const alpha = await sheet(page).evaluate((el) => {
        const c = getComputedStyle(el).backgroundColor.match(/[\d.]+/g);
        return c.length > 3 ? Number(c[3]) : 1;
      });
      expect(alpha).toBe(1);
    });

    test("data-u-scroll-lock locks the page only while expanded, with a stable gutter", async ({ page }) => {
      await openKit(page, markup.replace('class="u-sheet"', 'class="u-sheet" data-u-scroll-lock'));
      const html = (property) =>
        page.evaluate((p) => getComputedStyle(document.documentElement)[p], property);
      expect(await html("scrollbarGutter")).toMatch(/stable|^$/);
      await open(page);
      expect(await html("overflowY")).not.toBe("hidden");
      await scrollTo(page, "expanded");
      await expect(sheet(page)).toHaveAttribute("data-u-state", "expanded");
      expect(await html("overflowY")).toBe("hidden");
    });

    test("reduced motion: the sheet appears without the rise", async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await openKit(page, markup);
      await open(page);
      expect(await sheet(page).evaluate((el) => getComputedStyle(el).animationName)).toBe("none");
    });
  });

  test.describe("drawer", () => {
    test.beforeEach(async ({ page }) => page.setViewportSize({ width: 1280, height: 800 }));

    test("a wider screen shows a drawer at the inline end, expanded and modal; the scrim closes it", async ({
      page,
    }) => {
      await openKit(page, markup);
      await open(page);
      await expect(sheet(page)).toHaveAttribute("data-u-state", "expanded");
      const box = await sheet(page).boundingBox();
      expect(Math.round(box.x + box.width)).toBe(1280);
      expect(box.height).toBeGreaterThan(790);
      expect(await page.locator("main").evaluate((el) => el.inert)).toBe(true);
      expect(await axe(page)).toEqual([]);
      await page.mouse.click(100, 400);
      await expect(shell(page)).not.toHaveAttribute("open", "");
    });

    test("right to left: the drawer is at the left", async ({ page }) => {
      await openKit(page, markup, { dir: "rtl", lang: "ar" });
      await open(page);
      const box = await sheet(page).boundingBox();
      expect(Math.round(box.x)).toBe(0);
    });
  });

  test("UniformInteractions.sheet opens and closes it from code; dispose puts the section back inline", async ({
    page,
  }) => {
    await openKit(page, markup);
    await page.evaluate(() => UniformInteractions.sheet(document.getElementById("sheet-filters")));
    await expect(sheet(page)).toBeVisible();
    await page.evaluate(() => UniformInteractions.sheet(document.getElementById("sheet-filters"), false));
    await expect(sheet(page)).toBeHidden();
    await page.evaluate(() => dispose());
    await expect(sheet(page)).toBeVisible();
    expect(await sheet(page).evaluate((el) => el.closest("main") !== null)).toBe(true);
    await expect(page.getByRole("button", { name: "Show results" })).toBeHidden();
    await expect(page.locator(".u-sheet__dialog")).toHaveCount(0);
  });
});
