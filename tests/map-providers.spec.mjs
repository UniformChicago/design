import { test, expect } from "@playwright/test";
import { openMapElement as open, mapReady as ready } from "./support/map-element.mjs";

// The provider chain, the list-only state and the static placeholder. Nothing here uses the network: every
// style and tile request is answered by a route. The MapLibre entry is given a style that answers 500, so it
// fails the same way with or without WebGL, and the chain moves on to Leaflet's raster tiles.
const PIXEL = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64",
);
const chain = [
  { renderer: "maplibre", style: "https://style.test/broken.json" },
  {
    renderer: "leaflet",
    tiles: "https://tiles.test/{z}/{x}/{y}.png",
    subdomains: "",
    attribution: "Test tiles",
  },
];
const stubs = async (page, { tiles = true } = {}) => {
  const requested = [];
  const state = { tiles };
  await page.route("https://style.test/**", (route) => {
    requested.push("style");
    return route.fulfill({ status: 500, body: "no" });
  });
  await page.route("https://tiles.test/**", (route) => {
    requested.push("tile");
    return state.tiles
      ? route.fulfill({ contentType: "image/png", body: PIXEL })
      : route.fulfill({ status: 500, body: "no" });
  });
  return { requested, state };
};
const states = (page) =>
  page.evaluate(() => {
    window.seen = [];
    document.addEventListener("uniform:map-state", (event) => window.seen.push(event.detail.state));
  });

test("a failed provider hands over to the next, keeping the selection", async ({ page }) => {
  const { requested } = await stubs(page);
  await open(page, { options: { providers: chain }, source: false });
  await states(page);
  await page.locator('[data-u-select="condo"]').click();
  await page.evaluate(() => document.querySelector("u-map-list").load());
  await ready(page);
  expect(requested).toContain("style");
  expect(requested).toContain("tile");
  await expect(page.locator(".leaflet-container")).toHaveCount(1);
  await expect(page.locator(".u-geo-map__attribution, .leaflet-control-attribution")).toContainText(
    "Test tiles",
  );
  expect(await page.evaluate(() => window.seen)).not.toContain("list-only");
  // What the person had chosen carries over to the renderer that took over.
  await expect(page.locator('.u-map-marker[aria-pressed="true"]')).toHaveCount(1);
  await expect(page.locator("[data-u-selection-title]")).toHaveText("The Lakeshore Mid-Rise Residence");
});

test("when every provider fails the page shows the list only, with a message and a retry", async ({
  page,
}) => {
  const { state } = await stubs(page, { tiles: false });
  await open(page, { options: { providers: chain }, source: false });
  await states(page);
  await page.evaluate(() => document.querySelector("u-map-list").load());
  await expect(page.locator(".u-map__surface")).toHaveAttribute("data-u-state", "list-only");
  const message = page.locator(".u-map__list-only");
  await expect(message).toBeVisible();
  await expect(message).toContainText("Showing the list only");
  await expect(message).toContainText("Every result is still here");
  await expect(page.locator("[data-u-map-announcement]")).toHaveText(
    "Map unavailable. Showing the list only.",
  );
  await expect(page.locator(".u-map__layout")).toHaveAttribute("data-u-view", "list");
  await expect(page.locator('[data-u-map-view="both"]')).toBeDisabled();
  await expect(page.locator(".u-map__surface")).toBeHidden();
  // The results still work.
  await page.locator('[data-u-select="condo"]').click();
  await expect(page.locator("[data-u-selection-title]")).toHaveText("The Lakeshore Mid-Rise Residence");
  // The warning callout carries the shared warning marker.
  const glyph = await message.evaluate((node) => getComputedStyle(node, "::before").clipPath);
  expect(glyph).toMatch(/^polygon\(/);
  // Trying again starts the chain over, and the view comes back with the map.
  state.tiles = true;
  await message.getByRole("button", { name: "Try the map again" }).click();
  await ready(page);
  await expect(page.locator(".u-map__list-only")).toBeHidden();
  await expect(page.locator(".u-map__layout")).toHaveAttribute("data-u-view", "both");
  await expect(page.locator('[data-u-map-view="both"]')).toBeEnabled();
  expect(await page.evaluate(() => window.seen)).toContain("list-only");
});

test("a placeholder holds the map's place before the renderer loads, with no layout shift", async ({
  page,
}) => {
  await stubs(page);
  await open(page, { options: { providers: [chain[1]] }, source: false });
  const canvas = page.locator(".u-map__canvas");
  const before = await canvas.boundingBox();
  const placeholder = page.locator(".u-map-placeholder");
  // Every sample result has coordinates.
  await expect(placeholder.locator("circle")).toHaveCount(5);
  expect(await placeholder.getAttribute("aria-hidden")).toBe("true");
  await expect(placeholder).toHaveCSS("position", "absolute");
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  await page.evaluate(() => document.querySelector("u-map-list").load());
  await ready(page);
  await expect(placeholder).toHaveCount(0);
  const after = await canvas.boundingBox();
  expect([after.width, after.height]).toEqual([before.width, before.height]);
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(height);
});

test("connect refuses an adapter that lacks part of the interface", async ({ page }) => {
  await open(page, { options: {} });
  const message = await page.evaluate(() => {
    const root = document.querySelector("[data-u-map-list]");
    try {
      UniformMapList.connect(root, {
        renderer: { mount: () => ({ select() {}, preview() {}, destroy() {} }) },
      });
    } catch (error) {
      return error.message;
    }
  });
  expect(message).toBe("The map adapter is missing filter(), setRecords(), reload(), resize()");
  expect(await page.evaluate(() => UniformMapList.adapterMethods)).toEqual([
    "select",
    "preview",
    "filter",
    "setRecords",
    "reload",
    "resize",
    "destroy",
  ]);
});
