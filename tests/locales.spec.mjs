import { test, expect } from "@playwright/test";
import { SITE } from "./support/browser.mjs";
import { speak, strayEnglish, clippedText } from "./locales/index.mjs";

const base = SITE + "/workflows/";
const testMapStyle = {
  version: 8,
  sources: {},
  layers: [{ id: "background", type: "background", paint: { "background-color": "#14212b" } }],
};
const WIDTHS = [
  ["phone", 390, 844],
  ["desktop", 1280, 900],
];

test.beforeEach(async ({ page }) => {
  await page.route("https://tiles.openfreemap.org/styles/*", (route) =>
    route.fulfill({ contentType: "application/json", body: JSON.stringify(testMapStyle) }),
  );
});

// Each pattern is driven through the interactions that make its scripts write text.
const patterns = {
  "multi-step intake": {
    path: "",
    async drive(page) {
      const next = page.locator("[data-u-next]");
      await next.click();
      await page.getByLabel("Where are you in your journey?").selectOption("Preparing an application");
      await next.click();
      await page.getByLabel("What would help").fill("Typed note");
      await next.click();
      await page.locator("[data-u-back]").click();
      await next.click();
    },
    typed: ["Typed note"],
  },
  "searchable collection": {
    path: "workspace.html",
    async drive(page) {
      await page.locator("[data-u-search]").fill("certificate");
      await page.locator("[data-u-search]").fill("zzzz");
      await page.locator("[data-u-clear]").click();
      await page.locator("[data-u-sort]").click();
      await page.locator("[data-u-sort]").click();
    },
    typed: ["certificate", "zzzz"],
  },
  calculator: {
    path: "calculator.html",
    async drive(page) {
      await page.locator("#calc-price").fill("abc");
      await page.locator("#calc-price").fill("500,000");
      await page.locator("#calc-down").evaluate((input) => {
        input.value = "10";
        input.dispatchEvent(new Event("input", { bubbles: true }));
      });
      await page.locator("#calc-term").selectOption({ index: 0 });
      await page.locator("#calc-rate").fill("6,5");
    },
    typed: ["abc"],
  },
  "map and list": {
    path: "map.html",
    async drive(page) {
      await page.locator("[data-u-select]").first().click();
      await page.locator("[data-u-selection-save]").click();
      await page.locator("[data-u-map-filter]").selectOption({ index: 1 });
      await page.evaluate(() => document.querySelectorAll("details").forEach((d) => (d.open = true)));
      await page.locator("[data-u-map-state]").selectOption("error");
      await page.locator("[data-u-map-state]").selectOption("loading");
      await page.locator("[data-u-map-state]").selectOption("ready");
    },
    // The provider's credit is its own text.
    typed: ["OpenFreeMap", "OpenMapTiles", "OpenStreetMap contributors"],
  },
};

for (const [name, pattern] of Object.entries(patterns))
  for (const locale of ["pseudo", "rtl"])
    for (const [size, width, height] of WIDTHS)
      test(`${name} under ${locale} at ${size}: catalog text only, nothing clipped`, async ({ page }) => {
        test.fixme(
          locale === "rtl" && test.info().project.name === "mobile",
          "Right-to-left on a touch viewport leaves controls outside the page (physical offsets in the stylesheets)",
        );
        await page.setViewportSize({ width, height });
        await speak(page, locale);
        await page.goto(base + pattern.path);
        if (name === "map and list")
          test.skip(
            !(await page.evaluate(() => Boolean(document.createElement("canvas").getContext("webgl2")))),
            "no WebGL2",
          );
        await pattern.drive(page);
        expect(await strayEnglish(page, pattern.typed)).toEqual([]);
        expect(await page.evaluate(clippedText, false)).toEqual([]);
      });

// The page itself must not scroll sideways. Right-to-left currently does: the stylesheets position the skip
// link and similar parts with physical offsets (left/right) instead of logical ones. Marked as an expected
// failure so it turns red the moment the stylesheets are fixed.
for (const [name, pattern] of Object.entries(patterns))
  for (const [size, width, height] of WIDTHS)
    test(`${name} does not scroll sideways under rtl at ${size}`, async ({ page }) => {
      test.fail(true, "physical left/right offsets in the stylesheets");
      await page.setViewportSize({ width, height });
      await speak(page, "rtl");
      await page.goto(base + pattern.path);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    });

// Mirroring: in right-to-left the same structures swap sides.
const mirrored = {
  "multi-step intake": ["", "[data-u-back]", "[data-u-next]"],
  "map and list": ["map.html", ".u-map__results", ".u-map__surface"],
  calculator: ["calculator.html", ".u-calculator__prefix", "#calc-price"],
};
for (const [name, [path, first, second]] of Object.entries(mirrored))
  test(`${name} mirrors in right-to-left`, async ({ browser }) => {
    const leftToRight = async (locale) => {
      const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
      const page = await context.newPage();
      await page.route("https://tiles.openfreemap.org/styles/*", (route) =>
        route.fulfill({ contentType: "application/json", body: JSON.stringify(testMapStyle) }),
      );
      await speak(page, locale);
      await page.goto(base + path);
      const [a, b] = await Promise.all([
        page.locator(first).first().boundingBox(),
        page.locator(second).first().boundingBox(),
      ]);
      await context.close();
      return a.x + a.width / 2 < b.x + b.width / 2;
    };
    expect(await leftToRight("english")).toBe(true);
    expect(await leftToRight("rtl")).toBe(false);
  });

// With the catalog loaded but no language registered, English is exactly what the pages showed before.
test("english through the catalog matches the built-in text", async ({ page }) => {
  await speak(page, "english");
  await page.goto(base);
  await expect(page.locator("[data-u-step-count]")).toHaveText("Step 1 of 3");
  await expect(page.locator("[data-u-next]")).toHaveText("Continue");
});

test("pseudo-locale text is about 40% longer and bracketed", async ({ page }) => {
  await speak(page, "pseudo");
  await page.goto(base);
  const text = await page.locator("[data-u-step-count]").textContent();
  expect(text).toMatch(/^\[.*\]$/);
  expect(text.length).toBeGreaterThan("Step 1 of 3".length * 1.4);
});

// Dates keep the record's zone whatever the viewer's zone is.
test("a record's zone is shown, not the viewer's", async ({ browser }) => {
  const context = await browser.newContext({ timezoneId: "Asia/Tokyo", locale: "en-US" });
  const page = await context.newPage();
  await page.addInitScript({ path: new URL("../interactions/format.js", import.meta.url).pathname });
  await page.goto(base);
  const shown = await page.evaluate(() =>
    UniformFormat.dateTime("2026-10-09T14:30:00-05:00[America/Chicago]"),
  );
  // Engines differ on the joiner between date and time ("," or " at").
  expect(shown).toMatch(/^Oct 9, 2026(,| at) 2:30 PM Central Time$/);
  await context.close();
});
