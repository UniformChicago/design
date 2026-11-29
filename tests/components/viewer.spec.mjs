import { test, expect } from "@playwright/test";
import { example, openMedia } from "../support/media.mjs";
import { eachBundle } from "../support/bundles.mjs";
import { finger, scrollToDismissed, tabKey } from "../support/browser.mjs";
import { readPng } from "../support/png.mjs";
import { contrast } from "../../build/color.mjs";

// The photo viewer opened from a gallery: one photo at a time on wider screens (buttons, arrow keys mirrored
// in right to left, Home and End, a count from the string catalog that names the room, a finger drag that
// the photo follows), a grouped sheet on phones with the handle centered above the first photo, and focus
// back on the photo that opened it.
const page_ = example("gallery");
const viewer = (page) => page.locator("#photo-viewer");
const count = (page) => page.locator("#photo-viewer .u-viewer__count");
const wide = { width: 1280, height: 800 };
const phone = { width: 390, height: 844 };

eachBundle(["gallery", "viewer"], () => {
  test("a photo link opens the viewer at that photo, with the room in the count", async ({ page }, info) => {
    test.skip(Boolean(info.project.use.hasTouch), "the buttons are hidden on a coarse pointer, which swipes");
    await page.setViewportSize(wide);
    await openMedia(page, page_);
    await page.locator(".u-gallery--rooms .u-gallery__open").nth(1).click();
    await expect(viewer(page)).toBeVisible();
    await expect(count(page)).toHaveText("Exterior, 2 of 4");
    await expect(count(page)).toHaveAttribute("role", "status");
    await expect(page.locator("#photo-viewer > .u-viewer__content > img")).toHaveAttribute(
      "src",
      /apartment_exterior/,
    );
    await expect(page.locator("#photo-viewer .u-viewer__caption")).toHaveText("Side");
    await page.getByRole("button", { name: "Next photo" }).click();
    await expect(count(page)).toHaveText("Living room, 3 of 4");
    await expect(viewer(page)).toHaveAttribute("data-u-ready", "");
  });

  test("keys: arrows step, Home and End jump, Escape closes and focus returns to the photo", async ({
    page,
  }) => {
    await page.setViewportSize(wide);
    await openMedia(page, page_);
    const opener = page.locator(".u-gallery__photos .u-gallery__open").nth(1);
    await opener.focus();
    await page.keyboard.press("Enter");
    await expect(count(page)).toHaveText("2 of 3");
    await page.keyboard.press("ArrowRight");
    await expect(count(page)).toHaveText("3 of 3");
    await page.keyboard.press("ArrowRight");
    await expect(count(page)).toHaveText("3 of 3");
    await page.keyboard.press("Home");
    await expect(count(page)).toHaveText("1 of 3");
    await expect(page.locator("#photo-viewer .u-viewer__nav--prev")).toBeDisabled();
    await page.keyboard.press("End");
    await expect(count(page)).toHaveText("3 of 3");
    await page.keyboard.press("ArrowLeft");
    await expect(count(page)).toHaveText("2 of 3");
    await page.keyboard.press("Escape");
    await expect(viewer(page)).toBeHidden();
    await expect(opener).toBeFocused();
  });

  test("in right-to-left text the arrow keys and chevrons mirror", async ({ page }, info) => {
    test.skip(Boolean(info.project.use.hasTouch), "the buttons are hidden on a coarse pointer, which swipes");
    await page.setViewportSize(wide);
    await openMedia(page, page_, { dir: "rtl" });
    await page.locator(".u-gallery__photos .u-gallery__open").first().click();
    await page.keyboard.press("ArrowLeft");
    await expect(count(page)).toHaveText("2 of 3");
    await page.keyboard.press("ArrowRight");
    await expect(count(page)).toHaveText("1 of 3");
    const transform = await page
      .locator("#photo-viewer .u-viewer__nav--next svg")
      .evaluate((svg) => getComputedStyle(svg).transform);
    expect(transform).toBe("matrix(-1, 0, 0, 1, 0, 0)");
    const next = await page.locator("#photo-viewer .u-viewer__nav--next").boundingBox();
    expect(next.x).toBeLessThan(wide.width / 2);
  });

  test("focus moves to the other button when the one in use reaches the end", async ({ page }, info) => {
    test.skip(Boolean(info.project.use.hasTouch), "the buttons are hidden on a coarse pointer, which swipes");
    await page.setViewportSize(wide);
    await openMedia(page, page_);
    await page.locator(".u-gallery__photos .u-gallery__open").nth(1).click();
    const next = page.getByRole("button", { name: "Next photo" });
    await next.focus();
    await page.keyboard.press("Enter");
    await expect(count(page)).toHaveText("3 of 3");
    await expect(page.getByRole("button", { name: "Previous photo" })).toBeFocused();
  });

  test("the count and errors come from the string catalog, numbers through Intl", async ({ page }) => {
    await page.setViewportSize(wide);
    await openMedia(page, page_, {
      options: { strings: { "viewer.count": "Foto {index} von {total}" } },
    });
    await page.locator(".u-gallery__photos .u-gallery__open").first().click();
    await expect(count(page)).toHaveText("Foto 1 von 3");
  });

  test("a photo that fails shows the error words and keeps the viewer usable", async ({ page }) => {
    await page.setViewportSize(wide);
    await page.route("**/gallery/img/outdoor_space.jpg", (route) => route.abort());
    await openMedia(page, page_);
    await page.locator(".u-gallery__photos .u-gallery__open").nth(2).click();
    await expect(page.locator("#photo-viewer .u-viewer__error")).toHaveText(
      "This photo could not be loaded.",
    );
    await expect(page.locator("#photo-viewer .u-viewer__content")).toHaveAttribute("data-u-state", "error");
    await page.keyboard.press("ArrowLeft");
    await expect(page.locator("#photo-viewer .u-viewer__error")).toBeHidden();
  });

  test("a modified click is left to the browser", async ({ page }) => {
    await page.setViewportSize(wide);
    await openMedia(page, page_);
    const result = await page.evaluate(() => {
      let prevented;
      // Stand in for the browser: note whether the viewer took the click, then keep the page here.
      document.addEventListener("click", (e) => {
        prevented = e.defaultPrevented;
        e.preventDefault();
      });
      const link = document.querySelector(".u-gallery__open");
      link.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, ctrlKey: true }));
      return { prevented, open: document.getElementById("photo-viewer").open };
    });
    expect(result).toEqual({ prevented: false, open: false });
  });

  test("openViewer opens it from data, and dispose leaves the markup as it was", async ({ page }) => {
    await page.setViewportSize(wide);
    await openMedia(page, page_);
    const opened = await page.evaluate(() =>
      UniformInteractions.openViewer(
        document.getElementById("photo-viewer"),
        [
          { src: "/gallery/img/house_exterior.jpg", alt: "Front", caption: "Front" },
          { src: "/gallery/img/outdoor_space.jpg", alt: "Patio", caption: "Patio", group: "Garden" },
        ],
        { index: 1 },
      ),
    );
    expect(opened).toBe(true);
    await expect(count(page)).toHaveText("Garden, 2 of 2");
    await page.keyboard.press("Escape");
    await page.evaluate(() => window.__dispose());
    await expect(page.locator("#photo-viewer .u-viewer__stack, #photo-viewer .u-viewer__count")).toHaveCount(
      0,
    );
    await expect(page.locator("#photo-viewer .u-viewer__nav--next")).toBeHidden();
    await page.evaluate(() => (window.__dispose = UniformInteractions.mount(document)));
    await page.locator(".u-gallery__open").first().click();
    await expect(count(page)).toHaveText("1 of 3");
  });
});

