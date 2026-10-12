import { test, expect } from "@playwright/test";

// dist/theme.js runs in every browser engine: the page imports it as a module and solves a brand, starts
// one from pixels and round-trips a share link, with no build step and no Node built-in.
test("dist/theme.js solves a brand in the browser", async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto("/dist/vars.css"); // any same-origin file; the module is imported below
  const result = await page.evaluate(async () => {
    const theme = await import("/dist/theme.js");
    const input = { name: "harbor", colors: { primary: "#1b6a8a", tertiary: "#c8402a" }, material: "glass" };
    const { brand, css, dtcg, report } = theme.createTheme(input);
    const pixels = new Uint8ClampedArray(8 * 8 * 4);
    for (let i = 0; i < 64; i++) pixels.set(i < 32 ? [255, 255, 255, 255] : [30, 80, 160, 255], i * 4);
    let rejected = "";
    try {
      theme.createTheme({ name: "x", colors: { primary: "#1b6a8a", danger: "#ff0000" } });
    } catch (error) {
      rejected = error.message;
    }
    return {
      name: brand.name,
      css,
      dtcgKeys: Object.keys(dtcg),
      pass: report.pass,
      pairs: report.pairs.length,
      failing: report.pairs.filter((p) => !p.pass).length,
      material: report.glass.material,
      fromPixels: theme.colorsFromPixels(pixels, 8, 8, { count: 3 }).map((c) => c.color),
      shared: theme.fromShareState(theme.shareState(input)),
      rejected,
    };
  });
  expect(result.name).toBe("harbor");
  expect(result.css).toContain('[data-u-brand="harbor"]');
  expect(result.css).toMatch(/--u-light-color-primary: #[0-9a-f]{6};/);
  expect(result.css).not.toMatch(/NaN|undefined/);
  expect(result.dtcgKeys).toEqual(expect.arrayContaining(["palette", "theme"]));
  expect(result.pass).toBe(true);
  expect(result.pairs).toBeGreaterThan(200);
  expect(result.failing).toBe(0);
  expect(result.material).toBe("glass");
  expect(result.fromPixels).toEqual(["#1e50a0"]);
  expect(result.shared).toEqual({
    name: "harbor",
    colors: { primary: "#1b6a8a", tertiary: "#c8402a" },
    material: "glass",
  });
  expect(result.rejected).toMatch(/system-owned meaning role/);

  // The stylesheet applies: the brand's primary color reaches a themed element.
  await page.setContent(
    `<!doctype html><html lang="en" data-u-theme="light"><head><link rel="stylesheet" href="/dist/design.css" /></head>` +
      `<body class="u-root"><div data-u-brand="harbor"><button class="u-button u-button--primary" id="go">Go</button></div></body></html>`,
    { waitUntil: "load" },
  );
  await page.addStyleTag({ content: result.css });
  const primary = /--u-light-color-primary: (#[0-9a-f]{6});/.exec(result.css)[1];
  const background = await page
    .locator("#go")
    .evaluate((el) => getComputedStyle(el.parentElement).getPropertyValue("--u-color-primary").trim());
  expect(background.toLowerCase()).toBe(primary);
});
