import { test, expect } from "@playwright/test";
import { tokens } from "../dist/tokens.js";

// Brand features: the brand dot takes the brand role (the text color in the default theme), and Atmosphere
// exists only under data-u-brand="uniform".
const open = async (page, root) => {
  await page.goto("/dist/vars.css"); // any same-origin file; the page content is set below
  await page.setContent(
    `<!doctype html><html${root}><head><link rel="stylesheet" href="/dist/design.css" />` +
      `<link rel="stylesheet" href="/dist/uniform.css" /></head><body class="u-root">` +
      `<h1>Office<span class="u-dot" id="dot" aria-hidden="true"></span></h1>` +
      `<canvas id="atmosphere" class="u-atmosphere" aria-hidden="true"></canvas></body></html>`,
    { waitUntil: "load" },
  );
};
const hex = (css) =>
  "#" +
  (css.match(/\d+/g) || [])
    .slice(0, 3)
    .map((n) => Number(n).toString(16).padStart(2, "0"))
    .join("");

for (const mode of ["light", "dark"]) {
  test(`the dot is the text color in the default theme (${mode})`, async ({ page }) => {
    await open(page, ` data-u-theme="${mode}"`);
    const dot = await page.locator("#dot").evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(hex(dot)).toBe(tokens.themes.neutral[mode].standard.color["on-surface"]);
  });

  test(`the dot is the brand role under the Uniform brand (${mode})`, async ({ page }) => {
    await open(page, ` data-u-brand="uniform" data-u-theme="${mode}"`);
    const dot = await page.locator("#dot").evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(hex(dot)).toBe(tokens.themes.uniform[mode].standard.color.brand);
  });
}

test("the dot stays visible in forced colors", async ({ page }) => {
  await open(page, "");
  await page.emulateMedia({ forcedColors: "active" });
  const dot = await page.locator("#dot").evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(dot).not.toBe("rgba(0, 0, 0, 0)");
});

test("Atmosphere is displayed only under the Uniform brand", async ({ page }) => {
  await open(page, "");
  const display = () => page.locator("#atmosphere").evaluate((el) => getComputedStyle(el).display);
  expect(await display()).toBe("none");
  await page.evaluate(() => document.documentElement.setAttribute("data-u-brand", "uniform"));
  expect(await display()).toBe("block");
  await page.emulateMedia({ forcedColors: "active" });
  expect(await display()).toBe("none");
});

test("Atmosphere draws in the brand colors, only for the Uniform brand, and follows a switch", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" }); // one still frame, no loop
  await open(page, "");
  await page.evaluate(async () => {
    const { mountAtmosphere } = await import("/dist/waves.js");
    window.stopAtmosphere = mountAtmosphere(document.getElementById("atmosphere"));
  });
  const painted = () =>
    page.locator("#atmosphere").evaluate((canvas) => {
      const data = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height).data;
      for (let i = 3; i < data.length; i += 4) if (data[i]) return true;
      return false;
    });
  expect(await painted(), "nothing is drawn in the default theme").toBe(false);
  await page.evaluate(() => document.documentElement.setAttribute("data-u-brand", "uniform"));
  await expect.poll(painted).toBe(true);
  // The strokes use the brand and link roles of the canvas's theme.
  const colors = await page.evaluate(() => {
    const css = getComputedStyle(document.getElementById("atmosphere"));
    return [css.getPropertyValue("--u-color-brand").trim(), css.getPropertyValue("--u-color-link").trim()];
  });
  expect(colors).toEqual([
    tokens.themes.uniform.light.standard.color.brand,
    tokens.themes.uniform.light.standard.color.link,
  ]);
  await page.evaluate(() => window.stopAtmosphere());
});

test("Atmosphere starts no animation loop under reduced motion, and does under no preference", async ({
  page,
}) => {
  for (const [reducedMotion, expectFrames] of [
    ["reduce", false],
    ["no-preference", true],
  ]) {
    await page.emulateMedia({ reducedMotion });
    await open(page, ' data-u-brand="uniform"');
    const frames = await page.evaluate(async () => {
      let count = 0;
      const original = window.requestAnimationFrame;
      window.requestAnimationFrame = (callback) => {
        count++;
        return original(callback);
      };
      const { mountAtmosphere } = await import("/dist/waves.js");
      const stop = mountAtmosphere(document.getElementById("atmosphere"));
      await new Promise((resolve) => setTimeout(resolve, 200));
      stop();
      window.requestAnimationFrame = original;
      return count;
    });
    expect(frames > 0, reducedMotion).toBe(expectFrames);
  }
});
