import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";

// map-list reads adopter record fields through a field configuration, so adopters keep their own data
// attributes. Here the records say data-type instead of data-kind.
const fragment = readFileSync(new URL("../dist/patterns/map-list.html", import.meta.url), "utf8").replaceAll(
  " data-kind=",
  " data-type=",
);

test("map-list filters and describes records through a field configuration", async ({ page }) => {
  await page.goto("/dist/vars.css"); // any same-origin file: the page content is set below;
  await page.setContent(
    `<!doctype html><html><head><link rel="stylesheet" href="/dist/design.css" /><link rel="stylesheet" href="/dist/map.css" />` +
      `<script src="/dist/map-list.js"></script></head><body class="u-root">${fragment}</body></html>`,
    { waitUntil: "load" },
  );
  const root = page.locator("[data-u-map-list]");
  await root.evaluate((element) => {
    globalThis.mapList = UniformMapList.mount(element, { fields: { kind: "type" } });
  });
  await page.locator("[data-u-map-filter]").selectOption("Apartment");
  const shown = await page
    .locator("[data-u-record]:not([hidden])")
    .evaluateAll((cards) => cards.map((c) => c.dataset.type));
  expect(shown.length).toBe(3);
  expect(new Set(shown)).toEqual(new Set(["Apartment"]));
  const id = await page.locator("[data-u-record]:not([hidden])").first().getAttribute("data-u-record");
  await page.evaluate((id) => mapList.select(id), id);
  await expect(page.locator("[data-u-selection-kind]")).toHaveText("Apartment");
  expect(await page.evaluate(() => Object.keys(UniformMapList.fields))).toEqual([
    "kind",
    "area",
    "description",
    "review",
    "lat",
    "lng",
    "price",
    "currency",
    "status",
    "statusLabel",
  ]);
});

test("an unknown or malformed field is rejected before anything mounts", async ({ page }) => {
  await page.goto("/dist/vars.css"); // any same-origin file: the page content is set below;
  await page.setContent(
    `<!doctype html><html><head><script src="/dist/map-list.js"></script></head><body>${fragment}</body></html>`,
    { waitUntil: "load" },
  );
  for (const fields of [{ cost: "price" }, { kind: "Type" }])
    expect(
      await page.locator("[data-u-map-list]").evaluate((element, fields) => {
        try {
          UniformMapList.mount(element, { fields });
          return "mounted";
        } catch (error) {
          return error.name;
        }
      }, fields),
    ).toBe("TypeError");
});
