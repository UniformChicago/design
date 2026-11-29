import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { openMapElement as open, mapReady as ready } from "./support/map-element.mjs";

// The marker grammar in a browser, through the Leaflet renderer (no WebGL, no network): price, price range,
// count, status glyph, selection and preview, every marker a 44px target.
const items = [
  {
    id: "a",
    title: "Maple",
    lat: 41.9,
    lng: -87.6,
    price: 310000,
    currency: "USD",
    status: "ok",
    statusLabel: "Active",
  },
  {
    id: "b",
    title: "Elm",
    lat: 41.9005,
    lng: -87.6005,
    price: 560000,
    currency: "USD",
    status: "ok",
    statusLabel: "Active",
  },
  {
    id: "c",
    title: "Oak",
    lat: 41.95,
    lng: -87.7,
    price: 425000,
    currency: "USD",
    status: "danger",
    statusLabel: "Sold",
  },
  { id: "d", title: "Ash", lat: 41.97, lng: -87.72 },
];
const openItems = async (page, theme = "dark") => {
  // Grouping depends on pixels: one width for every device.
  await page.setViewportSize({ width: 1280, height: 800 });
  await open(page);
  await page.evaluate((theme) => (document.documentElement.dataset.uTheme = theme), theme);
  await page.evaluate((items) => {
    const list = document.querySelector("u-map-list");
    list.setData(items);
    return list.load();
  }, items);
  await ready(page);
};
const range = "$310K–$560K";

test("markers say price, price range, count and status, at 44px or more", async ({ page }) => {
  await openItems(page);
  const markers = page.locator(".u-map-marker");
  // a and b overlap at the fitted zoom and say their range; c is one price; d has no price (a count of one
  // would be noise: it keeps its own label).
  await expect(markers).toHaveCount(3);
  await expect(markers.filter({ hasText: range })).toHaveCount(1);
  await expect(markers.filter({ hasText: "$425K" })).toHaveCount(1);
  const sizes = await markers.evaluateAll((nodes) =>
    nodes.map((node) => {
      const rect = node.getBoundingClientRect();
      return [rect.width, rect.height];
    }),
  );
  for (const size of sizes) expect(Math.min(...size)).toBeGreaterThanOrEqual(44);
  await expect(markers.filter({ hasText: range })).toHaveAttribute(
    "aria-label",
    "2 properties, $310,000–$560,000. Expand group. Active",
  );
  // Status carries a shape: the shared line-icon marker, not only a color.
  const sold = markers.filter({ hasText: "$425K" });
  await expect(sold).toHaveAttribute("aria-label", "Select Oak, $425,000. Sold");
  const glyph = await sold.locator(".u-status").evaluate((node) => ({
    clip: getComputedStyle(node, "::before").clipPath,
    role: node.getAttribute("data-u-status"),
  }));
  expect(glyph.clip).toMatch(/^polygon\(/);
  expect(glyph.role).toBe("danger");
});

test("a group zooms until its members separate; selection and preview mark a marker", async ({ page }) => {
  await openItems(page);
  const markers = page.locator(".u-map-marker");
  await markers.filter({ hasText: range }).click();
  await expect(markers.filter({ hasText: "$310K" })).toHaveCount(1);
  await expect(markers.filter({ hasText: "$560K" })).toHaveCount(1);
  await markers.filter({ hasText: "$560K" }).click();
  await expect(page.locator("[data-u-selection-title]")).toHaveText("Elm");
  await expect(markers.filter({ hasText: "$560K" })).toHaveAttribute("aria-pressed", "true");
  // Details cover the results pane; closing the details makes the card hoverable again.
  await page.locator("[data-u-map-back]").click();
  await page.locator('[data-u-record="a"] [data-u-select]').hover();
  await expect(markers.filter({ hasText: "$310K" })).toHaveAttribute("data-u-preview", "true");
});

for (const theme of ["dark", "light"])
  test(`markers have no axe violations in the ${theme} theme`, async ({ page }) => {
    await openItems(page, theme);
    await expect(page.locator(".u-map-marker").first()).toBeVisible();
    const { violations } = await new AxeBuilder({ page }).include(".u-map__canvas").analyze();
    expect(violations.map((violation) => violation.id)).toEqual([]);
  });
