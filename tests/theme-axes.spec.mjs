import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { tokens } from "../dist/tokens.js";
import { SITE, tabKey } from "./support/browser.mjs";

// The brand, mode and contrast axes: data-u-brand, data-u-theme and data-u-contrast switch the roles for
// an element and everything inside it, prefers-color-scheme and prefers-contrast are followed by default,
// and the docs Playground stays readable in forced colors and with more contrast.
const ROLES = ["surface", "on-surface", "on-surface-muted", "primary", "link", "brand", "focus", "border"];
const expected = (brand, mode, level) =>
  Object.fromEntries(ROLES.map((r) => [r, tokens.themes[brand][mode][level].color[r]]));
const toHex = (value) => {
  const m = value.match(/^#([0-9a-f]{6})$/i) || [];
  return m[0]?.toLowerCase() ?? value;
};
const fixture = (attrs) =>
  `<!doctype html><html${attrs.root || ""}><head><link rel="stylesheet" href="/dist/design.css" />` +
  `<link rel="stylesheet" href="/dist/uniform.css" /></head><body class="u-root"${attrs.body || ""}>` +
  `<p id="page">Page</p><section id="region"${attrs.region || ""}><p id="inner">Inner</p>` +
  `<div class="u-root" id="nested">Nested</div></section></body></html>`;
const roles = (p, id) =>
  p.evaluate(
    ([id, names]) => {
      const style = getComputedStyle(document.getElementById(id));
      return Object.fromEntries(names.map((n) => [n, style.getPropertyValue(`--u-color-${n}`).trim()]));
    },
    [id, ROLES],
  );
const open = async (p, attrs) => {
  await p.goto("/dist/vars.css"); // any same-origin file: the page content is set below
  await p.setContent(fixture(attrs), { waitUntil: "load" });
};
const normalize = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, toHex(v)]));

test("the default is the neutral brand in the device's mode", async ({ page: p }) => {
  await open(p, {});
  expect(normalize(await roles(p, "inner"))).toEqual(expected("neutral", "light", "standard"));
  await p.emulateMedia({ colorScheme: "dark" });
  expect(normalize(await roles(p, "inner"))).toEqual(expected("neutral", "dark", "standard"));
});

test("data-u-brand switches the brand roles on html or any element; its own value wins", async ({
  page: p,
}) => {
  await open(p, { root: ' data-u-brand="uniform"', region: ' data-u-brand="neutral"' });
  expect(normalize(await roles(p, "page"))).toEqual(expected("uniform", "light", "standard"));
  expect(normalize(await roles(p, "inner"))).toEqual(expected("neutral", "light", "standard"));
  await p.evaluate(() => (document.getElementById("region").dataset.uBrand = "uniform"));
  expect(normalize(await roles(p, "inner"))).toEqual(expected("uniform", "light", "standard"));
  // Meaning roles keep their meaning in every brand: focus is never the brand color.
  const page = normalize(await roles(p, "page"));
  expect(page.focus).not.toBe(page.brand);
  expect(page.focus).not.toBe(page.primary);
});

test("data-u-contrast=more switches to the more-contrast roles for its subtree", async ({ page: p }) => {
  await open(p, { region: ' data-u-contrast="more"' });
  expect(normalize(await roles(p, "page"))).toEqual(expected("neutral", "light", "standard"));
  expect(normalize(await roles(p, "inner"))).toEqual(expected("neutral", "light", "more"));
  expect(normalize(await roles(p, "nested"))).toEqual(expected("neutral", "light", "more"));
});

test("brand, mode and contrast combine on one region", async ({ page: p }) => {
  await open(p, {
    root: ' data-u-brand="uniform"',
    region: ' data-u-theme="dark" data-u-contrast="more"',
  });
  expect(normalize(await roles(p, "inner"))).toEqual(expected("uniform", "dark", "more"));
  expect(normalize(await roles(p, "nested"))).toEqual(expected("uniform", "dark", "more"));
  expect(normalize(await roles(p, "page"))).toEqual(expected("uniform", "light", "standard"));
});

test("prefers-contrast: more is followed in both modes, and a forced theme keeps it", async ({ page: p }) => {
  await p.emulateMedia({ contrast: "more" });
  await open(p, { region: ' data-u-theme="dark"' });
  expect(await p.evaluate(() => matchMedia("(prefers-contrast: more)").matches)).toBe(true);
  expect(normalize(await roles(p, "page"))).toEqual(expected("neutral", "light", "more"));
  expect(normalize(await roles(p, "inner"))).toEqual(expected("neutral", "dark", "more"));
});

