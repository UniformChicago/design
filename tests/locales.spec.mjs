import { test, expect } from "@playwright/test";
import { SITE } from "./support/browser.mjs";
import { speak, strayEnglish, clippedText } from "./locales/index.mjs";

const base = SITE + "/playground/examples/";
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
    path: "multi-step-intake.html",
    async drive(page) {
      const next = page.locator("[data-u-next]");
      await next.click();
      await page.locator(".u-intake__choice:has(input[value=Buy])").click();
      await next.click();
      await page.locator("#area").fill("Harbor Commons");
      await page.locator("#budget").fill("650000");
      await next.click();
      await page.locator("#name").fill("Tobias Merrifield");
      await page.locator("#email").fill("tobias@example.com");
      await next.click();
      await page.locator("#consent").check();
      await next.click();
      await page.locator("[data-u-back]").click();
      await next.click();
    },
    typed: ["Buy", "3 months", "Harbor Commons", "$650,000", "Tobias Merrifield", "tobias@example.com"],
  },
  "searchable collection": {
    path: "searchable-collection.html",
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
    path: "map-list.html",
    async drive(page) {
      if (page.viewportSize()?.width < 768) {
        const listBtn = page.locator('label:has-text("List"), [data-u-view-option="list"]').first();
        if (await listBtn.isVisible()) await listBtn.click();
      }
      await page.locator("[data-u-select]").first().click();
      await page.locator("[data-u-selection-save]").click();
      await page.locator("#property-kind").selectOption({ index: 1 });
      await page.evaluate(() => document.querySelectorAll("details").forEach((d) => (d.open = true)));
      for (const state of ["error", "loading", "ready"])
        await page.evaluate(
          (value) => UniformMapList.mount(document.querySelector("[data-u-map-list]")).setState(value),
          state,
        );
    },
    // The provider's credit is its own text.
    typed: ["OpenFreeMap", "OpenMapTiles", "OpenStreetMap contributors"],
  },
};

