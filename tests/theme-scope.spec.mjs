import { test, expect } from "@playwright/test";

// The roles resolve the same way whether the theme sits on <html>, on .u-root or on a region, and a
// theme on the element itself always wins over an ancestor's.
const DARK = "rgb(14, 23, 30)";
const LIGHT = "rgb(255, 255, 255)";
const page = (html) =>
  `<!doctype html><html${html.root}><head><link rel="stylesheet" href="/dist/design.css" /></head>` +
  `<body class="u-root"${html.body}><p id="text">Text</p>` +
  `<section id="region"${html.region}><div id="inner" class="u-panel">Panel</div></section></body></html>`;
const background = (p, id) =>
  p.evaluate((id) => getComputedStyle(document.getElementById(id) || document.body).backgroundColor, id);
const role = (p, id) =>
  p.evaluate((id) => getComputedStyle(document.getElementById(id)).getPropertyValue("--u-bg").trim(), id);

for (const [name, attrs, body, region] of [
  ["default", { root: "", body: "", region: "" }, DARK, "#0e171e"],
  ["theme on html", { root: ' data-u-theme="light"', body: "", region: "" }, LIGHT, "#fff"],
  ["theme on .u-root", { root: "", body: ' data-u-theme="light"', region: "" }, LIGHT, "#fff"],
  [
    "own theme beats the ancestor's",
    { root: ' data-u-theme="dark"', body: ' data-u-theme="light"', region: "" },
    LIGHT,
    "#fff",
  ],
  [
    "region inside the page",
    { root: ' data-u-theme="light"', body: "", region: ' data-u-theme="dark"' },
    LIGHT,
    "#0e171e",
  ],
])
  test(`theme roles: ${name}`, async ({ page: p }) => {
    await p.goto("/dist/vars.css"); // any same-origin file: the page content is set below;
    await p.setContent(page(attrs), { waitUntil: "load" });
    expect(await background(p, "body")).toBe(body);
    expect(await role(p, "inner")).toBe(region);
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
