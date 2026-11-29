import { test, expect } from "@playwright/test";
import { tokens } from "../../dist/tokens.js";
import { contrast, parseHex } from "../../build/color.mjs";
import { readPng } from "../support/png.mjs";
import { example, openControls } from "../support/controls.mjs";

// Search field: the clear button appears with text and returns focus; Escape clears; the field and the
// segmented control stay legible on frosted and clear glass over any backdrop.
const input = (page) => page.locator("#search-listings");
const clear = (page) => page.getByRole("button", { name: "Clear search" });

test("the clear button appears with text, clears, tells listeners and returns focus", async ({ page }) => {
  await openControls(page, { body: example("search") });
  await expect(page.locator(".u-search")).toHaveAttribute("data-u-ready", "");
  await expect(clear(page)).toBeHidden();
  await page.evaluate(() => {
    window.__inputs = 0;
    document.getElementById("search-listings").addEventListener("input", () => window.__inputs++);
  });
  await input(page).fill("Lincoln Park");
  await expect(clear(page)).toBeVisible();
  await expect(clear(page)).toBeEnabled();
  await clear(page).click();
  await expect(input(page)).toHaveValue("");
  await expect(input(page)).toBeFocused();
  await expect(clear(page)).toBeHidden();
  expect(await page.evaluate(() => window.__inputs)).toBe(2);
  await page.keyboard.type("60614");
  await page.keyboard.press("Escape");
  await expect(input(page)).toHaveValue("");
  await expect(input(page)).toBeFocused();
});

test("the icon sits at the start and the clear button at the end, in either direction", async ({ page }) => {
  for (const [dir, startIsLeft] of [
    ["ltr", true],
    ["rtl", false],
  ]) {
    await openControls(page, { body: example("search"), html: `lang="en" dir="${dir}"` });
    await input(page).fill("x");
    const field = await input(page).boundingBox();
    const icon = await page.locator(".u-search__icon").boundingBox();
    const button = await clear(page).boundingBox();
    const center = field.x + field.width / 2;
    expect(icon.x < center).toBe(startIsLeft);
    expect(button.x < center).toBe(!startIsLeft);
    // Both sit inside the field's own boundary.
    for (const box of [icon, button]) {
      expect(box.x).toBeGreaterThanOrEqual(field.x);
      expect(box.x + box.width).toBeLessThanOrEqual(field.x + field.width + 0.5);
    }
  }
});

test("the field draws its own focus ring; a coarse pointer gets a 44px clear button", async ({ page }) => {
  await openControls(page, { body: example("search") });
  await input(page).focus();
  await page.keyboard.type("a");
  expect(await input(page).evaluate((el) => getComputedStyle(el).outlineStyle)).toBe("solid");
  const coarse = await page.evaluate(() => matchMedia("(any-pointer: coarse)").matches);
  const box = await clear(page).boundingBox();
  expect(box.height).toBeGreaterThanOrEqual(coarse ? 43.5 : 23.5);
  expect(box.width).toBeGreaterThanOrEqual(coarse ? 43.5 : 23.5);
});

// Glass legibility: the field (and a segmented control) on frosted and clear glass over white and black.
const POLICY = { standard: 4.5, more: 7 };
const glassPage = (material, backdrop) =>
  `<div style="padding:24px;background:${backdrop}"><div class="u-glass" data-u-material="${material}" style="padding:16px">` +
  example("search") +
  example("segmented").split("</fieldset>")[0] +
  "</fieldset></div></div>";

test.describe("legible on glass over a white and a black backdrop", () => {
  for (const brand of ["neutral", "uniform"])
    for (const mode of ["light", "dark"])
      for (const level of ["standard", "more"])
        for (const material of ["frosted", "glass"])
          for (const [name, backdrop] of [
            ["white", "#ffffff"],
            ["black", "#000000"],
          ])
            test(`${brand} ${mode} ${level} ${material} over ${name}`, async ({ page }) => {
              await openControls(page, {
                body: glassPage(material, backdrop),
                html: `lang="en" data-u-brand="${brand}" data-u-theme="${mode}" data-u-contrast="${level}"`,
                stylesheets: ["design.css", "uniform.css"],
              });
              const colors = tokens.themes[brand][mode][level].color;
              const sample = async (locator, fromEnd) => {
                const box = await locator.boundingBox();
                const png = readPng(await locator.screenshot());
                const scale = png.width / box.width;
                return png.pixel(Math.floor((box.width - fromEnd - 4) * scale), Math.floor(png.height / 2));
              };
              // A text-free patch of the empty input, between the placeholder and the end.
              const field = await sample(input(page), 20);
              // Glass carries primary text only: the placeholder is primary on every material.
              const placeholder = "on-surface";
              for (const role of ["on-surface", placeholder])
                expect(
                  contrast(parseHex(colors[role]), field),
                  `${role} on the field`,
                ).toBeGreaterThanOrEqual(POLICY[level]);
              // The rendered placeholder color is the one checked.
              const rendered = await input(page).evaluate(
                (el) => getComputedStyle(el, "::placeholder").color,
              );
              expect(rendered).toBe(
                await page.evaluate((role) => {
                  const probe = document.createElement("i");
                  probe.style.color = `var(--u-color-${role})`;
                  document.querySelector(".u-glass").append(probe);
                  return getComputedStyle(probe).color;
                }, placeholder),
              );
              // An unselected segment's words are primary text on the glass.
              const segment = await sample(page.locator(".u-segmented__label").nth(2), 4);
              expect(contrast(parseHex(colors["on-surface"]), segment)).toBeGreaterThanOrEqual(POLICY[level]);
              // The track's edge stands out from the glass at the 3:1 non-text minimum.
              const edge = (
                await page
                  .locator(".u-segmented__track")
                  .evaluate((el) => getComputedStyle(el).borderTopColor)
              )
                .match(/[\d.]+/g)
                .slice(0, 3)
                .map((c) => Number(c) / 255);
              expect(contrast(edge, segment)).toBeGreaterThanOrEqual(3);
            });
});
