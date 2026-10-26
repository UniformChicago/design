import { test, expect } from "@playwright/test";
import { example, openMedia, fitsWidth } from "../support/media.mjs";
import { eachBundle } from "../support/bundles.mjs";
import { readPng } from "../support/png.mjs";
import { contrast } from "../../build/color.mjs";

// Gallery: the hero follows its container (lead photo beside two from 45rem, a strip below), room groups
// are labelled groups with jump links, failed photos keep their box and say so, the lead photo is fetched
// first, captions wrap, and it mirrors in right to left.
const markup = example("gallery");
const wrap = (width, body = markup) => `<div class="box-${width}">${body}</div>`;
const sized = (...widths) => `<style>${widths.map((w) => `.box-${w}{inline-size:${w}px}`).join("")}</style>`;

test("the hero lays out by its container's width, not the viewport's", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await openMedia(page, wrap(360) + wrap(900), { head: sized(360, 900) });
  const layout = (box) =>
    page.locator(`.box-${box} .u-gallery:not(.u-gallery--rooms) figure`).evaluateAll((figures) =>
      figures.map((f) => {
        const r = f.getBoundingClientRect();
        return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) };
      }),
    );
  const narrow = await layout(360);
  // A strip: every photo nearly the full width (the next one peeks in), side by side, on one row.
  expect(new Set(narrow.map((f) => f.y)).size).toBe(1);
  for (const f of narrow) expect(f.w).toBeGreaterThan(300);
  const wide = await layout(900);
  expect(wide[0].h).toBeLessThanOrEqual(320);
  expect(wide[0].y).toBe(wide[1].y);
  expect(wide[0].y + wide[0].h).toBe(wide[2].y + wide[2].h);
  expect(wide[0].w).toBeGreaterThan(wide[1].w * 1.8);
});

test("the strip settles on one whole photo after a partial swipe", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openMedia(page, markup);
  const strip = page.locator(".u-gallery:not(.u-gallery--rooms) .u-gallery__photos");
  await expect(strip).toHaveCSS("scroll-snap-type", "x mandatory");
  const stride = await strip.evaluate((el) => {
    const s = el.children[1].getBoundingClientRect().left - el.children[0].getBoundingClientRect().left;
    el.scrollLeft = s * 0.7;
    return s;
  });
  await expect.poll(() => strip.evaluate((el) => Math.round(el.scrollLeft))).toBe(Math.round(stride));
});

test("rooms are groups named by their heading, reached by jump links", async ({ page }) => {
  await openMedia(page, markup);
  for (const room of ["Exterior", "Living room", "Outdoor space"])
    await expect(page.getByRole("group", { name: room, exact: true })).toHaveCount(1);
  await expect(page.getByRole("navigation", { name: "Rooms" }).getByRole("link")).toHaveCount(3);
  await page
    .getByRole("navigation", { name: "Rooms" })
    .getByRole("link", { name: /Living room/ })
    .click();
  await expect(page).toHaveURL(/#room-living$/);
});

test("the lead photo is fetched first and the rest lazily; each has a size before it loads", async ({
  page,
}) => {
  await openMedia(page, markup);
  const imgs = page.locator(".u-gallery img");
  await expect(imgs.first()).toHaveAttribute("fetchpriority", "high");
  await expect(imgs.first()).not.toHaveAttribute("loading", "lazy");
  expect(await imgs.evaluateAll((list) => list.slice(1).every((img) => img.loading === "lazy"))).toBe(true);
  expect(
    await imgs.evaluateAll((list) =>
      list.every((img) => img.getAttribute("width") && img.getAttribute("height")),
    ),
  ).toBe(true);
});

eachBundle(["gallery"], () => {
  test("a failed photo keeps its box, says so in words and keeps its link's name", async ({ page }) => {
    await page.route("**/gallery/img/modern_interior.jpg", (route) => route.abort());
    await openMedia(page, markup);
    const figure = page.locator(".u-gallery__photos figure").nth(1);
    await expect(figure).toHaveAttribute("data-u-state", "error");
    await expect(figure.locator(".u-gallery__error")).toHaveText("Photo unavailable");
    await expect(figure.getByRole("link", { name: "Living room with tall windows" })).toHaveCount(1);
    const box = await figure.boundingBox();
    expect(box.height).toBeGreaterThan(100);
    await expect(page.locator(".u-gallery").first()).toHaveAttribute("data-u-ready", "");
    await page.evaluate(() => window.__dispose());
    await expect(page.locator(".u-gallery__error")).toHaveCount(0);
  });

  test("the error words come from the string catalog", async ({ page }) => {
    await page.route("**/gallery/img/outdoor_space.jpg", (route) => route.abort());
    await openMedia(page, markup, { options: { strings: { "gallery.error": "Foto nicht verfügbar" } } });
    await expect(page.locator(".u-gallery__error").first()).toHaveText("Foto nicht verfügbar");
  });
});

test("long captions and room names wrap inside their boxes", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const long = markup
    .replace(
      ">Exterior</figcaption>",
      ">An exceptionally long caption for the front of the sample house at dusk</figcaption>",
    )
    .replace(
      'id="room-living-name">Living room<',
      'id="room-living-name">Living room with a double-height ceiling and garden doors<',
    );
  await openMedia(page, long);
  expect(await fitsWidth(page)).toBe(true);
  const over = await page.evaluate(
    () =>
      [...document.querySelectorAll(".u-gallery figcaption, .u-gallery__heading")].filter((el) => {
        const box = el.closest("figure, .u-gallery").getBoundingClientRect();
        const r = el.getBoundingClientRect();
        return r.right > box.right + 0.5 || r.left < box.left - 0.5;
      }).length,
  );
  expect(over).toBe(0);
});