test("status markers carry a shape and a glyph as well as a hue", async ({ page: p }) => {
  await p.goto("/dist/vars.css");
  await p.setContent(
    `<!doctype html><html><head><link rel="stylesheet" href="/dist/design.css" /></head><body class="u-root">` +
      ["success", "warning", "danger", "info"]
        .map(
          (s) =>
            `<p><span id="${s}" class="u-status" data-u-status="${s}" aria-hidden="true"></span> ${s}</p>`,
        )
        .join("") +
      `</body></html>`,
    { waitUntil: "load" },
  );
  const marks = await p.evaluate(() =>
    ["success", "warning", "danger", "info"].map((s) => {
      const el = document.getElementById(s);
      const style = getComputedStyle(el);
      return {
        glyph: getComputedStyle(el, "::before").content,
        shape: `${style.borderRadius} ${style.clipPath}`,
        fill: style.backgroundColor,
      };
    }),
  );
  expect(marks.map((m) => m.glyph)).toEqual(['"✓"', '"!"', '"×"', '"i"']);
  expect(new Set(marks.map((m) => m.shape)).size).toBe(4);
  expect(new Set(marks.map((m) => m.fill)).size).toBe(4);
  // Forced colors swap the hues for system colors; the four shapes and the glyphs stay visible.
  await p.emulateMedia({ forcedColors: "active" });
  if (await p.evaluate(() => matchMedia("(forced-colors: active)").matches)) {
    const forced = await p.evaluate(() =>
      ["success", "warning", "danger", "info"].map((s) => {
        const el = document.getElementById(s);
        const style = getComputedStyle(el);
        return {
          glyph: getComputedStyle(el, "::before").content,
          shape: `${style.borderRadius} ${style.clipPath}`,
          fill: style.backgroundColor,
          color: style.color,
          page: getComputedStyle(document.body).backgroundColor,
        };
      }),
    );
    expect(new Set(forced.map((m) => m.shape)).size).toBe(4);
    expect(forced.map((m) => m.shape)).toEqual(marks.map((m) => m.shape));
    for (const mark of forced) {
      expect(mark.glyph).not.toBe("none");
      // The shape is filled in a color that differs from the page, and the glyph differs from the fill.
      expect(mark.fill).not.toBe(mark.page);
      expect(mark.fill).not.toMatch(/rgba\(\d+, \d+, \d+, 0\)|transparent/);
      expect(mark.color).not.toBe(mark.fill);
    }
  }
});

// Relative luminance contrast of two computed rgb() colors.
const contrastOf = (a, b) => {
  const lum = (c) => {
    const [r, g, bl] = c
      .match(/[\d.]+/g)
      .slice(0, 3)
      .map((x) => Number(x) / 255)
      .map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

const PLAYGROUND = SITE + "/playground/";

test("more contrast keeps the Playground's text, borders and focus above the stronger policy", async ({
  page,
  browserName,
}) => {
  await page.emulateMedia({ contrast: "more" });
  await page.goto(PLAYGROUND);
  const facts = await page.evaluate(() => {
    const root = getComputedStyle(document.body);
    const muted = document.querySelector(".u-meta, .u-hint, .u-eyebrow");
    const field = document.querySelector(".u-field select, .u-field input");
    return {
      bg: root.backgroundColor,
      text: root.color,
      muted: muted && getComputedStyle(muted).color,
      border: field && getComputedStyle(field).borderTopColor,
      fieldBg: field && getComputedStyle(field).backgroundColor,
    };
  });
  expect(contrastOf(facts.text, facts.bg)).toBeGreaterThanOrEqual(7);
  expect(contrastOf(facts.muted, facts.bg)).toBeGreaterThanOrEqual(7);
  expect(contrastOf(facts.border, facts.bg)).toBeGreaterThanOrEqual(3);
  await page.keyboard.press(tabKey(browserName));
  await page.keyboard.press(tabKey(browserName));
  const focus = await page.evaluate(() => {
    const el = document.activeElement;
    const style = getComputedStyle(el);
    return { style: style.outlineStyle, width: parseFloat(style.outlineWidth), color: style.outlineColor };
  });
  expect(focus.style).not.toBe("none");
  expect(focus.width).toBeGreaterThanOrEqual(2);
  expect(contrastOf(focus.color, facts.bg)).toBeGreaterThanOrEqual(4.5);
});

test("forced colors keep the Playground's text, borders and focus visible", async ({ page, browserName }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await page.goto(PLAYGROUND);
  const active = await page.evaluate(() => matchMedia("(forced-colors: active)").matches);
  test.skip(!active, `${browserName} does not emulate forced colors`);
  const facts = await page.evaluate(() => {
    const field = document.querySelector(".u-field select, .u-field input");
    const style = getComputedStyle(field);
    const body = getComputedStyle(document.body);
    return {
      text: body.color,
      bg: body.backgroundColor,
      borderStyle: style.borderTopStyle,
      borderWidth: parseFloat(style.borderTopWidth),
    };
  });
  expect(facts.text).not.toBe(facts.bg);
  expect(facts.borderStyle).not.toBe("none");
  expect(facts.borderWidth).toBeGreaterThan(0);
  await page.keyboard.press(tabKey(browserName));
  await page.keyboard.press(tabKey(browserName));
  const focus = await page.evaluate(() => {
    const style = getComputedStyle(document.activeElement);
    return { style: style.outlineStyle, width: parseFloat(style.outlineWidth) };
  });
  expect(focus.style).not.toBe("none");
  expect(focus.width).toBeGreaterThanOrEqual(2);
});

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];
// The docs page renders every component example inline, and the Playground adds the app shell. The axes
// are switched on the page's own <html>; frames keep their own settings and are audited by site.spec.mjs.
for (const [name, path] of [
  ["Docs examples", "/"],
  ["Playground shell", "/playground/"],
])
  for (const brand of ["neutral", "uniform"])
    for (const mode of ["light", "dark"])
      test(`${name}: zero axe violations with the ${brand} brand in ${mode} mode`, async ({ page }) => {
        await page.goto(SITE + path);
        await page.evaluate(
          ([brand, mode]) => {
            document.documentElement.dataset.uBrand = brand;
            document.documentElement.dataset.uTheme = mode;
          },
          [brand, mode],
        );
        // Colors fade between themes (state transitions); audit the settled colors, not a mid-fade blend.
        await page.evaluate(() =>
          Promise.all(
            document
              .getAnimations()
              .filter((a) => a instanceof CSSTransition)
              .map((a) => a.finished.catch(() => {})),
          ),
        );
        const result = await new AxeBuilder({ page })
          .setLegacyMode()
          .withTags(TAGS)
          .exclude("iframe")
          .analyze();
        expect(
          result.violations.map(
            (v) => `${v.id}: ${v.nodes.map((n) => `${n.target.join(" ")} ${n.failureSummary}`).join(" | ")}`,
          ),
        ).toEqual([]);
      });
