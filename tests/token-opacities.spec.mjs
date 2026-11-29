import { test, expect } from "@playwright/test";
import { tokens } from "../dist/tokens.js";
import { contrast, parseHex } from "../build/color.mjs";
import { readPng } from "./support/png.mjs";

// Translucent and indicator colors come from tokens: the dialog scrim reads its opacity token, the slider
// track is the registered track role at 3:1 or better, a map marker's preview is a state treatment rather
// than a focus-like ring, and the cluster halo reads its width and opacity tokens.
const fixture = (body, root = "") =>
  `<!doctype html><html${root}><head><meta name="viewport" content="width=device-width, initial-scale=1" />` +
  `<link rel="stylesheet" href="/dist/design.css" />` +
  `<link rel="stylesheet" href="/dist/widgets.css" /><link rel="stylesheet" href="/dist/map.css" />` +
  `<style>body{margin:0;padding:24px}#slider{--u-slider-progress:0%;width:320px}</style></head>` +
  `<body class="u-root">${body}</body></html>`;
const open = async (page, body, root) => {
  await page.goto("/dist/vars.css"); // any same-origin file: the page content is set below
  await page.setContent(fixture(body, root), { waitUntil: "load" });
};
const alpha = (css) => {
  const parts = css.match(/[\d.]+/g).map(Number);
  return parts.length > 3 ? parts.at(-1) : 1;
};

test("the dialog scrim is the scrim color at the modal scrim opacity", async ({ page }) => {
  await open(page, `<dialog class="u-dialog" id="d"><p>Dialog</p></dialog>`);
  await page.evaluate(() => document.getElementById("d").showModal());
  const backdrop = await page.evaluate(
    () => getComputedStyle(document.getElementById("d"), "::backdrop").backgroundColor,
  );
  expect(alpha(backdrop)).toBeCloseTo(tokens.scrim["opacity-modal"], 2);
});

for (const mode of ["light", "dark"])
  for (const level of ["standard", "more"])
    test(`the slider track holds the non-text policy on the surface (${mode}, ${level})`, async ({
      page,
    }) => {
      await open(
        page,
        `<input class="u-slider" id="slider" type="range" min="0" max="100" value="0" aria-label="Range" />`,
        ` data-u-theme="${mode}" data-u-contrast="${level}"`,
      );
      const box = await page.locator("#slider").boundingBox();
      // A column past the 24px thumb: its most distinct pixel is the unfilled track.
      const clip = { x: box.x + 60, y: box.y, width: 1, height: box.height };
      const png = readPng(await page.screenshot({ clip }));
      const surface = parseHex(tokens.themes.neutral[mode][level].color.surface);
      let pixel = surface;
      for (let y = 0; y < png.height; y++) {
        const candidate = png.pixel(0, y);
        if (contrast(candidate, surface) > contrast(pixel, surface)) pixel = candidate;
      }
      const color = tokens.themes.neutral[mode][level].color;
      const need = level === "more" ? 4.5 : 3;
      expect(contrast(pixel, parseHex(color.surface))).toBeGreaterThanOrEqual(need);
      expect(contrast(parseHex(color.track), parseHex(color.surface))).toBeGreaterThanOrEqual(need);
    });

test("a previewed map marker takes a state treatment, never a focus-like ring", async ({ page }) => {
  await open(
    page,
    `<button type="button" class="u-map-marker" id="plain">$1</button>` +
      `<button type="button" class="u-map-marker" id="preview" data-u-preview="true">$2</button>` +
      `<button type="button" class="u-map-marker u-map-marker--cluster" id="cluster">3</button>`,
  );
  const style = (id) =>
    page.evaluate((id) => {
      const css = getComputedStyle(document.getElementById(id));
      return {
        outline: css.outlineStyle,
        outlineWidth: css.outlineWidth,
        outlineColor: css.outlineColor,
        border: css.borderTopColor,
        image: css.backgroundImage,
        shadow: css.boxShadow,
        onSurface: css.getPropertyValue("--u-color-on-surface").trim(),
      };
    }, id);
  const [plain, preview] = [await style("plain"), await style("preview")];
  expect(preview.outline).toBe("none");
  expect(preview.border).not.toBe(plain.border);
  expect(preview.image).toContain("gradient");
  expect(preview.shadow).not.toBe(plain.shadow);
  // Keyboard focus is still the only ring.
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  const focused = await style("preview");
  if (await page.evaluate(() => document.activeElement.id === "preview")) {
    expect(focused.outline).toBe("solid");
    expect(focused.outlineColor).not.toBe(preview.border);
  }
  const cluster = await style("cluster");
  expect(cluster.outlineWidth).toBe(`${tokens.halo.width}`.replace(/^(\d+)$/, "$1px"));
  expect(alpha(cluster.outlineColor)).toBeCloseTo(tokens.halo.opacity, 2);
});
