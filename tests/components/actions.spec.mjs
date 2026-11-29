import { test, expect } from "@playwright/test";
import { example, openControls, roleColor } from "../support/controls.mjs";
import { tabKey } from "../support/browser.mjs";

// Buttons and the segmented control: variants, the busy look, forced colors, and the segmented control's
// native radio keyboard model.

test("busy looks different from disabled: a turning ring, and a dashed edge in forced colors", async ({
  page,
}) => {
  await openControls(page, { body: example("buttons") });
  const busy = page.getByRole("button", { name: "Saving…" });
  const disabled = page.getByRole("button", { name: "Submit" });
  const ring = (locator) =>
    locator.evaluate((el) => {
      const css = getComputedStyle(el, "::before");
      return { content: css.content, animation: css.animationName };
    });
  expect(await ring(busy)).toEqual({ content: '""', animation: "u-busy-spin" });
  expect((await ring(disabled)).content).toBe("none");
  await busy.focus();
  await expect(busy).toBeFocused();
  await page.emulateMedia({ forcedColors: "active" });
  if (await page.evaluate(() => matchMedia("(forced-colors: active)").matches)) {
    expect(await busy.evaluate((el) => getComputedStyle(el).borderStyle)).toBe("dashed");
    const gray = await disabled.evaluate((el) => getComputedStyle(el).color);
    const text = await page
      .getByRole("button", { name: "Share listing" })
      .evaluate((el) => getComputedStyle(el).color);
    expect(gray).not.toBe(text);
  }
});

test("the danger button is edged in the danger role, and a long label wraps inside its container", async ({
  page,
}) => {
  await openControls(page, {
    body:
      example("buttons") +
      '<div style="inline-size: 160px"><button class="u-button" type="button" id="long">Send the signed purchase agreement to every party</button></div>',
  });
  const danger = page.getByRole("button", { name: "Delete draft" });
  expect(await danger.evaluate((el) => getComputedStyle(el).borderTopColor)).toBe(
    await roleColor(page, "--u-color-danger"),
  );
  const box = await page.locator("#long").boundingBox();
  expect(box.width).toBeLessThanOrEqual(161);
  expect(box.height).toBeGreaterThan(48);
});

test("increased contrast thickens the quiet and danger edges", async ({ page }) => {
  await page.emulateMedia({ contrast: "more" });
  await openControls(page, { body: example("buttons") });
  for (const name of ["Share listing", "Delete draft"])
    expect(
      await page.getByRole("button", { name }).evaluate((el) => getComputedStyle(el).borderTopWidth),
    ).toBe("2px");
});

const segment = (page, name) => page.getByRole("radio", { name });

test("the segmented control is a radio group: Tab enters at the choice, arrows move and select", async ({
  page,
  browserName,
}) => {
  await openControls(page, {
    body: '<button type="button" id="before">Before</button>' + example("segmented"),
  });
  await expect(page.getByRole("group", { name: "View" })).toBeVisible();
  await page.locator("#before").focus();
  await page.keyboard.press(tabKey(browserName));
  await expect(segment(page, "List")).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(segment(page, "Gallery")).toBeFocused();
  await expect(segment(page, "Gallery")).toBeChecked();
  await expect(segment(page, "List")).not.toBeChecked();
  // The chosen segment is filled with the primary pair; the others are not.
  const fill = (name) =>
    segment(page, name).evaluate((el) => getComputedStyle(el.nextElementSibling).backgroundColor);
  expect(await fill("Gallery")).toBe(
    await page.evaluate(() => {
      const probe = document.createElement("i");
      probe.style.background = "var(--u-color-primary)";
      document.body.append(probe);
      return getComputedStyle(probe).backgroundColor;
    }),
  );
  expect(await fill("List")).not.toBe(await fill("Gallery"));
  // The radio is transparent, so the ring is drawn on its segment.
  expect(
    await segment(page, "Gallery").evaluate((el) => getComputedStyle(el.nextElementSibling).outlineStyle),
  ).toBe("solid");
  // Arrows skip a disabled segment, natively.
  await segment(page, "2+").focus();
  await page.keyboard.press("ArrowRight");
  await expect(segment(page, "Any")).toBeChecked();
});

test("in right-to-left text the segments run from the right and the arrows still move through them", async ({
  page,
}) => {
  await openControls(page, { body: example("segmented"), html: 'lang="ar" dir="rtl"' });
  const list = await segment(page, "List").boundingBox();
  const gallery = await segment(page, "Gallery").boundingBox();
  expect(gallery.x).toBeLessThan(list.x);
  // Down is "next" in every engine and direction (Left and Right follow the engine's own rule).
  await segment(page, "List").focus();
  await page.keyboard.press("ArrowDown");
  await expect(segment(page, "Gallery")).toBeChecked();
});

