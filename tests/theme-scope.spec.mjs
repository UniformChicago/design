import { test, expect } from "@playwright/test";
import { tokens } from "../dist/tokens.js";

// The roles resolve the same way whether the theme sits on <html>, on .u-root or on a region, and a
// theme on the element itself always wins over an ancestor's. Without a theme attribute the page follows
// the device: Playwright emulates a light device unless a test asks for dark.
const rgb = (hex) => `rgb(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(", ")})`;
const LIGHT_HEX = tokens.themes.neutral.light.standard.color.surface;
const DARK_HEX = tokens.themes.neutral.dark.standard.color.surface;
const [LIGHT, DARK] = [rgb(LIGHT_HEX), rgb(DARK_HEX)];
const page = (html) =>
  `<!doctype html><html${html.root}><head><link rel="stylesheet" href="/dist/design.css" /></head>` +
  `<body class="u-root"${html.body}><p id="text">Text</p>` +
  `<section id="region"${html.region}><div id="inner" class="u-panel">Panel</div></section></body></html>`;
const background = (p, id) =>
  p.evaluate((id) => getComputedStyle(document.getElementById(id) || document.body).backgroundColor, id);
const role = (p, id) =>
  p.evaluate(
    (id) => getComputedStyle(document.getElementById(id)).getPropertyValue("--u-color-surface").trim(),
    id,
  );

for (const [name, attrs, body, region] of [
  ["default", { root: "", body: "", region: "" }, LIGHT, LIGHT_HEX],
  ["theme on html", { root: ' data-u-theme="dark"', body: "", region: "" }, DARK, DARK_HEX],
  ["theme on .u-root", { root: "", body: ' data-u-theme="dark"', region: "" }, DARK, DARK_HEX],
  [
    "own theme beats the ancestor's",
    { root: ' data-u-theme="dark"', body: ' data-u-theme="light"', region: "" },
    LIGHT,
    LIGHT_HEX,
  ],
  [
    "region inside the page",
    { root: ' data-u-theme="light"', body: "", region: ' data-u-theme="dark"' },
    LIGHT,
    DARK_HEX,
  ],
])
  test(`theme roles: ${name}`, async ({ page: p }) => {
    await p.goto("/dist/vars.css"); // any same-origin file: the page content is set below;
    await p.setContent(page(attrs), { waitUntil: "load" });
    expect(await background(p, "body")).toBe(body);
    expect(await role(p, "inner")).toBe(region);
  });

test("a dark device makes dark the default, and a light theme still wins where it is set", async ({
  page: p,
}) => {
  await p.emulateMedia({ colorScheme: "dark" });
  await p.goto("/dist/vars.css"); // any same-origin file: the page content is set below;
  await p.setContent(page({ root: "", body: "", region: ' data-u-theme="light"' }), { waitUntil: "load" });
  expect(await background(p, "body")).toBe(DARK);
  expect(await role(p, "inner")).toBe(LIGHT_HEX);
  await p.emulateMedia({ colorScheme: "light" });
  expect(await background(p, "body")).toBe(LIGHT);
});

test("theme roles follow a runtime switch on <html>", async ({ page: p }) => {
  await p.goto("/dist/vars.css"); // any same-origin file: the page content is set below;
  await p.setContent(page({ root: ' data-u-theme="dark"', body: "", region: "" }), { waitUntil: "load" });
  expect(await background(p, "body")).toBe(DARK);
  await p.evaluate(() => (document.documentElement.dataset.uTheme = "light"));
  expect(await background(p, "body")).toBe(LIGHT);
  await p.evaluate(() => (document.documentElement.dataset.uTheme = "dark"));
  expect(await background(p, "body")).toBe(DARK);
});

test("color-scheme is set only where the kit is in charge", async ({ page: p }) => {
  await p.goto("/dist/vars.css"); // any same-origin file: the page content is set below;
  await p.setContent(
    `<!doctype html><html><head><link rel="stylesheet" href="/dist/design.css" /></head><body>` +
      `<div id="host">Host</div><div id="kit" class="u-root" data-u-theme="dark">Kit</div></body></html>`,
    { waitUntil: "load" },
  );
  const scheme = (id) => p.evaluate((id) => getComputedStyle(document.getElementById(id)).colorScheme, id);
  expect(await p.evaluate(() => getComputedStyle(document.documentElement).colorScheme)).toBe("normal");
  expect(await scheme("host")).toBe("normal");
  expect(await scheme("kit")).toBe("dark");
});