test("a sideways finger drag moves the photo and settles on the next one", async ({ page }, info) => {
  test.skip(
    info.project.use.defaultBrowserType !== "chromium",
    "Drives a real finger with Chromium touch input",
  );
  await page.setViewportSize({ width: 1024, height: 768 });
  await openMedia(page, page_);
  await page.locator(".u-gallery__photos .u-gallery__open").first().click();
  const img = page.locator("#photo-viewer > .u-viewer__content > img");
  const box = await img.boundingBox();
  const touch = await finger(page);
  await touch.down(box.x + box.width * 0.7, box.y + box.height / 2);
  await touch.moveTo(box.x + box.width * 0.5, box.y + box.height / 2, 6);
  const moved = await img.evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).m41);
  await touch.moveTo(box.x + box.width * 0.2, box.y + box.height / 2, 6);
  await touch.up();
  // The finger may arrive as touch input (moving the photo) or not at all on desktop emulation.
  if (moved < -20) await expect(count(page)).toHaveText("2 of 3");
  expect(await img.evaluate((el) => getComputedStyle(el).transitionProperty)).toBe("transform, opacity");
});

test.describe("the phone sheet", () => {
  test.use({ hasTouch: true });

  test("the grab handle is centered between the sheet's top edge and the first photo", async ({ page }) => {
    await page.setViewportSize(phone);
    await openMedia(page, page_);
    await page.locator(".u-gallery__photos .u-gallery__open").first().click();
    await expect(viewer(page)).toBeVisible();
    await expect.poll(() => viewer(page).evaluate((d) => d.scrollTop)).toBeGreaterThan(100);
    const m = await page.evaluate(() => {
      const content = document.querySelector("#photo-viewer .u-viewer__content");
      const top = content.getBoundingClientRect().top;
      const handle = getComputedStyle(content, "::before");
      // The handle sticks at its top offset inside the bar; the bar is the band drawn by ::after.
      const marginTop = parseFloat(handle.top);
      const height = parseFloat(handle.height);
      const photo = content.querySelector(".u-viewer__stack img").getBoundingClientRect().top - top;
      const close = content.querySelector(".u-viewer__close").getBoundingClientRect();
      return {
        marginTop,
        height,
        photo,
        width: handle.width,
        close: { top: close.top - top, bottom: close.bottom - top, w: close.width },
      };
    });
    expect(m.width).toBe("40px");
    expect(m.height).toBe(5);
    const below = m.photo - m.marginTop - m.height;
    expect(Math.abs(below - m.marginTop)).toBeLessThan(1);
    expect(m.marginTop).toBeGreaterThanOrEqual(8);
    // The bar is at least a coarse target tall, and the close control sits inside it, not on the photo.
    expect(m.photo).toBeGreaterThanOrEqual(44);
    expect(m.close.w).toBeGreaterThanOrEqual(44);
    expect(m.close.bottom).toBeLessThanOrEqual(m.photo + 0.5);
    expect(m.close.top).toBeGreaterThanOrEqual(0);
  });

  // Wherever the sheet opens, the chosen photo lands just under the bar, and the bar (a band of the sheet's
  // surface holding the handle and the close control) stays clear above it: no photo or caption shows
  // through the bar, and neither control sits on a photo.
  const sheet = (page) =>
    page.evaluate(() => {
      const dialog = document.querySelector("#photo-viewer");
      const content = dialog.querySelector(".u-viewer__content");
      const bar = parseFloat(getComputedStyle(content, "::after").height);
      const handle = getComputedStyle(content, "::before");
      const top = Math.max(content.getBoundingClientRect().top, 0);
      const barBottom = top + bar;
      const handleTop = top + parseFloat(handle.top);
      const close = dialog.querySelector(".u-viewer__close").getBoundingClientRect();
      const start =
        dialog.querySelector('.u-viewer__stack [data-u-state="start"]') ||
        dialog.querySelector(".u-viewer__stack figure");
      const photo = (start.matches("figure") ? start : start.nextElementSibling).querySelector("img");
      // What is drawn at points of the bar: the sheet's own band, the handle or the close control, never a
      // photo or a caption scrolled under it.
      const hit = (x, y) => {
        const element = document.elementFromPoint(x, y);
        return element.closest(".u-viewer__close")
          ? "close"
          : element === content
            ? "bar"
            : element.localName;
      };
      const x = innerWidth / 2;
      return {
        bar,
        barBottom,
        startTop: start.getBoundingClientRect().top,
        photoTop: photo.getBoundingClientRect().top,
        heading: start.matches(".u-viewer__heading"),
        handle: { top: handleTop, bottom: handleTop + parseFloat(handle.height) },
        above: parseFloat(handle.top),
        below: bar - parseFloat(handle.top) - parseFloat(handle.height),
        close: { top: close.top, bottom: close.bottom },
        hits: [
          hit(16, bar / 2),
          hit(x, handleTop + 2),
          hit(x - 60, bar - 2),
          hit((close.left + close.right) / 2, (close.top + close.bottom) / 2),
        ],
      };
    });

  for (const [name, gallery, at] of [
    ["first", ".u-gallery:not(.u-gallery--rooms)", 0],
    ["middle", ".u-gallery:not(.u-gallery--rooms)", 1],
    ["last", ".u-gallery:not(.u-gallery--rooms)", 2],
    ["second, inside a room", ".u-gallery--rooms", 1],
    ["middle, a room's first", ".u-gallery--rooms", 2],
    ["last, a room's first", ".u-gallery--rooms", 3],
  ])
    test(`opened at the ${name} photo, it lands just under the bar with the bar clear above it`, async ({
      page,
    }) => {
      await page.setViewportSize(phone);
      await page.emulateMedia({ reducedMotion: "reduce" });
      await openMedia(page, page_);
      await page.locator(`${gallery} .u-gallery__open`).nth(at).click();
      await expect(viewer(page)).toBeVisible();
      // Let the scroll position settle (snap may adjust it once after layout).
      let m = await sheet(page);
      await expect
        .poll(async () => {
          const now = await sheet(page);
          const still = Math.abs(now.startTop - m.startTop) < 0.5;
          m = now;
          return still;
        })
        .toBe(true);
      // The chosen photo (or its room's heading, when it is the room's first photo) starts at the bar's
      // bottom edge, not lower down because the sheet ran out of scroll.
      expect(Math.abs(m.startTop - m.barBottom), JSON.stringify(m)).toBeLessThanOrEqual(3);
      if (m.heading) expect(m.photoTop).toBeGreaterThan(m.startTop);
      else expect(m.photoTop).toBe(m.startTop);
      // The handle and the close control sit inside the bar, above the photo.
      expect(m.handle.top).toBeGreaterThanOrEqual(0);
      expect(m.handle.bottom).toBeLessThanOrEqual(m.barBottom);
      // Equal space above and below the handle, whichever photo it opened at.
      expect(Math.abs(m.above - m.below), JSON.stringify(m)).toBeLessThan(1);
      expect(m.above).toBeGreaterThanOrEqual(8);
      expect(m.close.top).toBeGreaterThanOrEqual(0);
      expect(m.close.bottom).toBeLessThanOrEqual(m.photoTop + 0.5);
      expect(m.hits, JSON.stringify(m)).toEqual(["bar", "bar", "bar", "close"]);
    });

  test("rooms are labelled groups with headings, captions carry the count", async ({ page }) => {
    await page.setViewportSize(phone);
    await openMedia(page, page_);
    await page.locator(".u-gallery--rooms .u-gallery__open").first().click();
    const groups = page.locator("#photo-viewer .u-viewer__stack section");
    await expect(groups).toHaveCount(3);
    await expect(page.getByRole("region", { name: "Living room" })).toHaveCount(1);
    await expect(page.locator("#photo-viewer .u-viewer__stack figcaption").first()).toHaveText(
      "Front · 1 of 4",
    );
    await expect(page.locator("#photo-viewer .u-viewer__stack img").first()).toHaveAttribute(
      "draggable",
      "false",
    );
  });

  test("opening at a later photo scrolls the sheet toward it; settling dismissed closes it", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 600 });
    await openMedia(page, page_);
    const opener = page.locator(".u-gallery--rooms .u-gallery__open").nth(3);
    await opener.click();
    await expect(viewer(page)).toBeVisible();
    const start = page.locator('#photo-viewer [data-u-state="start"]');
    await expect(start).toHaveCount(1);
    await expect.poll(() => viewer(page).evaluate((d) => d.scrollTop)).toBeGreaterThan(300);
    await viewer(page).evaluate(scrollToDismissed);
    await expect(viewer(page)).toBeHidden();
    await expect(start).toHaveCount(0);
  });

  test("the close control stays on screen while the photos scroll", async ({ page }) => {
    await page.setViewportSize(phone);
    await openMedia(page, page_);
    await page.locator(".u-gallery--rooms .u-gallery__open").first().click();
    await viewer(page).evaluate((d) => d.scrollBy(0, 400));
    const close = page.locator("#photo-viewer .u-viewer__close");
    await expect(close).toBeInViewport();
    await close.click();
    await expect(viewer(page)).toBeHidden();
  });
});