for (const [name, pattern] of Object.entries(patterns))
  for (const locale of ["pseudo", "rtl"])
    for (const [size, width, height] of WIDTHS)
      test(`${name} under ${locale} at ${size}: catalog text only, nothing clipped`, async ({ page }) => {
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

// The page itself must not scroll sideways in either direction: nothing may be parked past the start or the
// end edge (the skip link, offset parts, transforms).
for (const [name, pattern] of Object.entries(patterns))
  for (const [size, width, height] of WIDTHS)
    test(`${name} does not scroll sideways under rtl at ${size}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await speak(page, "rtl");
      await page.goto(base + pattern.path);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    });

// Mirroring: in right-to-left the same structures swap sides.
const mirrored = {
  // Step 1 has no Back (nothing to return to), so the count and the saved note are the pair that swaps sides.
  "multi-step intake": ["multi-step-intake.html", "[data-u-step-count]", ".u-intake__saved"],
  "map and list": ["map-list.html", ".u-map__results", ".u-map__surface"],
  calculator: ["calculator.html", "[data-u-currency-symbol]", "#calc-price"],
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

// The main controls of each pattern stay on the page and swap sides at phone width, where a part parked
// past an edge by a physical offset is out of reach rather than merely misplaced.
test("main controls are reachable and mirrored in right-to-left on a phone", async ({ browser }) => {
  const measure = async (locale, path, selectors, after) => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
    const page = await context.newPage();
    await page.route("https://tiles.openfreemap.org/styles/*", (route) =>
      route.fulfill({ contentType: "application/json", body: JSON.stringify(testMapStyle) }),
    );
    await speak(page, locale);
    await page.goto(base + path);
    if (after) await after(page);
    const boxes = {};
    for (const selector of selectors) {
      const target = page.locator(selector).first();
      await target.scrollIntoViewIfNeeded();
      boxes[selector] = await target.boundingBox();
    }
    const width = await page.evaluate(() => innerWidth);
    const handle = await page.evaluate(() => {
      const sheet = document.querySelector(".u-map__sheet");
      const handle = sheet?.querySelector(".u-sheet__handle");
      if (!handle) return null;
      // The handle is a button across the sheet's bar, with its pill centered in it whichever way it faces.
      const box = handle.getBoundingClientRect();
      const from = sheet.getBoundingClientRect();
      return { start: box.left - from.left, end: from.right - box.right, width: box.width };
    });
    await context.close();
    return { boxes, width, handle };
  };
  const inside = (box, width) => box && box.x >= -0.5 && box.x + box.width <= width + 0.5;
  const centre = (box) => box.x + box.width / 2;

  const intake = ["[data-u-step-count]", ".u-intake__saved"];
  const calculator = ["[data-u-currency-symbol]", "#calc-price"];
  const map = ["[data-u-map-count]", ".u-map__shortlist"];
  const sheet = ["[data-u-map-dismiss]", ".u-map__sheet"];
  const select = async (page) => {
    if (page.viewportSize()?.width < 768) {
      await page
        .locator('[data-u-map-view="list"]')
        .check({ force: true })
        .catch(() => {});
    }
    await page
      .locator(".u-map__results [data-u-select]")
      .first()
      .evaluate((el) => el.click());
    await page.locator("[data-u-map-dismiss]").waitFor({ state: "visible" });
  };
  for (const [path, selectors, after] of [
    ["multi-step-intake.html", intake],
    ["calculator.html", calculator],
    ["map-list.html", map],
    ["map-list.html", sheet, select],
  ]) {
    const ltr = await measure("english", path, selectors, after);
    const rtl = await measure("rtl", path, selectors, after);
    for (const [name, result] of [
      ["left-to-right", ltr],
      ["right-to-left", rtl],
    ])
      for (const selector of selectors)
        expect(inside(result.boxes[selector], result.width), `${selector} on screen, ${name}`).toBe(true);
    // Controls that sit side by side swap places.
    for (const [first, second] of [
      [intake[0], intake[1]],
      [calculator[0], calculator[1]],
      [map[0], map[1]],
    ])
      if (selectors.includes(first)) {
        expect(
          centre(ltr.boxes[first]) < centre(ltr.boxes[second]),
          `${first} before ${second}, left-to-right`,
        ).toBe(true);
        expect(
          centre(rtl.boxes[first]) > centre(rtl.boxes[second]),
          `${first} after ${second}, right-to-left`,
        ).toBe(true);
      }
    if (selectors.includes("[data-u-map-dismiss]")) {
      // The close button sits at the end of the sheet; the handle stays centred whichever way it faces.
      const place = (r) => centre(r.boxes["[data-u-map-dismiss]"]);
      expect(place(ltr)).toBeGreaterThan(ltr.width / 2);
      expect(place(rtl)).toBeLessThan(rtl.width / 2);
      expect(
        Math.abs(place(ltr) + place(rtl) - ltr.width),
        "close button mirrors across the page",
      ).toBeLessThan(2);
      for (const result of [ltr, rtl]) {
        expect(result.handle.width).toBeGreaterThan(0);
        expect(Math.abs(result.handle.start - result.handle.end)).toBeLessThan(1);
      }
    }
  }
});

// With the catalog loaded but no language registered, English is exactly what the pages showed before.
test("english through the catalog matches the built-in text", async ({ page }) => {
  await speak(page, "english");
  await page.goto(base + "multi-step-intake.html");
  await expect(page.locator("[data-u-step-count]")).toHaveText("Step 1 of 3 · about a minute");
  await expect(page.locator("[data-u-next]")).toHaveText("Continue");
});

test("pseudo-locale text is about 40% longer and bracketed", async ({ page }) => {
  await speak(page, "pseudo");
  await page.goto(base + "multi-step-intake.html");
  const text = await page.locator("[data-u-step-count]").textContent();
  expect(text).toMatch(/^\[.*\]$/);
  expect(text.length).toBeGreaterThan("Step 1 of 3".length * 1.4);
});

// Dates keep the record's zone whatever the viewer's zone is.
test("a record's zone is shown, not the viewer's", async ({ browser }) => {
  const context = await browser.newContext({ timezoneId: "Asia/Tokyo", locale: "en-US" });
  const page = await context.newPage();
  await page.addInitScript({ path: new URL("../interactions/format.js", import.meta.url).pathname });
  await page.goto(base + "multi-step-intake.html");
  const shown = await page.evaluate(() =>
    UniformFormat.dateTime("2026-10-09T14:30:00-05:00[America/Chicago]"),
  );
  // Engines differ on the joiner between date and time ("," or " at").
  expect(shown).toMatch(/^Oct 9, 2026(,| at) 2:30 PM Central Time$/);
  await context.close();
});
