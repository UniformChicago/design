import { test, expect } from "@playwright/test";
import { tokens } from "../dist/tokens.js";
import { contrast, parseHex } from "../build/color.mjs";
import { readPng } from "./support/png.mjs";
import { fileURLToPath } from "node:url";
import { loadSources, resolveTheme } from "../build/theme.mjs";
import { example, openControls } from "./support/controls.mjs";

// The glass material (u-glass): legible over any backdrop at the solved tint, and an opaque surface
// wherever translucency is not available or not wanted (no backdrop-filter, forced colors, print).
const SUPPORTS = "@supports ((-webkit-backdrop-filter: blur(1px)) or (backdrop-filter: blur(1px)))";
const POLICY = { standard: 4.5, more: 7 };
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
      for (const level of ["standard", "more"])
        for (const [material, texts] of [
          ["frosted", ["on-surface"]],
          ["glass", ["on-surface"]],
        ])
          for (const [name, backdrop] of [
            ["white", "#ffffff"],
            ["black", "#000000"],
          ])
            test(`${brand} ${mode} ${level} ${material} over ${name}`, async ({ page }) => {
              await open(page, {
                root: ` data-u-brand="${brand}" data-u-theme="${mode}" data-u-contrast="${level}"`,
                glass: ` data-u-material="${material}"`,
                backdrop,
              });
              const box = await page.locator("#card").boundingBox();
              // A text-free patch of the rendered glass, away from the rim.
              const clip = { x: box.x + box.width - 40, y: box.y + box.height - 40, width: 24, height: 24 };
              const png = readPng(await page.screenshot({ clip }));
              const pixel = png.pixel(Math.floor(png.width / 2), Math.floor(png.height / 2));
              for (const text of texts) {
                const color = parseHex(tokens.themes[brand][mode][level].color[text]);
                expect(contrast(color, pixel), `${text} on the rendered ${material}`).toBeGreaterThanOrEqual(
                  POLICY[level],
                );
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
  const scale = await page
    .locator("#card")
    .evaluate((node) => Number(getComputedStyle(node).getPropertyValue("--u-corner-scale")));
  expect(parseFloat((await style(page)).radius)).toBeCloseTo(parseFloat(tokens.radius.lg) * scale, 2);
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

// The shell header is the frosted material: primary text legible over any backdrop at the
// standard and the more-contrast policy, and opaque wherever glass is.
const header = ({ root = "", backdrop = "#808080" }) =>
  `<!doctype html><html${root}><head><meta name="viewport" content="width=device-width, initial-scale=1" />` +
  `<link rel="stylesheet" href="/dist/design.css" /><link rel="stylesheet" href="/dist/uniform.css" />` +
  `<style>body{margin:0}.back{background:${backdrop};min-height:400px}</style></head>` +
  `<body class="u-root"><div class="back"><header class="u-shell-header" id="bar"><span>Title</span>` +
  `</header></div></body></html>`;
const openHeader = async (page, options) => {
  await page.goto("/dist/vars.css"); // any same-origin file; the page content is set below
  await page.setContent(header(options), { waitUntil: "load" });
};
const headerStyle = (page) =>
  page.evaluate(() => {
    const css = getComputedStyle(document.getElementById("bar"));
    return {
      background: css.backgroundColor,
      image: css.backgroundImage,
      filter: css.backdropFilter || css.webkitBackdropFilter || "none",
    };
  });

test.describe("shell header legibility over a white and a black backdrop", () => {
  for (const brand of ["neutral", "uniform"])
    for (const mode of ["light", "dark"])
      for (const level of ["standard", "more"])
        for (const [name, backdrop] of [
          ["white", "#ffffff"],
          ["black", "#000000"],
        ])
          test(`${brand} ${mode} ${level} over ${name}`, async ({ page }) => {
            await openHeader(page, {
              root: ` data-u-brand="${brand}" data-u-theme="${mode}" data-u-contrast="${level}"`,
              backdrop,
            });
            expect((await headerStyle(page)).filter).toContain("blur");
            const box = await page.locator("#bar").boundingBox();
            // A text-free patch of the rendered header, away from the border.
            const clip = { x: box.x + box.width - 40, y: box.y + 16, width: 24, height: 24 };
            const png = readPng(await page.screenshot({ clip }));
            const pixel = png.pixel(Math.floor(png.width / 2), Math.floor(png.height / 2));
            for (const text of ["on-surface"]) {
              const color = parseHex(tokens.themes[brand][mode][level].color[text]);
              expect(contrast(color, pixel), `${text} on the rendered header`).toBeGreaterThanOrEqual(
                POLICY[level],
              );
            }
          });
});

test("the shell header reads the glass tint, sheen and blur", async ({ page }) => {
  await openHeader(page, { root: ' data-u-theme="light"' });
  const rendered = await headerStyle(page);
  const glass = await page.evaluate(() => {
    const css = getComputedStyle(document.getElementById("bar"));
    return {
      alpha: css.getPropertyValue("--u-glass-tint-alpha-frosted").trim(),
      blur: css.getPropertyValue("--u-glass-blur").trim(),
    };
  });
  expect(alphaOf(rendered.background)).toBeCloseTo(Number(glass.alpha), 2);
  expect(rendered.image).toContain("linear-gradient");
  expect(rendered.filter).toContain(`blur(${glass.blur})`);
});

test("the shell header is opaque without backdrop-filter, in forced colors and in print", async ({
  page,
}) => {
  await page.route("**/dist/design.css", async (route) => {
    const response = await route.fetch();
    const css = await response.text();
    await route.fulfill({ response, body: css.replaceAll(SUPPORTS, "@supports (not-a-property: none)") });
  });
  await openHeader(page, {});
  let rendered = await headerStyle(page);
  expect(alphaOf(rendered.background)).toBe(1);
  expect(rendered.filter).toBe("none");
  await page.unroute("**/dist/design.css");
  for (const media of [{ forcedColors: "active" }, { media: "print" }]) {
    await openHeader(page, {});
    await page.emulateMedia(media);
    rendered = await headerStyle(page);
    expect(alphaOf(rendered.background), JSON.stringify(media)).toBe(1);
    expect(rendered.filter, JSON.stringify(media)).toBe("none");
    expect(rendered.image, JSON.stringify(media)).toBe("none");
    await page.emulateMedia({ forcedColors: "none", media: "screen" });
  }
});

// Both materials carry primary text only, so they take one solved tint; they differ by blur.
const sources = loadSources(fileURLToPath(new URL("..", import.meta.url)));
const solvedTheme = resolveTheme(sources);
const hex = (rgb) =>
  "#" +
  rgb
    .map((c) =>
      Math.round(c * 255)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("");

test("glass carries primary text only: no material allows muted or accent text", () => {
  for (const [key, roles] of Object.entries(sources.system.glass.materials))
    if (!key.startsWith("$")) expect(roles).toEqual(["color.on-surface"]);
});

test.describe("the rendered tints are the solver's output", () => {
  for (const brand of ["neutral", "uniform"])
    for (const mode of ["light", "dark"])
      for (const level of ["standard", "more"])
        test(`${brand} ${mode} ${level}`, async ({ page }) => {
          const solved = solvedTheme.combos[brand][mode][level].__glass;
          for (const material of ["frosted", "glass"]) {
            await open(page, {
              root: ` data-u-brand="${brand}" data-u-theme="${mode}" data-u-contrast="${level}"`,
              glass: ` data-u-material="${material}"`,
            });
            const rendered = await style(page);
            expect(alphaOf(rendered.background), `${material} opacity`).toBeCloseTo(solved[material], 2);
            // The tint color the surface mixes (a color-mix result may serialize as color(srgb …)).
            const tint = await page.evaluate(() => {
              const probe = document.createElement("i");
              probe.style.color = "var(--u-glass-tint)";
              document.getElementById("card").append(probe);
              return getComputedStyle(probe).color;
            });
            expect(hex(channels(tint)), `${material} tint`).toBe(hex(solved.tint.rgb));
            // The sheen lies over the fill in light mode and on the rim only in dark mode.
            const sheen = rendered.image
              .match(/rgba?\(([^)]*)\)/)[1]
              .split(/[\s,/]+/)
              .filter(Boolean);
            expect(Number(sheen[3] ?? 1), `${material} fill sheen`).toBeCloseTo(solved.fill, 2);
          }
          expect(solved.frosted).toBe(solved.glass);
        });
});

test("frosted blurs by --u-glass-blur and glass by two fifths of it", async ({ page }) => {
  await open(page, {});
  expect((await style(page)).filter).toContain("blur(20px)");
  await open(page, { glass: ' data-u-material="glass"' });
  expect((await style(page)).filter).toContain("blur(8px)");
});

// No text on a translucent surface is drawn in the muted color: every text-bearing element, placeholder
// and track edge on frosted, glass and the shell header (disabled controls are exempt from contrast).
test.describe("no muted color on glass", () => {
  for (const mode of ["light", "dark"])
    for (const material of ["frosted", "glass"])
      test(`${mode} ${material}`, async ({ page }) => {
        await openControls(page, {
          body:
            `<header class="u-shell-header"><span>Title</span><a href="#">Link</a></header>` +
            `<div class="u-glass" data-u-material="${material}"><p>Text</p>` +
            example("search") +
            example("segmented") +
            `</div>`,
          html: `lang="en" data-u-theme="${mode}"`,
          stylesheets: ["design.css"],
        });
        const found = await page.evaluate(() => {
          const probe = document.createElement("i");
          probe.style.color = "var(--u-color-on-surface-muted)";
          document.body.append(probe);
          const muted = getComputedStyle(probe).color;
          const out = [];
          for (const host of document.querySelectorAll(".u-glass, .u-shell-header"))
            for (const el of [host, ...host.querySelectorAll("*")]) {
              if (el.matches(":disabled, :disabled + *, [aria-disabled='true']")) continue;
              const css = getComputedStyle(el);
              const hasText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
              if ((hasText || el.matches("svg, svg *")) && css.color === muted)
                out.push(`${el.className} color`);
              if (el.matches("input") && getComputedStyle(el, "::placeholder").color === muted)
                out.push(`${el.className} placeholder`);
              if (el.matches(".u-segmented__track") && css.borderTopColor === muted) out.push("track edge");
            }
          return out;
        });
        expect(found).toEqual([]);
      });
});
