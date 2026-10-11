import { test, expect } from "@playwright/test";
import { tokens } from "../dist/tokens.js";
import { contrast, parseHex } from "../build/color.mjs";
import { readPng } from "./support/png.mjs";

// The glass material (u-glass): legible over any backdrop at the solved tint, and an opaque surface
// wherever translucency is not available or not wanted (no backdrop-filter, forced colors, print).
const SUPPORTS = "@supports ((-webkit-backdrop-filter: blur(1px)) or (backdrop-filter: blur(1px)))";
const role = (brand, mode, name) => parseHex(tokens.themes[brand][mode].standard.color[name]);
const parse = (css) => css.match(/[\d.]+/g).map(Number);
const channels = (css) =>
  parse(css)
    .slice(0, 3)
    .map((c) => c / 255);
const alphaOf = (css) => (parse(css).length > 3 ? parse(css)[3] : 1);

const fixture = ({ root = "", glass = "", backdrop = "" }) =>
  `<!doctype html><html${root}><head><meta name="viewport" content="width=device-width, initial-scale=1" /><link rel="stylesheet" href="/dist/design.css" />` +
  `<link rel="stylesheet" href="/dist/uniform.css" />` +
  `<style>body{margin:0}.back{padding:24px;background:${backdrop || "#808080"}}` +
  `.card{padding:24px;min-height:96px}</style></head>` +
  `<body class="u-root"><div class="back"><div class="u-glass card"${glass} id="card">` +
  `<p id="text">Primary text</p></div></div></body></html>`;

const open = async (page, options) => {
  await page.goto("/dist/vars.css"); // any same-origin file; the page content is set below
  await page.setContent(fixture(options), { waitUntil: "load" });
};
const style = (page) =>
  page.evaluate(() => {
    const css = getComputedStyle(document.getElementById("card"));
    return {
      background: css.backgroundColor,
      image: css.backgroundImage,
      filter: css.backdropFilter || css.webkitBackdropFilter || "none",
      radius: css.borderTopLeftRadius,
      outline: css.outlineStyle,
    };
  });

test.describe("legibility over a white and a black backdrop", () => {
  for (const brand of ["neutral", "uniform"])
    for (const mode of ["light", "dark"])
      for (const [material, texts] of [
        ["frosted", ["on-surface", "on-surface-muted"]],
        ["glass", ["on-surface"]],
      ])
        for (const [name, backdrop] of [
          ["white", "#ffffff"],
          ["black", "#000000"],
        ])
          test(`${brand} ${mode} ${material} over ${name}`, async ({ page }) => {
            await open(page, {
              root: ` data-u-brand="${brand}" data-u-theme="${mode}"`,
              glass: ` data-u-material="${material}"`,
              backdrop,
            });
            const box = await page.locator("#card").boundingBox();
            // A text-free patch of the rendered glass, away from the rim.
            const clip = { x: box.x + box.width - 40, y: box.y + box.height - 40, width: 24, height: 24 };
            const png = readPng(await page.screenshot({ clip }));
            const pixel = png.pixel(Math.floor(png.width / 2), Math.floor(png.height / 2));
            for (const text of texts) {
              const ratio = contrast(role(brand, mode, text), pixel);
              expect(ratio, `${text} on the rendered ${material}`).toBeGreaterThanOrEqual(4.5);
            }
          });
});

test("the rendered tint really is translucent: the same glass differs over white and over black", async ({
  page,
}) => {
  const sample = async (backdrop) => {
    await open(page, { root: ' data-u-theme="light"', backdrop });
    const box = await page.locator("#card").boundingBox();
    const clip = { x: box.x + box.width - 40, y: box.y + box.height - 40, width: 24, height: 24 };
    const png = readPng(await page.screenshot({ clip }));
    return png.pixel(Math.floor(png.width / 2), Math.floor(png.height / 2));
  };
  const [overWhite, overBlack] = [await sample("#ffffff"), await sample("#000000")];
  expect(overWhite.join()).not.toBe(overBlack.join());
});

test("the radius comes from the radius scale", async ({ page }) => {
  await open(page, {});
  expect((await style(page)).radius).toBe(`${tokens.radius.lg}`);
});

test("it is translucent where backdrop blur exists", async ({ page }) => {
  await open(page, {});
  const rendered = await style(page);
  expect(alphaOf(rendered.background)).toBeLessThan(1);
  expect(rendered.filter).toContain("blur");
  expect(rendered.image).toContain("linear-gradient");
});

test("without backdrop-filter support it falls back to the opaque surface at AA contrast", async ({
  page,
}) => {
  await page.route("**/dist/design.css", async (route) => {
    const response = await route.fetch();
    const css = await response.text();
    expect(css).toContain(SUPPORTS);
    await route.fulfill({ response, body: css.replace(SUPPORTS, "@supports (not-a-property: none)") });
  });
  for (const mode of ["light", "dark"]) {
    await open(page, { root: ` data-u-theme="${mode}"` });
    const rendered = await style(page);
    expect(alphaOf(rendered.background)).toBe(1);
    expect(rendered.filter).toBe("none");
    expect(rendered.image).toBe("none");
    const surface = channels(rendered.background);
    for (const text of ["on-surface", "on-surface-muted"])
      expect(contrast(role("neutral", mode, text), surface)).toBeGreaterThanOrEqual(4.5);
  }
});

test("solid material and expanded or dragged surfaces are opaque", async ({ page }) => {
  for (const attrs of [' data-u-material="solid"', ' data-u-state="expanded"', ' data-u-state="dragging"']) {
    await open(page, { glass: attrs });
    const rendered = await style(page);
    expect(alphaOf(rendered.background), attrs).toBe(1);
    expect(rendered.filter, attrs).toBe("none");
  }
  await open(page, { glass: ' data-u-material="glass" data-u-state="expanded"' });
  expect(alphaOf((await style(page)).background)).toBe(1);
});

test("forced colors render solid with an outline", async ({ page }) => {
  await open(page, {});
  await page.emulateMedia({ forcedColors: "active" });
  const rendered = await style(page);
  expect(alphaOf(rendered.background)).toBe(1);
  expect(rendered.filter).toBe("none");
  expect(rendered.image).toBe("none");
  expect(rendered.outline).toBe("solid");
});

test("print renders solid", async ({ page }) => {
  await open(page, {});
  await page.emulateMedia({ media: "print" });
  const rendered = await style(page);
  expect(alphaOf(rendered.background)).toBe(1);
  expect(rendered.filter).toBe("none");
  expect(rendered.image).toBe("none");
});
