import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { openMapElement as open, mapReady as ready } from "./support/map-element.mjs";

// GeoJSON layers and their legend, through the Leaflet renderer. The colors are the system's chart roles:
// the legend swatch, the drawn path and the token all agree, and nothing here names a color.
const square = (lat, lng, size = 0.01) => ({
  type: "Polygon",
  coordinates: [
    [
      [lng, lat],
      [lng + size, lat],
      [lng + size, lat + size],
      [lng, lat + size],
      [lng, lat],
    ],
  ],
});
const layers = [
  { id: "parks", label: "Parks", data: { type: "Feature", properties: {}, geometry: square(41.9, -87.7) } },
  {
    id: "transit",
    label: "Transit lines",
    data: {
      type: "Feature",
      properties: {},
      geometry: {
        type: "LineString",
        coordinates: [
          [-87.7, 41.88],
          [-87.6, 41.95],
        ],
      },
    },
  },
  {
    id: "stops",
    label: "Stops",
    data: { type: "Feature", properties: {}, geometry: { type: "Point", coordinates: [-87.65, 41.92] } },
  },
  ...[4, 5, 6].map((n) => ({
    id: `extra${n}`,
    label: `Extra ${n}`,
    data: { type: "Feature", properties: {}, geometry: square(41.8 + n / 100, -87.6) },
  })),
];
const openLayers = async (page, theme = "dark") => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await open(page);
  await page.evaluate((theme) => (document.documentElement.dataset.uTheme = theme), theme);
  await page.evaluate((layers) => {
    const list = document.querySelector("u-map-list");
    list.setOverlays(layers);
    return list.load();
  }, layers);
  await ready(page);
};
const legendToggle = (page) => page.getByRole("button", { name: "Layers" });

test("a layers button opens a legend of every layer with its swatch and a toggle", async ({ page }) => {
  await openLayers(page);
  const toggle = legendToggle(page);
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(page.locator(".u-map-legend")).toBeHidden();
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  const items = page.locator(".u-map-legend__item");
  await expect(items).toHaveCount(6);
  await expect(items.locator(".u-map-legend__label")).toHaveText([
    "Parks",
    "Transit lines",
    "Stops",
    "Extra 4",
    "Extra 5",
    "Extra 6",
  ]);
  // Every swatch wears a system chart role, the sixth and later the "other" role.
  const colors = await page.evaluate(() => {
    const role = (name) => {
      const probe = document.createElement("span");
      probe.style.backgroundColor = `var(${name})`;
      document.body.append(probe);
      const color = getComputedStyle(probe).backgroundColor;
      probe.remove();
      return color;
    };
    return {
      swatches: [...document.querySelectorAll(".u-map-legend__swatch")].map(
        (node) => getComputedStyle(node).backgroundColor,
      ),
      roles: ["1", "2", "3", "4", "5", "other"].map((name) => role(`--u-color-chart-${name}`)),
    };
  });
  expect(colors.swatches).toEqual(colors.roles);
  expect(new Set(colors.swatches).size).toBe(6);
  // The toggles are named for their layers and pressed while the layer shows.
  await expect(page.getByRole("button", { name: "Parks" })).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Escape");
});

test("layers are drawn in the chart roles and the toggle shows and hides them", async ({ page }) => {
  await openLayers(page);
  const paths = page.locator(".leaflet-overlay-pane path");
  await expect(paths).toHaveCount(4 + 2); // four polygons, a line, and the stop (a circle marker path)
  await legendToggle(page).click();
  const swatch = await page
    .locator(".u-map-legend__swatch")
    .first()
    .evaluate((node) => getComputedStyle(node).backgroundColor);
  const strokes = await paths.evaluateAll((nodes) => nodes.map((node) => node.getAttribute("stroke")));
  expect(strokes).toContain(swatch);
  const events = page.evaluate(
    () =>
      new Promise((resolve) =>
        document.addEventListener("uniform:map-overlay", (event) => resolve(event.detail), { once: true }),
      ),
  );
  await page.getByRole("button", { name: "Parks" }).click();
  expect(await events).toEqual({ id: "parks", visible: false });
  await expect(paths).toHaveCount(5);
  await expect(page.getByRole("button", { name: "Parks" })).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator("[data-u-map-announcement]")).toHaveText("Parks hidden.");
  await page.getByRole("button", { name: "Parks" }).click();
  await expect(paths).toHaveCount(6);
  await expect(page.locator("[data-u-map-announcement]")).toHaveText("Parks shown on the map.");
});

test("a renderer that cannot draw layers still lists them and says so", async ({ page }) => {
  await open(page, { source: false });
  await page.evaluate((layers) => {
    const list = document.querySelector("u-map-list");
    list.options = {
      renderer: {
        id: "plain",
        mount(root, { onState }) {
          setTimeout(() => onState("ready"));
          return {
            select() {},
            preview() {},
            filter() {},
            setRecords() {},
            reload() {},
            resize() {},
            destroy() {},
          };
        },
      },
    };
    list.setOverlays(layers);
    return list.load();
  }, layers);
  await ready(page);
  await legendToggle(page).click();
  await expect(page.locator(".u-map-legend__item")).toHaveCount(6);
  await expect(page.locator(".u-map-legend__note")).toContainText("can’t draw layers");
});

for (const theme of ["dark", "light"])
  test(`the legend has no axe violations in the ${theme} theme`, async ({ page }) => {
    await openLayers(page, theme);
    await legendToggle(page).click();
    await expect(page.locator(".u-map-legend")).toBeVisible();
    const { violations } = await new AxeBuilder({ page }).include(".u-map__surface").analyze();
    expect(violations.map((violation) => violation.id)).toEqual([]);
  });
