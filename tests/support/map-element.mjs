import { expect } from "@playwright/test";
import { pattern } from "./kit-page.mjs";

// A page with <u-map-list> around the shipped map-list pattern, rendered by the Leaflet renderer, which needs
// no WebGL and no network: its stub source answers locally. The page is a real document (custom elements are
// not upgraded in one written with setContent), served by a route so scripts load from /dist as on a site.
export const markup = pattern("map-list")
  .replaceAll("../gallery/img/", "/dist/gallery/img/")
  .replaceAll("../media/", "/site/media/");
const stylesheets = ["design.css", "widgets.css", "map.css", "vendor/leaflet.css"];
const scripts = ["strings.js", "format.js", "map-list.js"];

// The element sits far below the fold, so it stays unloaded until a test loads it (or scrolls to it).
export async function openMapElement(
  page,
  { attributes = 'data-u-renderer="leaflet"', options = {}, source = true } = {},
) {
  await page.route("**/map-element-fixture.html", (route) =>
    route.fulfill({
      contentType: "text/html",
      body:
        `<!doctype html><html lang="en"><head><meta charset="utf-8" />` +
        stylesheets.map((name) => `<link rel="stylesheet" href="/dist/${name}" />`).join("") +
        scripts.map((name) => `<script src="/dist/${name}"></script>`).join("") +
        `</head><body class="u-root"><main><div style="block-size: 5000px"></div><u-map-list ${attributes}>${markup}</u-map-list></main></body></html>`,
    }),
  );
  await page.goto("/map-element-fixture.html");
  await page.evaluate(
    ([options, source]) => {
      document.querySelector("u-map-list").options = {
        ...(source ? { source: async () => ({ type: "FeatureCollection", features: [] }) } : {}),
        ...options,
      };
    },
    [options, source],
  );
}

export const mapReady = (page) =>
  expect(page.locator(".u-map__surface")).toHaveAttribute("data-u-state", "ready");
