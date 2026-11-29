import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { createTheme } from "../dist/theme.js";
import { example, openControls } from "./support/controls.mjs";

// Chromium serializes the squircle keyword as superellipse(2).
const squircle = (value) =>
  value === "superellipse(2)" ? "squircle" : value === "superellipse(1)" ? "round" : value;

const radii = (locator) =>
  locator.evaluate((el) => {
    const css = getComputedStyle(el);
    return [
      css.borderTopLeftRadius,
      css.borderTopRightRadius,
      css.borderBottomRightRadius,
      css.borderBottomLeftRadius,
    ];
  });

test("segmented inner corners follow the outer radius, including zero and irregular scales", async ({
  page,
}) => {
  await openControls(page, { body: example("segmented") });
  const normal = page.locator(".u-segmented").first();
  const compatibilityAlias = normal;
  await compatibilityAlias.evaluate((el) => el.classList.add("u-segmented--pill"));
  const factor = await page.evaluate(() => (CSS.supports("corner-shape", "squircle") ? 2 : 1));
  for (const radius of [0, 1, 6, 24]) {
    await page.evaluate((radius) => {
      document.body.style.setProperty("--u-radius-md", `${radius}px`);
      document.body.style.setProperty("--u-radius-sm", "12px");
    }, radius);
    expect(await radii(normal.locator(".u-segmented__track"))).toEqual(Array(4).fill(`${radius * factor}px`));
    expect(await radii(normal.locator(".u-segmented__label").first())).toEqual(
      Array(4).fill(`${Math.max(0, radius * factor - 2)}px`),
    );
    expect(await radii(compatibilityAlias.locator(".u-segmented__track"))).toEqual(
      Array(4).fill(`${radius * factor}px`),
    );
  }
});

test("glass preserves supported component geometry and mobile sheet joins", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openControls(page, {
    mount: false,
    body:
      example("segmented") +
      `
      <div class="u-tabs" data-u-ready><div class="u-tabs__list" id="tabs">Overview</div></div>
      <button class="u-icon-button" id="icon" aria-label="Close"></button>
      <div class="u-map__sheet"><footer class="u-overlay__footer" id="footer">Actions</footer></div>
      <dialog class="u-sheet__dialog" open><section class="u-panel u-sheet" id="sheet">Details</section></dialog>`,
    stylesheets: ["design.css", "map.css"],
  });
  const targets = [".u-segmented__track", "#tabs", "#icon", "#sheet"];
  const before = new Map();
  const shapesBefore = new Map();
  const shapes = (items) =>
    items.evaluateAll((els) => els.map((el) => getComputedStyle(el).getPropertyValue("corner-shape")));
  for (const selector of targets) {
    const items = page.locator(selector);
    before.set(selector, await Promise.all((await items.all()).map(radii)));
    shapesBefore.set(selector, await shapes(items));
    await items.evaluateAll((els) => els.forEach((el) => el.classList.add("u-glass")));
  }
  for (const mode of ["light", "dark"]) {
    await page.evaluate((mode) => (document.documentElement.dataset.uTheme = mode), mode);
    for (const state of ["peek", "expanded", "dragging"]) {
      await page.locator("#sheet").evaluate((el, state) => (el.dataset.uState = state), state);
      for (const selector of targets) {
        expect(await shapes(page.locator(selector)), `${mode}/${state}/${selector}/shape`).toEqual(
          shapesBefore.get(selector),
        );
        expect(
          await Promise.all((await page.locator(selector).all()).map(radii)),
          `${mode}/${state}/${selector}`,
        ).toEqual(before.get(selector));
      }
    }
  }
  expect((await radii(page.locator("#sheet"))).slice(2)).toEqual(["0px", "0px"]);
  // Desktop framed sheets retain the panel's radius, too.
  await page.setViewportSize({ width: 1280, height: 900 });
  const factor = await page.evaluate(() => (CSS.supports("corner-shape", "squircle") ? 2 : 1));
  expect(await radii(page.locator("#sheet"))).toEqual(Array(4).fill(`${10 * factor}px`));
  const footer = page.locator("#footer");
  const footerBefore = await radii(footer);
  await footer.evaluate((el) => el.classList.add("u-glass"));
  expect(await radii(footer)).toEqual(footerBefore);
});

