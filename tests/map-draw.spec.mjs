import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { openMapElement as open, mapReady as ready } from "./support/map-element.mjs";

// Draw-to-filter, through the Leaflet renderer (no WebGL, no network: its source is a stub). The area tools are
// map-draw.js, which must not be requested until the toggle is first used.
const attributes = 'data-u-renderer="leaflet" data-u-draw';
const toggle = (page) => page.getByRole("button", { name: "Filter by area" });
const count = (page) => page.locator("[data-u-map-count]");
const listen = (page) =>
  page.evaluate(() => {
    window.areas = [];
    document.addEventListener("uniform:map-area", (event) => window.areas.push(event.detail));
  });
const opened = async (page) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const requested = [];
  page.on("request", (request) => requested.push(new URL(request.url()).pathname));
  await open(page, { attributes });
  await page.evaluate(() => document.querySelector("u-map-list").load());
  await ready(page);
  await listen(page);
  return requested;
};
// A drag across the map, in page pixels.
const drag = async (page, points) => {
  await page.mouse.move(points[0][0], points[0][1]);
  await page.mouse.down();
  for (const [x, y] of points.slice(1)) await page.mouse.move(x, y, { steps: 3 });
  await page.mouse.up();
};
const canvasBox = async (page) => {
  const canvas = page.locator(".u-map__canvas");
  await canvas.scrollIntoViewIfNeeded();
  return canvas.boundingBox();
};

test("the draw part is fetched only when the toggle is first used", async ({ page }) => {
  const requested = await opened(page);
  await expect(toggle(page)).toHaveAttribute("aria-expanded", "false");
  expect(requested.some((path) => path.endsWith("map-draw.js"))).toBe(false);
  await toggle(page).click();
  await expect(page.getByRole("button", { name: "Search this area" })).toBeVisible();
  expect(requested.filter((path) => path.endsWith("map-draw.js"))).toHaveLength(1);
  await expect(toggle(page)).toHaveAttribute("aria-expanded", "true");
  // Closing and opening again fetches nothing more.
  await toggle(page).click();
  await toggle(page).click();
  expect(requested.filter((path) => path.endsWith("map-draw.js"))).toHaveLength(1);
});

test("without the attribute there is no area toggle", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await open(page);
  await page.evaluate(() => document.querySelector("u-map-list").load());
  await ready(page);
  await expect(toggle(page)).toHaveCount(0);
});

test("Search this area filters to the view from the keyboard, and Clear area undoes it", async ({ page }) => {
  await opened(page);
  await expect(count(page)).toHaveText("5 properties · 4 on map");
  // Zoom in on the middle of the results so the view holds only some of them.
  for (let n = 0; n < 4; n++) await page.getByRole("button", { name: "Zoom in" }).click();
  await toggle(page).focus();
  await page.keyboard.press("Enter");
  const search = page.getByRole("button", { name: "Search this area" });
  await search.focus();
  await page.keyboard.press("Enter");
  const shown = await page.locator("[data-u-record]:not([hidden])").count();
  expect(shown).toBeLessThan(4);
  await expect(count(page)).toHaveText(
    shown === 1 ? "1 property in this area" : `${shown} properties in this area`,
  );
  // The count is a polite status, so the change is announced.
  expect(await count(page).getAttribute("role")).toBe("status");
  const detail = await page.evaluate(() => window.areas.at(-1));
  expect(detail).toMatchObject({ cleared: false, shape: "view", count: shown });
  expect(detail.geometry.type).toBe("Polygon");
  expect(detail.geometry.coordinates[0]).toHaveLength(5);
  expect(detail.ids).toHaveLength(shown);
  const clear = page.getByRole("button", { name: "Clear area" });
  await clear.focus();
  await page.keyboard.press("Enter");
  await expect(count(page)).toHaveText("5 properties · 4 on map");
  const cleared = await page.evaluate(() => window.areas.at(-1));
  expect(cleared).toMatchObject({ cleared: true, shape: null, geometry: null, count: 5 });
  await expect(clear).toBeHidden();
  // Focus lands on a control that is still there.
  await expect(search).toBeFocused();
});