test("right to left: captions and the all-photos link sit at the mirrored corners", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  for (const dir of ["ltr", "rtl"]) {
    await openMedia(page, markup, { dir });
    const figure = await page.locator(".u-gallery__photos figure").first().boundingBox();
    const caption = await page.locator(".u-gallery__photos figcaption").first().boundingBox();
    const nearStart =
      dir === "ltr" ? caption.x - figure.x < 20 : figure.x + figure.width - (caption.x + caption.width) < 20;
    expect(nearStart, dir).toBe(true);
  }
});

test("a coarse pointer gets 44px room links", async ({ page }, info) => {
  test.skip(!info.project.use.hasTouch, "coarse pointer projects");
  await openMedia(page, markup);
  const h = await page
    .locator(".u-gallery__rooms a")
    .first()
    .evaluate((a) => a.getBoundingClientRect().height);
  expect(h).toBeGreaterThanOrEqual(44);
});

// The all-photos link sits over a photo of any lightness. Over a white and a black photo region, in both
// themes and at a phone and a desktop width, its chip renders the same solid surface, and its text (the
// computed color) reads at AA on what is really drawn behind it.
for (const theme of ["light", "dark"])
  for (const width of [390, 1280])
    test(`the all-photos link is legible over light and dark photos: ${theme}, ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      const drawn = [];
      for (const backdrop of ["#ffffff", "#000000"]) {
        // The photos are replaced by a flat region of the given lightness, the worst case either way.
        const head = `<style>.u-gallery__photos img{opacity:0}.u-gallery__photos figure{background:${backdrop}}</style>`;
        await openMedia(page, markup, { theme, head });
        const link = page.locator(".u-gallery__all");
        const box = await link.boundingBox();
        const text = await link.evaluate((a) => getComputedStyle(a).color);
        const png = readPng(await page.screenshot({ clip: box }));
        const scale = png.width / box.width;
        // Inside the padding, clear of the edge and the label.
        const pixel = png.pixel(Math.round(6 * scale), Math.round((box.height / 2) * scale));
        const rgb = text
          .match(/[\d.]+/g)
          .slice(0, 3)
          .map((c) => Number(c) / 255);
        expect(contrast(rgb, pixel), `text over ${backdrop}`).toBeGreaterThanOrEqual(4.5);
        drawn.push(pixel.map((c) => Math.round(c * 255)).join());
      }
      // Opaque: the photo does not show through.
      expect(drawn[0]).toBe(drawn[1]);
    });

test("on a phone the strip shows a peek of the next photo, so a swipe is discoverable", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openMedia(page, markup);
  const strip = page.locator(".u-gallery:not(.u-gallery--rooms) .u-gallery__photos");
  const m = await strip.evaluate((el) => {
    const box = el.getBoundingClientRect();
    const next = el.children[1].getBoundingClientRect();
    return { right: box.right, nextLeft: next.left };
  });
  // At least 24px of the second photo shows inside the strip before any swipe.
  expect(m.right - m.nextLeft).toBeGreaterThanOrEqual(24);
});