test("nested brands reset missing radius steps while mode-only boundaries retain their brand", async ({
  page,
}) => {
  const neutral = JSON.parse(readFileSync(new URL("../tokens/brands/neutral.json", import.meta.url), "utf8"));
  const css = [
    createTheme({ ...neutral, name: "radiusouter", radius: { sm: 12, md: 20, lg: 24 } }).css,
    createTheme({ ...neutral, name: "radiusinner", radius: { md: 0 } }).css,
  ].join("\n");
  await openControls(page, {
    body: `<div data-u-brand="radiusouter" id="outer">
      <button class="u-button">Outer</button>
      <div data-u-brand="neutral" id="default"><button class="u-button">Default</button></div>
      <div data-u-brand="radiusinner" id="partial"><button class="u-button">Partial</button></div>
      <div data-u-theme="dark" id="mode"><button class="u-button">Mode only</button></div>
    </div>`,
  });
  await page.addStyleTag({ content: css });
  const scale = (id) =>
    page.locator(id).evaluate((el) => {
      const css = getComputedStyle(el);
      return ["sm", "md", "lg"].map((step) => css.getPropertyValue(`--u-radius-${step}`).trim());
    });
  expect(await scale("#outer")).toEqual(["12px", "20px", "24px"]);
  expect(await scale("#default")).toEqual(["4px", "6px", "10px"]);
  expect(await scale("#partial")).toEqual(["4px", "0px", "10px"]);
  expect(await scale("#mode")).toEqual(["12px", "20px", "24px"]);
  expect(await radii(page.locator("#partial .u-button"))).toEqual(Array(4).fill("0px"));
});

test("choice containers use system corners while native choice artwork stays round", async ({ page }) => {
  await openControls(page, {
    body: `<fieldset class="u-choice-group"><legend>Property type</legend>
      <label><input type="checkbox" /> Condo</label>
      <label><input type="radio" name="type" /> House</label></fieldset>
      <button class="u-button" id="round">Round override</button>`,
  });
  const supported = await page.evaluate(() => CSS.supports("corner-shape", "squircle"));
  expect(await radii(page.locator(".u-choice-group"))).toEqual(Array(4).fill(supported ? "12px" : "6px"));
  if (supported) {
    expect(
      squircle(await page.locator(".u-choice-group").evaluate((el) => getComputedStyle(el).cornerShape)),
    ).toBe("squircle");
    for (const input of await page.locator(".u-choice-group input").all())
      expect(squircle(await input.evaluate((el) => getComputedStyle(el).cornerShape))).toBe("round");
  }
  await page.locator("#round").evaluate((el) => {
    el.style.setProperty("--u-corner-shape", "round");
    el.style.setProperty("--u-corner-scale", "1");
  });
  expect(await radii(page.locator("#round"))).toEqual(Array(4).fill("6px"));
  if (supported)
    expect(squircle(await page.locator("#round").evaluate((el) => getComputedStyle(el).cornerShape))).toBe(
      "round",
    );
});

test("custom surfaces use the exported corner primitive with explicit round and square variants", async ({
  page,
}) => {
  await openControls(page, {
    mount: false,
    body: `<div class="u-corner" id="smooth">Custom surface</div>
      <div class="u-corner u-corner--round" id="rounded">Rounded surface</div>
      <div class="u-corner u-corner--square" id="square">Square surface</div>`,
  });
  const supported = await page.evaluate(() => CSS.supports("corner-shape", "squircle"));
  expect(await radii(page.locator("#smooth"))).toEqual(Array(4).fill(supported ? "12px" : "6px"));
  expect(await radii(page.locator("#rounded"))).toEqual(Array(4).fill("6px"));
  expect(await radii(page.locator("#square"))).toEqual(Array(4).fill("0px"));
  if (supported) {
    expect(squircle(await page.locator("#smooth").evaluate((el) => getComputedStyle(el).cornerShape))).toBe(
      "squircle",
    );
    expect(squircle(await page.locator("#rounded").evaluate((el) => getComputedStyle(el).cornerShape))).toBe(
      "round",
    );
  }
});
