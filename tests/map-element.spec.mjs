import { test, expect } from "@playwright/test";
import { recordConsole } from "./support/kit-page.mjs";
import { openMapElement as open, mapReady as ready } from "./support/map-element.mjs";

// <u-map-list>: the static markup wrapped in a custom element. These specs use the Leaflet renderer, which
// needs no WebGL and no network (the stub source answers locally), so they run on every engine.

const live = [
  {
    listing: {
      key: "a1",
      name: "Maple house",
      kind: "House",
      cur: "USD",
      photo: "/dist/gallery/img/house_exterior.jpg",
    },
    geo: { lat: 41.94, lon: -87.67 },
    ask: 410000,
  },
  {
    listing: { key: "b2", name: "Elm flat", kind: "Condo", cur: "USD" },
    geo: { lat: 41.9, lon: -87.64 },
    ask: 285000,
  },
  { listing: { key: "c3", name: "Unlocated lot", kind: "Land", cur: "USD" }, geo: {}, ask: 90000 },
];

test("the renderer loads only when the element nears the viewport", async ({ page }) => {
  const requested = [];
  page.on("request", (request) => requested.push(new URL(request.url()).pathname));
  await open(page);
  await expect(page.locator("u-map-list")).toHaveCount(1);
  await page.waitForTimeout(300);
  expect(requested.filter((path) => /leaflet\.js|\/map\.js|maplibre/.test(path))).toEqual([]);
  expect(await page.evaluate(() => typeof globalThis.L)).toBe("undefined");
  await page.locator("u-map-list").scrollIntoViewIfNeeded();
  await ready(page);
  expect(requested.some((path) => path.endsWith("/vendor/leaflet.js"))).toBe(true);
  expect(requested.some((path) => path.endsWith("/dist/map.js"))).toBe(true);
  await expect(page.locator(".u-map-marker").first()).toBeVisible();
});

test("setData maps data of any shape through the field configuration", async ({ page }) => {
  const messages = recordConsole(page);
  await open(page);
  await page.evaluate(() => document.querySelector("u-map-list").load());
  await ready(page);
  const filtered = page.evaluate(
    () =>
      new Promise((resolve) =>
        document.addEventListener("uniform:map-filter", (event) => resolve(event.detail.ids), { once: true }),
      ),
  );
  await page.evaluate((live) => {
    const list = document.querySelector("u-map-list");
    list.options = {
      ...list.options,
      fields: {
        id: "listing.key",
        title: "listing.name",
        kind: "listing.kind",
        currency: "listing.cur",
        image: "listing.photo",
        price: "ask",
        lat: "geo.lat",
        lng: (item) => item.geo.lon,
      },
    };
    list.setData(live);
  }, live);
  expect(await filtered).toEqual(["a1", "b2", "c3"]);
  await expect(page.locator("[data-u-record]")).toHaveCount(3);
  await expect(page.locator('[data-u-record="a1"] .u-card__title')).toHaveText("Maple house");
  await expect(page.locator('[data-u-record="a1"] .u-card__price')).toHaveText("$410,000");
  // The page's own data attributes are written by the field configuration, never data-u-*.
  expect(await page.locator('[data-u-record="a1"]').getAttribute("data-lat")).toBe("41.94");
  expect(await page.locator('[data-u-record="c3"]').getAttribute("data-lat")).toBeNull();
  await expect(page.locator("[data-u-map-count]")).toHaveText("3 homes");
  await expect(page.locator(".u-map-marker")).toHaveCount(2);
  await expect(page.locator("#property-kind option")).toHaveText([
    "Any type",
    "House",
    "Condo",
    "Land",
  ]);
  // Selecting from the new list opens the details.
  await page.locator('[data-u-select="b2"]').click();
  await expect(page.locator("[data-u-selection-title]")).toHaveText("Elm flat");
  // Data that cannot be mapped throws and leaves the page as it was.
  const error = await page.evaluate(() => {
    try {
      document.querySelector("u-map-list").setData([{ listing: { key: "x" } }, { listing: { key: "x" } }]);
    } catch (error) {
      return error.name;
    }
  });
  expect(error).toBe("TypeError");
  await expect(page.locator("[data-u-record]")).toHaveCount(3);
  expect(messages.filter((message) => message.type === "error")).toEqual([]);
});

test("disconnecting destroys the map and the wiring; connecting wires it again", async ({ page }) => {
  const messages = recordConsole(page);
  await open(page);
  await page.evaluate(() => document.querySelector("u-map-list").load());
  await ready(page);
  await page.evaluate(() => {
    window.parked = document.querySelector("u-map-list");
    parked.remove();
  });
  expect(await page.evaluate(() => parked.connection)).toBeNull();
  expect(await page.evaluate(() => parked.querySelectorAll(".leaflet-pane, .u-map-marker").length)).toBe(0);
  await page.evaluate(() => document.body.append(parked));
  await page.evaluate(() => parked.load());
  await ready(page);
  await expect(page.locator(".u-map-marker").first()).toBeVisible();
  await page.locator('[data-u-select="courtyard"]').click();
  await expect(page.locator("[data-u-selection-title]")).toHaveText("The Cedar & Glass Courtyard Residence");
  expect(messages.filter((message) => message.type === "error")).toEqual([]);
  expect(await page.evaluate(() => globalThis.UniformErrors ?? [])).toEqual([]);
});

test("a renderer that fails to load leaves the list working and offers a retry", async ({ page }) => {
  await open(page, { attributes: 'data-u-renderer="leaflet" data-u-base="/missing/"' });
  await page.evaluate(() => document.querySelector("u-map-list").load());
  await expect(page.locator(".u-map__surface")).toHaveAttribute("data-u-state", "list-only");
  await expect(page.getByRole("button", { name: "Try the map again" })).toBeVisible();
  await page.locator('[data-u-select="condo"]').click();
  await expect(page.locator("[data-u-selection-title]")).toHaveText("The Lakeshore Mid-Rise Residence");
});