// The records inside a ring, worked out here and not by the kit: the cards' own coordinates against the ring.
const inRing = (page, ring) =>
  page.evaluate((ring) => {
    const crosses = ([lat, lng]) => {
      let within = false;
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [xi, yi] = ring[i];
        const [xj, yj] = ring[j];
        if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) within = !within;
      }
      return within;
    };
    return [...document.querySelectorAll("[data-u-record][data-lat]")]
      .filter((card) => crosses([+card.dataset.lat, +card.dataset.lng]))
      .map((card) => card.dataset.uRecord)
      .sort();
  }, ring);

test("a polygon dragged on the map filters the list and the event carries its geometry", async ({ page }) => {
  await opened(page);
  await toggle(page).click();
  const polygon = page.getByRole("button", { name: "Draw an area" });
  await polygon.click();
  await expect(polygon).toHaveAttribute("aria-pressed", "true");
  const box = await canvasBox(page);
  const [left, top, right, bottom] = [
    box.x + 10,
    box.y + 10,
    box.x + box.width - 10,
    box.y + box.height - 10,
  ];
  // Everything but the corner the tools sit in.
  await drag(page, [
    [left + 320, top],
    [right, top],
    [right, bottom],
    [left, bottom],
    [left, top + 170],
    [left + 320, top + 170],
  ]);
  await expect(polygon).toHaveAttribute("aria-pressed", "false");
  const detail = await page.evaluate(() => window.areas.at(-1));
  expect(detail).toMatchObject({ cleared: false, shape: "polygon" });
  expect(detail.geometry.type).toBe("Polygon");
  const ring = detail.geometry.coordinates[0];
  expect(ring.length).toBeGreaterThanOrEqual(6);
  expect(ring[0]).toEqual(ring.at(-1));
  // The ids are the records inside the drawn ring, found independently of the kit.
  const expected = await inRing(page, ring);
  expect([...detail.ids].sort()).toEqual(expected);
  expect(detail.count).toBeGreaterThan(0);
  await expect(count(page)).toHaveText(
    detail.count === 1 ? "1 property in this area" : `${detail.count} properties in this area`,
  );
  await expect(page.locator("[data-u-map-empty]")).toBeHidden();
  await expect(page.locator(".u-map-draw__shape")).toHaveAttribute("d", /^M.*Z$/);
  // A small polygon over the empty corner leaves none, and says so.
  await page.getByRole("button", { name: "Clear area" }).click();
  await polygon.click();
  await drag(page, [
    [right - 40, bottom - 40],
    [right - 10, bottom - 40],
    [right - 10, bottom - 10],
    [right - 40, bottom - 10],
  ]);
  const empty = await page.evaluate(() => window.areas.at(-1));
  expect(empty.count).toBe(0);
  await expect(page.locator("[data-u-map-empty]")).toBeVisible();
});

test("a radius dragged from a center filters by distance and reports it", async ({ page }) => {
  await opened(page);
  await toggle(page).click();
  await page.getByRole("button", { name: "Set a radius" }).click();
  const box = await canvasBox(page);
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await drag(page, [
    [x, y],
    [x + 40, y],
    [x + box.width / 2 - 10, y],
  ]);
  const detail = await page.evaluate(() => window.areas.at(-1));
  expect(detail.shape).toBe("radius");
  expect(detail.radius).toBeGreaterThan(0);
  expect(detail.center).toHaveLength(2);
  expect(detail.geometry.coordinates[0].length).toBeGreaterThan(32);
  await expect(count(page)).toHaveText(
    detail.count === 1 ? "1 property in this area" : `${detail.count} properties in this area`,
  );
  // The shape stays on the map when the map moves (it is placed again, not left behind).
  const before = await page.locator(".u-map-draw__shape").getAttribute("d");
  await page.getByRole("button", { name: "Zoom in" }).click();
  await expect.poll(() => page.locator(".u-map-draw__shape").getAttribute("d")).not.toBe(before);
});