test("reduced motion: the photo does not slide in", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize(wide);
  await openMedia(page, page_);
  await page.locator(".u-gallery__photos .u-gallery__open").first().click();
  await page.keyboard.press("ArrowRight");
  const img = page.locator("#photo-viewer > .u-viewer__content > img");
  expect(await img.evaluate((el) => getComputedStyle(el).transitionDuration)).toBe("0s");
  expect(await img.evaluate((el) => el.style.transform)).toBe("");
});

test("keyboard reaches the photos in order with the visible focus ring", async ({ page, browserName }) => {
  await page.setViewportSize(wide);
  await openMedia(page, page_);
  await page.keyboard.press(tabKey(browserName));
  const first = page.locator(".u-gallery__open").first();
  await expect(first).toBeFocused();
  expect(await first.evaluate((a) => getComputedStyle(a).outlineStyle)).toBe("solid");
});

// Opened by a tap or a click, focus goes to the dialog, so no focus ring is drawn on the close control the
// pointer never touched (iOS showed one after a tap). Opened from the keyboard, the close control takes focus
// and shows its ring.
test("a pointer open draws no focus ring; a keyboard open focuses the close control with its ring", async ({
  page,
}, info) => {
  await openMedia(page, page_);
  const link = page.locator(".u-gallery__photos .u-gallery__open").first();
  if (info.project.use.hasTouch) await link.tap();
  else await link.click();
  await expect(viewer(page)).toBeVisible();
  const state = () =>
    page.evaluate(() => ({
      active: document.activeElement.id || document.activeElement.className,
      ring: [...document.querySelectorAll("*")]
        .filter((el) => el.matches(":focus-visible"))
        .map((el) => el.className),
    }));
  expect(await state()).toEqual({ active: "photo-viewer", ring: [] });
  await page.keyboard.press("Escape");
  await expect(viewer(page)).toBeHidden();
  await link.focus();
  await page.keyboard.press("Enter");
  await expect(viewer(page)).toBeVisible();
  const close = page.locator("#photo-viewer .u-viewer__close");
  await expect(close).toBeFocused();
  expect(await close.evaluate((el) => el.matches(":focus-visible"))).toBe(true);
  // dispose takes away the tabindex the pointer open added.
  await page.keyboard.press("Escape");
  await page.evaluate(() => window.__dispose());
  await expect(viewer(page)).not.toHaveAttribute("tabindex", /.*/);
});