test("a segment is the whole hit area: a click on its words picks it", async ({ page }) => {
  await openControls(page, { body: example("segmented") });
  const label = await page.locator(".u-segmented__label", { hasText: "Map" }).boundingBox();
  await page.mouse.click(label.x + 4, label.y + label.height / 2);
  await expect(segment(page, "Map")).toBeChecked();
  const radio = await segment(page, "Map").boundingBox();
  expect(radio.width).toBeGreaterThanOrEqual(label.width - 1);
  expect(radio.height).toBeGreaterThanOrEqual(label.height - 1);
});

test("forced colors keep the chosen segment distinct", async ({ page }) => {
  await openControls(page, { body: example("segmented") });
  await page.emulateMedia({ forcedColors: "active" });
  test.skip(
    !(await page.evaluate(() => matchMedia("(forced-colors: active)").matches)),
    "no forced colors here",
  );
  const look = (name) =>
    segment(page, name).evaluate((el) => {
      const css = getComputedStyle(el.nextElementSibling);
      return `${css.backgroundColor} ${css.outlineStyle} ${css.color}`;
    });
  expect(await look("List")).not.toBe(await look("Gallery"));
});

test("on a coarse pointer every segment is at least 44px tall, in the compact density too", async ({
  page,
}) => {
  await openControls(page, { body: `<div data-u-density="compact">${example("segmented")}</div>` });
  test.skip(!(await page.evaluate(() => matchMedia("(any-pointer: coarse)").matches)), "fine pointer");
  for (const label of await page.locator(".u-segmented__option").all())
    expect((await label.boundingBox()).height).toBeGreaterThanOrEqual(43.5);
});

for (const mode of ["light", "dark"]) {
  test(`link and native buttons share variant colors in ${mode} mode`, async ({ page, isMobile }) => {
    test.skip(isMobile, "Hover parity requires a fine pointer");
    const variants = ["", "u-button--quiet", "u-button--danger"];
    await openControls(page, {
      html: `lang="en" data-u-theme="${mode}"`,
      body: variants
        .map(
          (variant, i) =>
            `<button id="native-${i}" class="u-button ${variant}">Action</button><a id="link-${i}" class="u-button ${variant}" href="#destination">Action</a>`,
        )
        .join(""),
    });
    const colors = (locator) =>
      locator.evaluate((el) => {
        const css = getComputedStyle(el);
        return [css.color, css.backgroundColor, css.borderTopColor];
      });
    for (let i = 0; i < variants.length; i++) {
      const native = page.locator(`#native-${i}`),
        link = page.locator(`#link-${i}`);
      await page.mouse.move(-10, -10);
      expect(await colors(link)).toEqual(await colors(native));
      await native.hover();
      await page.waitForTimeout(250);
      const hovered = await colors(native);
      await link.hover();
      await page.waitForTimeout(250);
      expect(await colors(link)).toEqual(hovered);
    }
  });
}

test("segmented shapes belong to the component and compose with full width", async ({ page }) => {
  await openControls(page, { body: example("segmented") });
  const readRadius = (locator) => locator.evaluate((el) => getComputedStyle(el).borderTopLeftRadius);
  const tokenRadius = (name) =>
    page.evaluate((name) => {
      const el = document.createElement("div");
      el.style.borderRadius =
        name === "full" ? "var(--u-radius-full)" : "calc(var(--u-radius-md) * var(--u-corner-scale))";
      document.body.append(el);
      const value = getComputedStyle(el).borderTopLeftRadius;
      el.remove();
      return value;
    }, name);
  const normal = page.locator(".u-segmented").first();
  const alias = page.locator(".u-segmented").first();
  await alias.evaluate((el) => el.classList.add("u-segmented--pill"));
  expect(await readRadius(normal.locator(".u-segmented__track"))).toBe(await tokenRadius("md"));
  expect(await readRadius(normal.locator(".u-segmented__label").first())).toBe(
    `${Math.max(0, parseFloat(await tokenRadius("md")) - 2)}px`,
  );
  expect(await readRadius(alias.locator(".u-segmented__track"))).toBe(await tokenRadius("md"));
  expect(await readRadius(alias.locator(".u-segmented__label").first())).toBe(
    `${Math.max(0, parseFloat(await tokenRadius("md")) - 2)}px`,
  );
});
