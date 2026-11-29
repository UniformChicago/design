import { test, expect } from "@playwright/test";
import { example, openKit, axe } from "../support/nav-feedback.mjs";
import { eachBundle } from "../support/bundles.mjs";

// Popover and tooltip: native popover behavior, placement next to the opener (CSS anchor positioning where
// supported, the script's measured placement elsewhere), the light-dismiss shim tested with light dismiss
// out of the way, and tooltips on hover and keyboard focus that Escape dismisses and touch never shows.
const popover = example("popover");
const tooltip = example("tooltip");
const isOpen = (locator) => locator.evaluate((el) => el.matches(":popover-open"));

// Each test runs on interactions.js and again on behaviors/core.js with only the popover part.
eachBundle(["popover"], () => {
  test.describe("axe", () => {
    for (const theme of ["dark", "light"])
      test(`popover and tooltip are clean open in the ${theme} theme`, async ({ page }) => {
        await openKit(page, popover + tooltip, { theme });
        await page.getByRole("button", { name: "About this price" }).click();
        expect(await axe(page)).toEqual([]);
      });
  });

  test.describe("popover", () => {
    test("opens below its button, inside the viewport, and closes on Escape with focus back", async ({
      page,
    }) => {
      await page.setViewportSize({ width: 390, height: 800 });
      await openKit(page, popover);
      const button = page.getByRole("button", { name: "About this price" });
      const panel = page.locator("#popover-price");
      // Opened from the keyboard (a click does not focus a button in Safari).
      await button.focus();
      await page.keyboard.press("Enter");
      await expect(panel).toBeVisible();
      const [b, p] = await Promise.all([button.boundingBox(), panel.boundingBox()]);
      expect(p.y).toBeGreaterThanOrEqual(b.y + b.height - 1);
      expect(p.y - (b.y + b.height)).toBeLessThan(16);
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.x + p.width).toBeLessThanOrEqual(390);
      await page.keyboard.press("Escape");
      await expect(panel).toBeHidden();
      await expect(button).toBeFocused();
    });

    test("without anchor positioning the script measures and places it below the button", async ({
      page,
    }) => {
      // Pretend the engine lacks anchor positioning: CSS.supports says no before the script loads, and the
      // stylesheet's anchored placement is switched off.
      await page.addInitScript(() => {
        const supports = CSS.supports.bind(CSS);
        CSS.supports = (...args) => (/position-area/.test(args.join(" ")) ? false : supports(...args));
      });
      await page.setViewportSize({ width: 390, height: 800 });
      await openKit(page, `<p class="pre"></p>${popover}<p class="tall"></p>`, {
        head: "<style>.u-popover{position-area:none!important;position-anchor:none!important}.pre{height:200px}.tall{height:2000px}</style>",
      });
      const button = page.getByRole("button", { name: "About this price" });
      await button.focus();
      await page.keyboard.press("Enter");
      const panel = page.locator("#popover-price");
      await expect(panel).toHaveAttribute("data-u-state", "placed");
      const below = async () => {
        const [b, p] = await Promise.all([button.boundingBox(), panel.boundingBox()]);
        return [Math.round(p.y - (b.y + b.height + 8)), Math.round(p.x - Math.max(8, b.x))];
      };
      expect(await below()).toEqual([0, 0]); // below the button, kept 8px inside the viewport
      // It follows the page when it scrolls.
      await page.evaluate(() => scrollBy(0, 60));
      await expect.poll(below).toEqual([0, 0]);
      await page.keyboard.press("Escape");
      await expect(panel).not.toHaveAttribute("data-u-state", "placed");
    });

    // At the right and bottom edges of a phone, on both placement paths: inside the viewport with 8px to
    // spare, at full width, lined up with its button's end and above it.
    for (const path of ["anchored", "measured"])
      test(`${path}: at a phone's bottom right corner the popover and tooltip stay inside, 8px from the edge`, async ({
        page,
      }) => {
        if (path === "measured")
          await page.addInitScript(() => {
            const supports = CSS.supports.bind(CSS);
            CSS.supports = (...args) => (/position-area/.test(args.join(" ")) ? false : supports(...args));
          });
        await page.setViewportSize({ width: 390, height: 800 });
        const off =
          path === "measured"
            ? ".u-popover,.u-tooltip{position-area:none!important;position-anchor:none!important}"
            : "";
        await openKit(page, `<div class="spot">${popover}${tooltip.replace(">Save search<", ">i<")}</div>`, {
          head: `<style>.spot{position:fixed;inset-block-end:8px;inset-inline-end:8px}${off}</style>`,
        });
        if (path === "anchored")
          test.skip(
            !(await page.evaluate(() => CSS.supports("position-area: block-end"))),
            "no anchor positioning",
          );
        const button = page.getByRole("button", { name: "About this price" });
        await button.focus();
        await page.keyboard.press("Enter");
        const panel = page.locator("#popover-price");
        await expect(panel).toBeVisible();
        if (path === "measured") await expect(panel).toHaveAttribute("data-u-state", "placed");
        // Inside with 8px to spare, at least 200px wide, above its button.
        const fits = async () => {
          const [b, p] = await Promise.all([button.boundingBox(), panel.boundingBox()]);
          return [p.x >= 7, p.x + p.width <= 390 - 7, p.width >= 200, p.y + p.height <= b.y + 1];
        };
        await expect.poll(fits).toEqual([true, true, true, true]);
        await page.keyboard.press("Escape");
        await page.keyboard.press("ArrowRight");
        await page.locator('[aria-describedby="tooltip-save"]').focus();
        const tip = page.locator("#tooltip-save");
        await expect(tip).toBeVisible();
        if (path === "measured") await expect(tip).toHaveAttribute("data-u-state", "placed");
        const t = await tip.boundingBox();
        expect(t.x).toBeGreaterThanOrEqual(8 - 1);
        expect(t.x + t.width).toBeLessThanOrEqual(390 - 8 + 1);
        expect(t.y + t.height).toBeLessThanOrEqual(800);
        expect(t.width).toBeGreaterThan(100);
      });

    test("near the bottom of the screen it flips above its button", async ({ page }) => {
      await page.setViewportSize({ width: 1024, height: 600 });
      await openKit(
        page,
        `<div style="height:520px"></div>${popover}`.replace(' style="height:520px"', ' class="spacer"'),
        {
          head: "<style>.spacer{height:520px}</style>",
        },
      );
      const button = page.getByRole("button", { name: "About this price" });
      await button.click();
      // Measured on a rendered frame: placement runs once the open panel has a size, before it paints.
      await expect
        .poll(async () => {
          const [b, p] = await Promise.all([
            button.boundingBox(),
            page.locator("#popover-price").boundingBox(),
          ]);
          return p.y + p.height - b.y;
        })
        .toBeLessThanOrEqual(1);
    });

    test("the light-dismiss shim closes it after a press outside that the browser did not act on", async ({
      page,
    }) => {
      // Synthetic pointer events are not trusted, so the browser's own light dismiss ignores them: this is a
      // browser whose light dismiss does not fire (iOS before 18.3), detected by behavior.
      const pressOutside = () =>
        page.evaluate(() => {
          for (const type of ["pointerdown", "pointerup"])
            document.body.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerType: "touch" }));
        });
      await openKit(page, popover, { mount: false });
      const panel = page.locator("#popover-price");
      await page.evaluate(() => document.getElementById("popover-price").showPopover());
      await pressOutside();
      await page.waitForTimeout(50);
      expect(await isOpen(panel), "light dismiss does not act on the synthetic press").toBe(true);
      await page.evaluate(() => UniformInteractions.mount(document));
      await pressOutside();
      await expect.poll(() => isOpen(panel)).toBe(false);
      // A press inside does not close it.
      await page.evaluate(() => document.getElementById("popover-price").showPopover());
      await panel.evaluate((el) => {
        for (const type of ["pointerdown", "pointerup"])
          el.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerType: "touch" }));
      });
      await page.waitForTimeout(50);
      expect(await isOpen(panel)).toBe(true);
    });

    test("a real press outside closes it (native light dismiss), and it never locks page scroll", async ({
      page,
    }) => {
      await openKit(page, popover + '<p class="spacer">Outside</p>', {
        head: "<style>.spacer{height:1600px}</style>",
      });
      await page.getByRole("button", { name: "About this price" }).click();
      expect(await page.evaluate(() => getComputedStyle(document.documentElement).overflow)).not.toBe(
        "hidden",
      );
      await page.mouse.click(5, 700);
      await expect(page.locator("#popover-price")).toBeHidden();
    });

    test("right to left: it lines up with the button's inline start", async ({ page }) => {
      await page.setViewportSize({ width: 1024, height: 700 });
      await openKit(page, `<div class="row">${popover}</div>`, {
        dir: "rtl",
        lang: "ar",
        head: "<style>.row{display:flex;justify-content:center}</style>",
      });
      const button = page.getByRole("button", { name: "About this price" });
      await button.click();
      await expect
        .poll(async () => {
          const [b, p] = await Promise.all([
            button.boundingBox(),
            page.locator("#popover-price").boundingBox(),
          ]);
          return Math.abs(p.x + p.width - (b.x + b.width));
        })
        .toBeLessThan(2);
    });
  });

  test.describe("tooltip", () => {
    test("it describes its control whether or not it shows", async ({ page }) => {
      await openKit(page, tooltip);
      await expect(page.getByRole("button", { name: "Save search" })).toHaveAccessibleDescription(
        "Saved searches are kept on this device.",
      );
      await expect(page.getByRole("tooltip", { includeHidden: true })).toBeHidden();
    });

    test("keyboard focus shows it above the control; Escape hides it and focus stays", async ({ page }) => {
      await openKit(page, `<p><a href="#a">Before</a></p><p class="room"></p>${tooltip}`, {
        head: "<style>.room{height:120px}</style>",
      });
      // A key press makes the next focus a keyboard focus (Safari's Tab skips buttons by default).
      await page.keyboard.press("ArrowRight");
      const control = page.getByRole("button", { name: "Save search" });
      await control.focus();
      await expect(control).toBeFocused();
      const tip = page.locator("#tooltip-save");
      await expect(tip).toBeVisible();
      const [c, t] = await Promise.all([control.boundingBox(), tip.boundingBox()]);
      expect(t.y + t.height).toBeLessThanOrEqual(c.y + 1);
      await page.keyboard.press("Escape");
      await expect(tip).toBeHidden();
      await expect(control).toBeFocused();
    });

    test("hover shows it after a pause, it stays while the pointer is on it, and leaving hides it", async ({
      page,
      browserName,
    }, info) => {
      test.skip(info.project.use.hasTouch, "a touch screen never shows a tooltip; covered below");
      await openKit(page, `<p class="room"></p>${tooltip}`, { head: "<style>.room{height:120px}</style>" });
      const control = page.getByRole("button", { name: "Save search" });
      const tip = page.locator("#tooltip-save");
      await control.hover();
      await page.waitForTimeout(100);
      await expect(tip).toBeHidden();
      await expect(tip).toBeVisible();
      const box = await tip.boundingBox();
      await page.mouse.move(box.x + 4, box.y + box.height / 2, { steps: 4 });
      await page.waitForTimeout(250);
      await expect(tip).toBeVisible();
      await page.mouse.move(2, 2);
      await expect(tip).toBeHidden();
      void browserName;
    });

    test("Escape inside a modal dialog hides the tooltip first and leaves the dialog open", async ({
      page,
    }) => {
      await openKit(
        page,
        `<dialog id="d" class="u-dialog" aria-label="Example"><p class="room"></p>${tooltip}</dialog>`,
        { head: "<style>.room{height:80px}</style>", mount: false },
      );
      await page.evaluate(() => UniformInteractions.mount(document.getElementById("d")));
      // A key press makes the next focus a keyboard focus (focus-visible); showModal focuses the button.
      await page.keyboard.press("ArrowRight");
      await page.evaluate(() => document.getElementById("d").showModal());
      await expect(page.getByRole("button", { name: "Save search" })).toBeFocused();
      await expect(page.locator("#tooltip-save")).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(page.locator("#tooltip-save")).toBeHidden();
      expect(await page.evaluate(() => document.getElementById("d").open)).toBe(true);
    });

    test("a tap never shows it", async ({ browser }) => {
      const context = await browser.newContext({
        hasTouch: true,
        isMobile: true,
        viewport: { width: 390, height: 800 },
      });
      const page = await context.newPage();
      await openKit(page, tooltip);
      await page.getByRole("button", { name: "Save search" }).tap();
      await page.waitForTimeout(500);
      await expect(page.locator("#tooltip-save")).toBeHidden();
      await context.close();
    });

    test("dispose leaves the description in place and hides the tooltip", async ({ page }) => {
      await openKit(page, tooltip);
      await page.evaluate(() => dispose());
      await expect(page.getByRole("button", { name: "Save search" })).toHaveAccessibleDescription(
        /kept on this device/,
      );
      await expect(page.locator("#tooltip-save")).toBeHidden();
    });
  });
});

test("popover stays with its opener and dismisses when scrolling beneath a sticky header", async ({
  page,
}) => {
  await openKit(
    page,
    `<header class="u-shell-header">Header</header><p class="spacer"></p>${popover}<p class="spacer tall"></p>`,
    {
      head: "<style>.u-shell-header{position:sticky;top:0;height:64px}.spacer{height:300px}.tall{height:1500px}</style>",
    },
  );
  const trigger = page.getByRole("button", { name: "About this price", exact: true });
  const panel = page.locator("#popover-price");
  await expect(panel).not.toBeVisible();
  await trigger.click();
  await expect(panel).toBeVisible();
  await expect(panel).toHaveAttribute("data-u-state", "placed");
  const initial = await trigger.boundingBox();
  const floating = await panel.boundingBox();
  expect(Math.abs(floating.x - initial.x)).toBeLessThan(10);
  await page.evaluate(() => window.scrollBy(0, 600));
  await expect.poll(() => isOpen(panel)).toBe(false);
});
