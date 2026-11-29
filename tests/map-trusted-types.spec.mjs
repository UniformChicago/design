import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { SITE } from "./support/browser.mjs";
import { serveSiteMedia } from "./support/site-media.mjs";

// The map page in Trusted Types report-only mode. Kit-authored code must report nothing; whatever the
// vendored MapLibre runtime reports is third-party code and is listed here so the page owner knows which
// sinks a default policy has to cover (see docs/map-integration.md).
const testMapStyle = {
  version: 8,
  sources: {},
  layers: [{ id: "background", type: "background", paint: { "background-color": "#14212b" } }],
};
// Below 64em the map and the list are separate views; cards are chosen in the list.
const chooseList = async (page) => {
  if (page.viewportSize().width >= 768) return;
  const radio = page.getByRole("radio", { name: "List", exact: true });
  await page.locator(".u-segmented__option").filter({ has: radio }).click();
  await expect(radio).toBeChecked();
};
const KIT_SCRIPTS = /\/dist\/(?!vendor\/)|\/workflows\/[^/]*\.js/;

test("map page reports no Trusted Types violation from kit-authored scripts", async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== "chromium", "Trusted Types reporting exists in Chromium only");
  await page.route("https://tiles.openfreemap.org/styles/*", (route) =>
    route.fulfill({ contentType: "application/json", body: JSON.stringify(testMapStyle) }),
  );
  await page.route("**/playground/examples/map-list.html", async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      headers: {
        ...response.headers(),
        "Content-Security-Policy-Report-Only": "require-trusted-types-for 'script'",
      },
    });
  });
  await page.addInitScript(() => {
    window.__violations = [];
    document.addEventListener("securitypolicyviolation", (event) => {
      if (event.effectiveDirective !== "require-trusted-types-for") return;
      window.__violations.push({ sample: event.sample, file: event.sourceFile, line: event.lineNumber });
    });
  });
  await page.goto(SITE + "/playground/examples/map-list.html");
  test.skip(
    !(await page.evaluate(() => Boolean(document.createElement("canvas").getContext("webgl2")))),
    "This browser build has no WebGL2, which the map renderer needs",
  );
  await expect(page.locator(".u-map__surface")).toHaveAttribute("data-u-state", "ready");
  await expect(page.locator(".maplibregl-canvas")).toBeVisible();
  await page.getByRole("button", { name: "Zoom in", exact: true }).click();
  await page.getByRole("button", { name: "Fit all results", exact: true }).click();
  await chooseList(page);
  await page.locator('[data-u-select="courtyard"]').first().click();
  const violations = await page.evaluate(() => window.__violations);
  const kit = violations.filter((v) => KIT_SCRIPTS.test(v.file || ""));
  expect(kit).toEqual([]);
  // The one sink that remains is MapLibre creating its worker from a URL string.
  for (const violation of violations) {
    expect(violation.file).toContain("/dist/vendor/maplibre/");
    expect(violation.sample).toMatch(/^Worker constructor/);
  }
});

test("map page renders under enforced Trusted Types with the documented default policy", async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== "chromium", "Trusted Types enforcement exists in Chromium only");
  await page.route("https://tiles.openfreemap.org/styles/*", (route) =>
    route.fulfill({ contentType: "application/json", body: JSON.stringify(testMapStyle) }),
  );
  await serveSiteMedia(page);
  await page.route("**/playground/examples/map-list.html", async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      headers: { ...response.headers(), "Content-Security-Policy": "require-trusted-types-for 'script'" },
    });
  });
  const logged = [];
  page.on("pageerror", (error) => logged.push(String(error)));
  page.on("console", (message) => {
    if (message.type() === "error") logged.push(message.text());
  });
  await page.addInitScript(
    readFileSync(new URL("./fixtures/trusted-types-default-policy.js", import.meta.url), "utf8"),
  );
  await page.addInitScript(() => {
    window.__violations = [];
    document.addEventListener("securitypolicyviolation", (event) => {
      window.__violations.push({ sample: event.sample, file: event.sourceFile, line: event.lineNumber });
    });
  });
  await page.goto(SITE + "/playground/examples/map-list.html");
  test.skip(
    !(await page.evaluate(() => Boolean(document.createElement("canvas").getContext("webgl2")))),
    "This browser build has no WebGL2, which the map renderer needs",
  );
  await expect(page.locator(".u-map__surface")).toHaveAttribute("data-u-state", "ready");
  await expect(page.locator(".maplibregl-canvas")).toBeVisible();
  await page.getByRole("button", { name: "Zoom in", exact: true }).click();
  await chooseList(page);
  await page.locator('[data-u-select="courtyard"]').first().click();
  await expect(page.locator('[data-u-select="courtyard"]').first()).toHaveAttribute("aria-current", "true");
  expect(await page.evaluate(() => window.__violations)).toEqual([]);
  expect(logged).toEqual([]);
});