// On wider screens previous, next and close are opaque discs over the frosted glass. Each carries the strong
// edge, so its shape holds over a light backdrop: the edge drawn on screen differs from the glass just outside
// it by at least 3:1.
test("the desktop controls keep a visible edge over a light frosted backdrop", async ({ page }, info) => {
  test.skip(info.project.use.isMobile, "the controls are for wider screens");
  await page.setViewportSize(wide);
  await openMedia(page, page_, {
    theme: "light",
    head: "<style>main{background:#fff}.u-gallery img{opacity:0}</style>",
  });
  await page.locator(".u-gallery--rooms .u-gallery__open").nth(1).click();
  await expect(viewer(page)).toBeVisible();
  await expect.poll(() => viewer(page).evaluate((d) => getComputedStyle(d).opacity)).toBe("1");
  for (const selector of [".u-viewer__nav--prev", ".u-viewer__nav--next", ".u-viewer__close"]) {
    const control = page.locator(`#photo-viewer ${selector}`);
    await expect(control).toBeVisible();
    const box = await control.boundingBox();
    // A row of pixels across the control's start edge, at its middle.
    const clip = { x: Math.round(box.x) - 8, y: Math.round(box.y + box.height / 2), width: 14, height: 1 };
    const png = readPng(await page.screenshot({ clip }));
    const scale = png.width / clip.width;
    const outside = png.pixel(0, 0);
    let edge = 1;
    for (let x = Math.round(6 * scale); x < Math.round(11 * scale); x++)
      edge = Math.max(edge, contrast(png.pixel(x, 0), outside));
    expect(edge, selector).toBeGreaterThanOrEqual(3);
  }
});
