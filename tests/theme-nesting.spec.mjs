import { test, expect } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { tokens } from "../dist/tokens.js";
import { loadSources, resolveTheme } from "../build/theme.mjs";
import { tokenTable } from "../build/tokens-out.mjs";

// Nested axes: the nearest ancestor that sets the brand, the mode or the contrast level wins, in either
// nesting order and whatever order the stylesheets load in, and an element's own value still wins.
const ROOT = fileURLToPath(new URL("..", import.meta.url));
const ROLES = ["surface", "on-surface", "on-surface-muted", "primary", "link", "focus"];
const expected = (brand, mode, level) =>
  Object.fromEntries(ROLES.map((r) => [r, tokens.themes[brand][mode][level].color[r]]));
const roles = (p, id) =>
  p.evaluate(
    ([id, names]) => {
      const style = getComputedStyle(document.getElementById(id));
      return Object.fromEntries(
        names.map((n) => [n, style.getPropertyValue(`--u-color-${n}`).trim().toLowerCase()]),
      );
    },
    [id, ROLES],
  );

// An adopter brand made by scripts/brand.mjs, loaded after uniform.css.
const ADOPTER = "tests/fixtures/brands/butter.json";
const adopterCss = execFileSync(process.execPath, ["scripts/brand.mjs", ADOPTER], {
  cwd: ROOT,
  encoding: "utf8",
  stdio: ["ignore", "pipe", "ignore"],
});
const adopterTable = (() => {
  const sources = loadSources(ROOT, { extraBrands: [`${ROOT}${ADOPTER}`] });
  return tokenTable(sources, resolveTheme(sources));
})();
const adopter = (mode, level) =>
  Object.fromEntries(
    ROLES.map((r) => [r, adopterTable[`color.${r}`].values.butter[mode][level].css.toLowerCase()]),
  );
const want = (brand, mode, level = "standard") =>
  brand === "butter" ? adopter(mode, level) : expected(brand, mode, level);

const open = async (p, body) => {
  await p.route("**/adopter-brand.css", (route) =>
    route.fulfill({ contentType: "text/css", body: adopterCss }),
  );
  await p.goto("/dist/vars.css"); // any same-origin file: the page content is set below
  await p.setContent(
    `<!doctype html><html><head><link rel="stylesheet" href="/dist/design.css" />` +
      `<link rel="stylesheet" href="/dist/uniform.css" /><link rel="stylesheet" href="/adopter-brand.css" />` +
      `</head><body class="u-root">${body}</body></html>`,
    { waitUntil: "load" },
  );
};

// The elements that re-evaluate the roles, placed inside the innermost setting.
const probes = `<div class="u-root" id="root">Root</div><p id="plain">Plain</p>`;

for (const [outer, inner] of [
  ["light", "dark"],
  ["dark", "light"],
])
  for (const device of ["light", "dark"])
    test(`mode: ${outer} > ${inner} gives ${inner} on a ${device} device`, async ({ page: p }) => {
      await p.emulateMedia({ colorScheme: device });
      await open(
        p,
        `<div data-u-theme="${outer}"><div data-u-theme="${inner}" id="inner">${probes}` +
          `<div data-u-brand="uniform" id="brand"><p id="brand-text">Brand</p></div>` +
          `<div data-u-contrast="more" id="more"><p id="more-text">More</p></div>` +
          `<div data-u-theme="${outer}" id="own">Own</div></div></div>`,
      );
      for (const id of ["inner", "root", "plain"])
        expect(await roles(p, id), id).toEqual(want("neutral", inner));
      for (const id of ["brand", "brand-text"])
        expect(await roles(p, id), id).toEqual(want("uniform", inner));
      for (const id of ["more", "more-text"])
        expect(await roles(p, id), id).toEqual(want("neutral", inner, "more"));
      // An element's own value wins over the nearest ancestor's.
      expect(await roles(p, "own")).toEqual(want("neutral", outer));
    });

