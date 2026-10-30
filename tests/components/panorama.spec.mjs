import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { example, openMedia, fitsWidth } from "../support/media.mjs";
import { eachBundle } from "../support/bundles.mjs";

const markup = example("panorama").replaceAll("/design/media/", "/site/media/");
const view = (page) => page.locator(".u-panorama__view");
const component = (page) => page.locator(".u-panorama");
// The share of pixels that changed between two screenshots of the view. GPU sampling can move a few pixels by a
// shade between two draws of the same angle, so "the same view" means almost nothing changed.
const changed = (page, a, b) =>
  page.evaluate(
    async ([a, b]) => {
      const read = async (bytes) => {
        const raw = Uint8Array.from(atob(bytes), (c) => c.charCodeAt(0));
        const bitmap = await createImageBitmap(new Blob([raw], { type: "image/png" }));
        const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
        const context = canvas.getContext("2d");
        context.drawImage(bitmap, 0, 0);
        return context.getImageData(0, 0, bitmap.width, bitmap.height).data;
      };
      const [x, y] = await Promise.all([read(a), read(b)]);
      if (x.length !== y.length) return 1;
      let count = 0;
      for (let i = 0; i < x.length; i += 4)
        if (
          Math.abs(x[i] - y[i]) > 24 ||
          Math.abs(x[i + 1] - y[i + 1]) > 24 ||
          Math.abs(x[i + 2] - y[i + 2]) > 24
        )
          count++;
      return count / (x.length / 4);
    },
    [a.toString("base64"), b.toString("base64")],
  );
const same = async (page, a, b) => (await changed(page, a, b)) < 0.002;

for (const theme of ["dark", "light"]) {
  test(`panorama: accessible room strips in ${theme}`, async ({ page }) => {
    await openMedia(page, markup, { theme, mount: false });
    expect((await new AxeBuilder({ page }).include("main").analyze()).violations.map((v) => v.id)).toEqual(
      [],
    );
    expect(await fitsWidth(page)).toBe(true);
    for (const strip of await page.locator(".u-panorama__strip").all()) {
      await strip.focus();
      expect(await strip.evaluate((node) => node.scrollWidth > node.clientWidth)).toBe(true);
    }
  });
}

eachBundle(["panorama"], () => {
  test("panorama: spherical view responds to keyboard, buttons, drag and rooms", async ({ page }) => {
    await openMedia(page, markup);
    await expect(component(page)).toHaveAttribute("data-u-state", "interactive");
    await expect(view(page)).toHaveAccessibleName(/Living room/);
    await view(page).focus();
    await page.keyboard.press("Home");
    const initial = await view(page).screenshot();
    await page.keyboard.press("ArrowRight");
    expect(await same(page, await view(page).screenshot(), initial)).toBe(false);
    await page.keyboard.press("Home");
    expect(await same(page, await view(page).screenshot(), initial)).toBe(true);
    await page.getByRole("button", { name: "Look left", exact: true }).click();
    expect(await same(page, await view(page).screenshot(), initial)).toBe(false);
    const box = await view(page).boundingBox();
    await page.mouse.move(box.x + 80, box.y + 80);
    await page.mouse.down();
    await page.mouse.move(box.x + 180, box.y + 80);
    await page.mouse.up();
    await page.getByRole("link", { name: "Kitchen", exact: true }).click();
    await expect(view(page)).toHaveAccessibleName(/Kitchen/);
    await expect(page.getByRole("link", { name: "Kitchen", exact: true })).toHaveAttribute(
      "aria-current",
      "true",
    );
    expect(await same(page, await view(page).screenshot(), initial)).toBe(false);
    for (const control of await page.locator(".u-panorama button, .u-panorama__rooms a").all()) {
      const size = await control.boundingBox();
      expect(size.width).toBeGreaterThanOrEqual(44);
      expect(size.height).toBeGreaterThanOrEqual(44);
    }
    expect((await new AxeBuilder({ page }).include("main").analyze()).violations.map((v) => v.id)).toEqual(
      [],
    );
  });

  test("panorama: theme image updates, context loss, disposal and remount", async ({ page }) => {
    await openMedia(page, markup);
    await expect(component(page)).toHaveAttribute("data-u-state", "interactive");
    const initial = await view(page).screenshot();
    await page.evaluate(() => {
      const img = document.querySelector(".u-panorama__room img");
      img.src = img.src.replace("pano-living-", "pano-living-light-");
    });
    await expect.poll(async () => (await view(page).screenshot()).equals(initial)).toBe(false);
    await view(page).evaluate((node) =>
      node.dispatchEvent(new Event("webglcontextlost", { cancelable: true })),
    );
    await expect(view(page)).toBeHidden();
    await expect(page.locator(".u-panorama__room")).toHaveCount(3);
    await expect(page.locator(".u-panorama__room").first()).toBeVisible();
    await page.evaluate(() => window.__dispose());
    await expect(view(page)).toHaveCount(0);
    await page.evaluate(() => {
      window.__dispose = UniformInteractions.mount(document);
    });
    await expect(component(page)).toHaveAttribute("data-u-state", "interactive");
    await expect(view(page)).toHaveCount(1);
  });

  test("panorama: texture error retains all room strips", async ({ page }) => {
    await openMedia(page, markup.replace("pano-living-2048.webp", "missing.webp"));
    await expect(page.getByRole("status")).toContainText("unavailable");
    await expect(view(page)).toBeHidden();
    await expect(page.locator(".u-panorama__room").first()).toBeVisible();
  });

  test("panorama: reduced motion keeps native strips", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openMedia(page, markup);
    await expect(view(page)).toHaveCount(0);
    await expect(page.locator(".u-panorama__room").first()).toBeVisible();
  });

  test("panorama: WebGL unavailable keeps native strips", async ({ page }) => {
    await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...args) {
        return type === "webgl" ? null : original.call(this, type, ...args);
      };
    });
    await openMedia(page, markup);
    await expect(page.getByRole("status")).toContainText("unavailable");
    await expect(page.locator(".u-panorama__room").first()).toBeVisible();
  });
});

test("panorama: no JavaScript keeps three native horizontally scrolling rooms", async ({ browser }) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 390, height: 844 },
  });
  const page = await context.newPage();
  await openMedia(page, markup, { mount: false });
  await expect(page.locator(".u-panorama__room")).toHaveCount(3);
  await expect(page.getByRole("link", { name: "Primary bedroom", exact: true })).toHaveAttribute(
    "href",
    "#look-primary-bedroom",
  );
  expect(await fitsWidth(page)).toBe(true);
  await context.close();
});
