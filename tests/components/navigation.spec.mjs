import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { example, openKit, axe, fitsWidth, smallestTarget } from "../support/nav-feedback.mjs";
import { eachBundle } from "../support/bundles.mjs";

// Navigation: the header menu (disclosure on a narrow header, always-visible list without a script),
// breadcrumbs (chevrons that turn with the direction, a compact back link), pagination (current page,
// disabled ends, compact status on a phone), the side rail and the skip link.
const navbar = example("navbar");
const breadcrumbs = example("breadcrumbs");
const pagination = example("pagination");
const rail = readFileSync(new URL("../../site/examples/navigation.html", import.meta.url), "utf8");
const toggle = (page) => page.locator(".u-navbar__toggle");
const list = (page) => page.locator(".u-navbar__list");

// Each test runs on interactions.js and again on behaviors/core.js with only the navbar part.
eachBundle(["navbar"], () => {
  test.describe("axe", () => {
    for (const theme of ["dark", "light"])
      for (const width of [390, 1280])
        test(`the family is clean in the ${theme} theme at ${width}px`, async ({ page }) => {
          await page.setViewportSize({ width, height: 900 });
          await openKit(page, navbar + breadcrumbs + pagination + rail, { theme });
          expect(await axe(page)).toEqual([]);
        });
  });

  test.describe("header navigation", () => {
    test("wide: the list shows, the toggle does not", async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 800 });
      await openKit(page, navbar);
      await expect(toggle(page)).toBeHidden();
      await expect(list(page).getByRole("link")).toHaveCount(4);
      await expect(list(page)).toBeVisible();
    });

    test("the site name beside the navbar never wraps; the list gives way instead", async ({ page }) => {
      for (const width of [1280, 700, 390, 320]) {
        await page.setViewportSize({ width, height: 800 });
        await openKit(page, navbar);
        const name = page.locator(".u-shell-header > strong");
        const lines = await name.evaluate(
          (el) => el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight),
        );
        expect(Math.round(lines), `${width}px`).toBe(1);
      }
    });

    test("narrow: a disclosure that opens below the header and closes on Escape, a link, a press outside", async ({
      page,
    }) => {
      await page.setViewportSize({ width: 390, height: 800 });
      await openKit(page, `${navbar}<p id="outside">Content</p>`);
      await expect(toggle(page)).toBeVisible();
      await expect(toggle(page)).toHaveAttribute("aria-expanded", "false");
      await expect(list(page)).toBeHidden();
      await toggle(page).click();
      await expect(toggle(page)).toHaveAttribute("aria-expanded", "true");
      await expect(list(page)).toBeVisible();
      const [header, panel] = await Promise.all([
        page.locator(".u-shell-header").boundingBox(),
        list(page).boundingBox(),
      ]);
      expect(Math.abs(panel.y - (header.y + header.height))).toBeLessThan(2);
      expect(Math.round(panel.width)).toBe(Math.round(header.width));
      expect((await smallestTarget(list(page).getByRole("link"))).height).toBeGreaterThanOrEqual(44);
      expect((await smallestTarget(toggle(page))).height).toBeGreaterThanOrEqual(44);
      await list(page).getByRole("link").first().focus();
      await page.keyboard.press("Escape");
      await expect(list(page)).toBeHidden();
      await expect(toggle(page)).toBeFocused();
      await toggle(page).click();
      await page.mouse.click(200, 700);
      await expect(list(page)).toBeHidden();
      await toggle(page).click();
      await list(page).getByRole("link", { name: "Rent" }).click();
      await expect(toggle(page)).toHaveAttribute("aria-expanded", "false");
      expect(await fitsWidth(page)).toBe(true);
    });

    test("dispose hides the toggle again and the list is always visible", async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 800 });
      await openKit(page, navbar);
      await page.evaluate(() => dispose());
      await expect(toggle(page)).toBeHidden();
      await expect(list(page)).toBeVisible();
    });
  });

  test.describe("breadcrumbs", () => {
    test("a list of links, the current page marked, and separators that are not text", async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 800 });
      await openKit(page, breadcrumbs);
      const nav = page.getByRole("navigation", { name: "Breadcrumb" });
      await expect(nav.getByRole("listitem")).toHaveCount(4);
      await expect(nav.locator('[aria-current="page"]')).toHaveText("Example listing");
      const inner = await nav.evaluate((el) => el.innerText.replace(/\s+/g, " ").trim());
      expect(inner).toBe("Home Listings Example area Example listing");
    });

    test("the separator chevron turns with the writing direction", async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 800 });
      const turn = async (dir) => {
        await openKit(page, breadcrumbs, dir ? { dir, lang: "ar" } : {});
        return page
          .locator(".u-breadcrumbs li + li")
          .first()
          .evaluate((el) => getComputedStyle(el, "::before").transform);
      };
      expect(await turn("")).not.toBe(await turn("rtl"));
    });

    test("in a narrow container only the parent shows, as a back link", async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 800 });
      await openKit(page, `<div class="box">${breadcrumbs}</div>`, {
        head: "<style>.box{max-inline-size:20rem}</style>",
      });
      const items = page.locator(".u-breadcrumbs li");
      expect(
        await items.evaluateAll((all) => all.map((li) => getComputedStyle(li).display !== "none")),
      ).toEqual([false, false, true, false]);
      await expect(page.getByRole("link", { name: "Example area" })).toBeVisible();
    });

    test("on a coarse pointer every link is at least 44px tall", async ({ page }, info) => {
      test.skip(!info.project.use.hasTouch, "coarse pointer projects");
      await openKit(page, breadcrumbs);
      expect((await smallestTarget(page.locator(".u-breadcrumbs a:visible"))).height).toBeGreaterThanOrEqual(
        44,
      );
    });
  });

  test.describe("pagination", () => {
    test("wide: the page links show with the current page marked; every link is a 44px target", async ({
      page,
    }) => {
      await page.setViewportSize({ width: 1280, height: 800 });
      await openKit(page, pagination);
      const nav = page.getByRole("navigation", { name: "Pagination" });
      await expect(nav.locator('[aria-current="page"]')).toHaveText("3");
      await expect(nav.locator(".u-pagination__status")).toBeHidden();
      await expect(nav.getByRole("link", { name: "12" })).toBeVisible();
      const target = await smallestTarget(nav.getByRole("link"));
      expect(Math.min(target.width, target.height)).toBeGreaterThanOrEqual(44);
    });

    test("phone: previous, the status and next only, and the page never scrolls sideways", async ({
      page,
    }) => {
      await page.setViewportSize({ width: 320, height: 700 });
      await openKit(page, pagination);
      const nav = page.getByRole("navigation", { name: "Pagination" });
      await expect(nav.locator(".u-pagination__status")).toBeVisible();
      await expect(nav.getByRole("link", { name: "12" })).toBeHidden();
      await expect(nav.getByRole("link", { name: "Previous" })).toBeVisible();
      await expect(nav.getByRole("link", { name: "Next" })).toBeVisible();
      expect(await fitsWidth(page)).toBe(true);
    });

    test("a missing previous page is not focusable and reads as unavailable", async ({ page }) => {
      await openKit(
        page,
        pagination.replace(
          '<a class="u-pagination__prev" href="#page-2" rel="prev">',
          '<a class="u-pagination__prev" aria-disabled="true">',
        ),
      );
      const prev = page.locator(".u-pagination__prev");
      // An <a> without href is not in the tab order and cannot take focus.
      expect(await prev.evaluate((el) => (el.focus(), document.activeElement === el))).toBe(false);
      expect(await axe(page)).toEqual([]);
    });

    test("right to left: next sits at the left end", async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 800 });
      await openKit(page, pagination, { dir: "rtl", lang: "ar" });
      const [prev, next] = await Promise.all([
        page.locator(".u-pagination__prev").boundingBox(),
        page.locator(".u-pagination__next").boundingBox(),
      ]);
      expect(next.x).toBeLessThan(prev.x);
    });
  });

  test.describe("rail and skip link", () => {
    test("the selected rail item is marked by a Highlight edge in forced colors", async ({
      page,
      browserName,
    }) => {
      test.skip(browserName !== "chromium", "forced colors is emulated in Chromium");
      await page.emulateMedia({ forcedColors: "active" });
      await openKit(page, rail);
      const edge = (i) =>
        page
          .locator(".u-nav a")
          .nth(i)
          .evaluate((el) => getComputedStyle(el).borderInlineStartColor);
      // The edge is the same width on every item (nothing shifts); only the current one is drawn.
      const [current, other] = [await edge(0), await edge(1)];
      expect(current).not.toBe(other);
      expect(other).toBe(await page.evaluate(() => getComputedStyle(document.body).backgroundColor));
    });

    test("the skip link is hidden until focused, then shows inside the viewport, also right to left", async ({
      page,
    }) => {
      for (const dir of ["", "rtl"]) {
        await openKit(
          page,
          `<a class="u-skip" href="#content">Skip to content</a>${rail}<div id="content" tabindex="-1">Content</div>`,
          dir ? { dir, lang: "ar" } : {},
        );
        const skip = page.getByRole("link", { name: "Skip to content" });
        expect((await skip.boundingBox()).width).toBeLessThanOrEqual(1);
        expect(await fitsWidth(page)).toBe(true);
        await skip.focus();
        const box = await skip.boundingBox();
        expect(box.width).toBeGreaterThan(20);
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize().width);
      }
    });
  });
});