for (const [outer, inner] of [
  ["uniform", "neutral"],
  ["neutral", "uniform"],
  ["uniform", "butter"],
  ["butter", "uniform"],
  ["butter", "neutral"],
  ["neutral", "butter"],
])
  test(`brand: ${outer} > ${inner} gives ${inner}`, async ({ page: p }) => {
    await open(
      p,
      `<div data-u-brand="${outer}"><div data-u-brand="${inner}" id="inner">${probes}` +
        `<div data-u-theme="dark" id="dark"><p id="dark-text">Dark</p></div>` +
        `<div data-u-contrast="more" id="more"><p id="more-text">More</p></div>` +
        `<div data-u-brand="${outer}" id="own">Own</div></div></div>`,
    );
    for (const id of ["inner", "root", "plain"]) expect(await roles(p, id), id).toEqual(want(inner, "light"));
    for (const id of ["dark", "dark-text"]) expect(await roles(p, id), id).toEqual(want(inner, "dark"));
    for (const id of ["more", "more-text"])
      expect(await roles(p, id), id).toEqual(want(inner, "light", "more"));
    expect(await roles(p, "own")).toEqual(want(outer, "light"));
  });

test("contrast: standard restores the standard roles inside a more subtree", async ({ page: p }) => {
  await open(
    p,
    `<div data-u-contrast="more" id="outer"><div data-u-contrast="standard" id="inner">${probes}` +
      `<div data-u-theme="dark" id="dark">Dark</div><div data-u-brand="uniform" id="brand">Brand</div>` +
      `<div data-u-contrast="more" id="own">Own</div></div></div>`,
  );
  expect(await roles(p, "outer")).toEqual(want("neutral", "light", "more"));
  for (const id of ["inner", "root", "plain"])
    expect(await roles(p, id), id).toEqual(want("neutral", "light"));
  expect(await roles(p, "dark")).toEqual(want("neutral", "dark"));
  expect(await roles(p, "brand")).toEqual(want("uniform", "light"));
  expect(await roles(p, "own")).toEqual(want("neutral", "light", "more"));
});

test("contrast: a device that asks for more contrast keeps it under data-u-contrast=standard", async ({
  page: p,
}) => {
  await p.emulateMedia({ contrast: "more" });
  await open(p, `<div data-u-contrast="standard" id="inner">${probes}</div>`);
  for (const id of ["inner", "root", "plain"])
    expect(await roles(p, id), id).toEqual(want("neutral", "light", "more"));
});

test("density: comfortable resets inside a compact container, on any pointer", async ({ page: p }) => {
  await open(
    p,
    `<div data-u-density="compact" id="compact"><div data-u-density="comfortable" id="comfortable">` +
      `<p id="inside">Inside</p><div data-u-density="compact" id="again">Again</div></div></div>` +
      `<p id="default">Default</p>`,
  );
  const density = (id) =>
    p.evaluate((id) => {
      const style = getComputedStyle(document.getElementById(id));
      return ["control", "control-pad", "row", "cell", "pad", "gap"].map((n) =>
        style.getPropertyValue(`--u-density-${n}`).trim(),
      );
    }, id);
  const comfortable = await density("default");
  const compact = await density("compact");
  expect(compact).not.toEqual(comfortable);
  expect(await density("comfortable")).toEqual(comfortable);
  expect(await density("inside")).toEqual(comfortable);
  expect(await density("again")).toEqual(compact);
  // On a coarse pointer compact keeps touch-size controls and comfortable is still the default.
  const coarse = await p.evaluate(() => ({
    matches: matchMedia("(any-pointer: coarse)").matches,
    target: getComputedStyle(document.body).getPropertyValue("--u-target-coarse").trim(),
  }));
  if (coarse.matches) expect([compact[0], compact[2]]).toEqual([coarse.target, coarse.target]);
});
