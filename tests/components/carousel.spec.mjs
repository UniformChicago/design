import { test, expect } from "@playwright/test";
import { example, openMedia } from "../support/media.mjs";
import { eachBundle } from "../support/bundles.mjs";
import { tabKey } from "../support/browser.mjs";

// Carousel: buttons and a count once the script runs, slides named by place, keys that follow the reading
// direction plus Home and End, a count that follows a swipe, an aria-disabled end that keeps focus, a single
// photo with no controls, and the plain listing-card form untouched.
const markup = example("carousel");
const count = (page) => page.locator(".u-carousel__count");
const track = (page) => page.locator(".u-carousel__track");
const scrollPos = (page) => track(page).evaluate((el) => Math.round(Math.abs(el.scrollLeft)));

eachBundle(["carousel", "viewer"], () => {
  test("buttons and the count show; slides are named by their place", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openMedia(page, markup);
    await expect(count(page)).toHaveText("1 of 3");
    await expect(count(page)).toHaveAttribute("aria-live", "polite");
    await expect(page.getByRole("figure", { name: "2 of 3" })).toHaveCount(1);
    const prev = page.getByRole("button", { name: "Previous photo" });
    await expect(prev).toHaveAttribute("aria-disabled", "true");
    await page.getByRole("button", { name: "Next photo" }).click();
    await expect(count(page)).toHaveText("2 of 3");
    await expect.poll(() => scrollPos(page)).toBeGreaterThan(100);
    await expect(prev).toHaveAttribute("aria-disabled", "false");
    await expect(page.locator(".u-carousel")).toHaveAttribute("data-u-ready", "");
  });

  test("keys on the track: arrows follow the reading direction, Home and End jump", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    for (const dir of ["ltr", "rtl"]) {
      await openMedia(page, markup, { dir });
      await track(page).focus();
      await page.keyboard.press(dir === "ltr" ? "ArrowRight" : "ArrowLeft");
      await expect(count(page), dir).toHaveText("2 of 3");
      await page.keyboard.press("End");
      await expect(count(page)).toHaveText("3 of 3");
      await page.keyboard.press("Home");
      await expect(count(page)).toHaveText("1 of 3");
      await expect.poll(() => scrollPos(page)).toBe(0);
    }
  });

  test("a swipe that settles on another slide updates the count", async ({ page }) => {
    await openMedia(page, markup);
    await track(page).evaluate((el) => el.scrollTo({ left: el.clientWidth * 2, behavior: "instant" }));
    await expect(count(page)).toHaveText("3 of 3");
    await expect(page.getByRole("button", { name: "Next photo" })).toHaveAttribute("aria-disabled", "true");
  });

  test("the end button keeps focus and does nothing", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openMedia(page, markup);
    const prev = page.getByRole("button", { name: "Previous photo" });
    await prev.focus();
    await page.keyboard.press("Enter");
    await expect(prev).toBeFocused();
    await expect(count(page)).toHaveText("1 of 3");
  });

  test("one photo shows no controls; dispose hides them again", async ({ page }) => {
    const slides = markup.match(/<figure class="u-carousel__slide">[\s\S]*?<\/figure>/g);
    const one = markup.replace(slides[1], "").replace(slides[2], "");
    await openMedia(page, one);
    await expect(page.locator(".u-carousel__slide")).toHaveCount(1);
    await expect(page.locator(".u-carousel__nav--next")).toBeHidden();
    await openMedia(page, markup);
    await expect(page.locator(".u-carousel__nav--next")).toBeVisible();
    await page.evaluate(() => window.__dispose());
    await expect(page.locator(".u-carousel__nav--next")).toBeHidden();
    await expect(count(page)).toBeHidden();
  });

  test("the count string can be replaced", async ({ page }) => {
    await openMedia(page, markup, { options: { strings: { "carousel.slide": "{index}/{total}" } } });
    await expect(count(page)).toHaveText("1/3");
  });

  test("a slide link opens the viewer when the dialog is on the page", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await openMedia(page, markup + example("viewer"));
    await page.locator(".u-carousel__open").first().click();
    await expect(page.locator("#photo-viewer")).toBeVisible();
    await expect(page.locator("#photo-viewer .u-viewer__count")).toHaveText("1 of 3");
  });
});

test("the buttons are 44px and their chevrons mirror in right to left", async ({ page }) => {
  await openMedia(page, markup, { dir: "rtl" });
  const next = page.locator(".u-carousel__nav--next");
  const box = await next.boundingBox();
  expect(box.width).toBeGreaterThanOrEqual(44);
  expect(await next.locator("svg").evaluate((svg) => getComputedStyle(svg).transform)).toBe(
    "matrix(-1, 0, 0, 1, 0, 0)",
  );
  const frame = await page.locator(".u-carousel").boundingBox();
  expect(box.x).toBeLessThan(frame.x + frame.width / 2);
});

test("the track is in the tab order with a visible ring", async ({ page, browserName }) => {
  await openMedia(page, markup);
  await page.keyboard.press(tabKey(browserName));
  await expect(track(page)).toBeFocused();
  expect(await track(page).evaluate((el) => getComputedStyle(el).outlineStyle)).toBe("solid");
});

test("the plain listing-card form is unchanged: images directly in the box, on snap", async ({ page }) => {
  await openMedia(page, example("property").replaceAll("/design/gallery/img/", "/gallery/img/"));
  const box = page.locator(".u-carousel").first();
  await expect(box).toHaveCSS("scroll-snap-type", "x mandatory");
  await expect(box).toHaveCSS("display", "flex");
  const ratio = await box.evaluate(
    (el) => el.getBoundingClientRect().width / el.getBoundingClientRect().height,
  );
  expect(ratio).toBeCloseTo(4 / 3, 1);
});