test("an area too small to be one is refused with a message", async ({ page }) => {
  await opened(page);
  await toggle(page).click();
  await page.getByRole("button", { name: "Draw an area" }).click();
  const box = await canvasBox(page);
  await drag(page, [
    [box.x + box.width - 60, box.y + box.height - 60],
    [box.x + box.width - 58, box.y + box.height - 59],
  ]);
  await expect(page.locator(".u-map-draw__status")).toHaveText("That area was too small. Try again.");
  expect(await page.evaluate(() => window.areas.length)).toBe(0);
  await expect(count(page)).toHaveText("5 properties · 4 on map");
});

test("Escape cancels a tool, then closes the panel and returns focus to the toggle", async ({ page }) => {
  await opened(page);
  await toggle(page).click();
  const polygon = page.getByRole("button", { name: "Draw an area" });
  await polygon.click();
  await polygon.press("Escape");
  await expect(polygon).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator(".u-map-draw")).toBeVisible();
  await polygon.press("Escape");
  await expect(page.locator(".u-map-draw")).toBeHidden();
  await expect(toggle(page)).toBeFocused();
  await expect(toggle(page)).toHaveAttribute("aria-expanded", "false");
});

test("the area composes with the kind filter", async ({ page }) => {
  await opened(page);
  await toggle(page).click();
  await page.getByRole("button", { name: "Search this area" }).click();
  const all = (await page.evaluate(() => window.areas.at(-1))).count;
  expect(all).toBe(4);
  const options = await page.locator("[data-u-map-filter] option").allTextContents();
  await page.locator("[data-u-map-filter]").selectOption({ index: 1 });
  const narrowed = await page.locator("[data-u-record]:not([hidden])").count();
  expect(options.length).toBeGreaterThan(1);
  expect(narrowed).toBeLessThan(all);
  await expect(count(page)).toHaveText(
    narrowed === 1 ? "1 property in this area" : `${narrowed} properties in this area`,
  );
});

test("an adapter that cannot report its view gets a stated message, not a silent failure", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await open(page, { attributes: 'data-u-draw data-u-renderer="maplibre"', source: false });
  await page.evaluate(() => {
    const noop = () => {};
    // A renderer with the whole interface and no geo().
    document.querySelector("u-map-list").options = {
      providers: [
        {
          renderer: {
            mount: (canvas, options) => {
              queueMicrotask(() => options.onState("ready"));
              return {
                select: noop,
                preview: noop,
                filter: noop,
                setRecords: noop,
                reload: noop,
                resize: noop,
                destroy: noop,
              };
            },
          },
        },
      ],
    };
    return document.querySelector("u-map-list").load();
  });
  await ready(page);
  await toggle(page).click();
  await expect(page.locator(".u-map-draw__status")).toHaveText(
    "This map can’t report its view, so areas can’t be drawn here.",
  );
  for (const name of ["Draw an area", "Set a radius", "Search this area"])
    await expect(page.getByRole("button", { name })).toBeDisabled();
  expect(await page.evaluate(() => window.UniformErrors?.length ?? 0)).toBe(0);
});

for (const theme of ["light", "dark"]) {
  test(`the area tools have no axe violations in the ${theme} theme`, async ({ page }) => {
    await opened(page);
    await page.evaluate((theme) => (document.documentElement.dataset.uTheme = theme), theme);
    await toggle(page).click();
    await page.getByRole("button", { name: "Search this area" }).click();
    const results = await new AxeBuilder({ page }).include(".u-map__surface").analyze();
    expect(results.violations).toEqual([]);
  });
}
