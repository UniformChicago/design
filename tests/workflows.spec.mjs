import { readFileSync } from "node:fs";
import { test, expect } from "@playwright/test";
import { SITE } from "./support/browser.mjs";
import AxeBuilder from "@axe-core/playwright";
const base = SITE + "/playground/examples/";
// Where focus lands when details open: the sheet's heading on a phone (the sheet script's start point), the
// details region on a wider screen.
const details = (page) =>
  page.locator(page.viewportSize().width <= 700 ? "#map-sheet-title" : "#map-selection");
const dismissSelection = async (page) => {
  if (page.viewportSize().width <= 700) {
    await page.locator("#map-sheet-title").focus();
    await page.keyboard.press("Escape");
  } else await page.locator("[data-u-map-back]").click();
};
const leaveMobileDetails = async (page) => {
  if (await page.locator("[data-u-selection-facts]").isVisible()) await dismissSelection(page);
};
// Deterministic renderer tests do not depend on or consume the public tile service.
const testMapStyle = {
  version: 8,
  sources: {},
  layers: [{ id: "background", type: "background", paint: { "background-color": "#14212b" } }],
};
// The map renderer needs WebGL2. GPU-less CI browsers (Linux Firefox) may lack it; real browsers have it.
const requireWebGL2 = async (page) =>
  test.skip(
    !(await page.evaluate(() => Boolean(document.createElement("canvas").getContext("webgl2")))),
    "This browser build has no WebGL2, which the map renderer needs",
  );
test.beforeEach(async ({ page }) => {
  await page.route("https://tiles.openfreemap.org/styles/*", (route) =>
    route.fulfill({ contentType: "application/json", body: JSON.stringify(testMapStyle) }),
  );
});
// A view is chosen the way a person does: by pressing its segment (the radio under it is transparent).
async function chooseView(page, name) {
  const radio = page.getByRole("radio", { name, exact: true });
  await page.locator(".u-segmented__option").filter({ has: radio }).click();
  await expect(radio).toBeChecked();
}

async function visitMap(page) {
  await page.goto(base + "map-list.html");
  await expect(page.locator(".u-map__surface")).toHaveAttribute("data-u-state", /ready|list-only|error/);
  if (page.viewportSize().width < 768) await chooseView(page, "List");
}

for (const path of [
  "multi-step-intake.html",
  "status-dashboard.html",
  "searchable-collection.html",
  "component-states.html",
  "map-list.html",
])
  test(`${path || "onboarding"}: themes, accessibility and responsive layout`, async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("u-docs-theme", "light"));
    await page.goto(base + path);
    for (const theme of ["light", "dark"]) {
      if (theme === "dark")
        await page.getByRole("button", { name: /^Theme: Light\. Switch to Dark\.$/ }).click();
      const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
      expect(result.violations).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await page.screenshot({
        path: `test-results/workflow-${path ? path.replace(".html", "") : "onboarding"}-${theme}-${test.info().project.name}.png`,
        fullPage: true,
      });
    }
  });

test("workspace combines search and status filters and clears empty results", async ({ page }) => {
  await page.goto(base + "searchable-collection.html");
  await page.getByLabel("Find a document").fill("certificate");
  await expect(page.locator("#document-count")).toHaveText("1 record");
  await page.getByLabel("Status", { exact: true }).selectOption("requested");
  await expect(page.getByRole("heading", { name: "No matching documents" })).toBeVisible();
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(page.locator("#document-count")).toHaveText("3 records");
  await expect(page.getByLabel("Find a document")).toBeFocused();
});

test("full examples have one clear return to the Playground on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(base + "status-dashboard.html");
  await expect(page.locator(".u-app__nav")).toHaveCount(0);
  await page.getByRole("link", { name: "Back to Playground", exact: true }).click();
  await expect(page).toHaveURL(/\/playground\/#status-dashboard$/);
});

test("native dialog cancels with Escape, restores focus and confirms explicitly", async ({ page }) => {
  await page.goto(base + "component-states.html");
  const trigger = page.getByRole("button", { name: "Remove sample" });
  await trigger.click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByRole("button", { name: "Keep sample" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(trigger).toBeFocused();
  await trigger.click();
  await page.getByRole("button", { name: "Confirm example" }).click();
  await expect(page.locator("#dialog-result")).toHaveText("Example confirmed. No record was deleted.");
});

test("file selection announces metadata validation without uploading", async ({ page }) => {
  await page.goto(base + "component-states.html");
  await page
    .getByLabel("Choose a sample PDF")
    .setInputFiles({ name: "example.txt", mimeType: "text/plain", buffer: Buffer.from("example") });
  await expect(page.getByLabel("Choose a sample PDF")).toHaveAttribute("aria-invalid", "true");
  await page
    .getByLabel("Choose a sample PDF")
    .setInputFiles({ name: "example.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-example") });
  await expect(page.locator("#file-status")).toContainText("Selected locally, not uploaded");
  await expect(page.getByLabel("Choose a sample PDF")).toHaveAttribute("aria-invalid", "false");
});

test("collection sorting preserves filtering and announces direction", async ({ page }) => {
  await page.goto(base + "searchable-collection.html");
  const sort = page.getByRole("button", { name: "Document" });
  await sort.click();
  await expect(sort.locator("..")).toHaveAttribute("aria-sort", "ascending");
  await expect(page.locator("[data-u-row] [data-document-title]").first()).toHaveText(
    "Application checklist",
  );
  await sort.click();
  await expect(sort.locator("..")).toHaveAttribute("aria-sort", "descending");
  await expect(page.locator("[data-u-row] [data-document-title]").first()).toHaveText("Firm confirmation");
});

test("theme follows system until explicitly selected and persists", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto(base + "multi-step-intake.html");
  await expect(page.locator("html")).toHaveAttribute("data-u-theme", "dark");
  await page.getByRole("button", { name: /^Theme: System\. Switch to Light\.$/ }).click();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-u-theme", "light");
});

test("filters narrow the list and map, clear a hidden selection and offer Clear filter", async ({ page }) => {
  await requireWebGL2(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await visitMap(page);
  await expect(page.locator("[data-u-map-count]")).toHaveText("5 homes");
  const clear = page.locator(".u-map__chips [data-u-map-clear]");
  await expect(clear).toBeDisabled();
  await page.locator('[data-u-select="courtyard"]').click();
  await expect(page.locator('[data-u-select="courtyard"]')).toHaveAttribute("aria-current", "true");
  await page.getByLabel("Home type", { exact: true }).selectOption("Condo");
  await expect(page.locator("[data-u-map-count]")).toHaveText("1 home");
  await expect(clear).toBeEnabled();
  await expect(page.locator('[data-u-select="courtyard"]')).not.toHaveAttribute("aria-current", "true");
  await expect(page.locator("[data-u-selection-facts]")).toBeHidden();
  await page.getByLabel("Bedrooms", { exact: true }).selectOption("4");
  await expect(page.locator("[data-u-map-empty]")).toBeVisible();
  await page.locator("[data-u-map-empty]").getByRole("button", { name: "Clear filter" }).click();
  await expect(page.locator("[data-u-map-count]")).toHaveText("5 homes");
  await expect(clear).toBeDisabled();
  await page.getByLabel("Price", { exact: true }).selectOption({ label: "$600K to $900K" });
  await expect(page.locator("[data-u-map-count]")).toHaveText("3 homes");
  await clear.click();
  await page.getByLabel("Search by name or neighborhood").fill("canal");
  await expect(page.locator("[data-u-map-count]")).toHaveText("1 home");
  await expect(page.locator('[data-u-record="townhouse"]')).toBeVisible();
  await expect(page.locator('[data-u-record="bungalow"]')).toBeHidden();
});

test("marker selection reveals its card without scrolling the page", async ({ page }) => {
  await requireWebGL2(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await visitMap(page);
  await page.getByLabel("Home type", { exact: true }).selectOption("Two-flat");
  const marker = page.getByRole("button", { name: "Select The Limestone Two-Flat Greystone, $890,000" });
  await marker.scrollIntoViewIfNeeded();
  const before = await page.evaluate(() => ({ x: scrollX, y: scrollY }));
  await marker.click();
  const geometry = await page.locator(".u-map__results").evaluate((pane) => {
    const card = pane.querySelector('[data-u-record="greystone"]').getBoundingClientRect();
    const bounds = pane.getBoundingClientRect();
    return {
      top: card.top,
      bottom: card.bottom,
      paneTop: bounds.top + pane.clientTop,
      paneBottom: bounds.top + pane.clientTop + pane.clientHeight,
      scroll: pane.scrollTop,
    };
  });
  await expect(page.locator("[data-u-selection-title]")).toHaveText("The Limestone Two-Flat Greystone");
  await page.locator("[data-u-map-back]").click();
  expect(geometry.top).toBeGreaterThanOrEqual(geometry.paneTop - 1);
  expect(geometry.bottom).toBeLessThanOrEqual(geometry.paneBottom + 1);
  expect(await page.evaluate(() => ({ x: scrollX, y: scrollY }))).toEqual(before);
});

// The renderer's state is driven through the controller: the page keeps no developer controls.
const setMapState = (page, state) =>
  page.evaluate(
    (value) => UniformMapList.mount(document.querySelector("[data-u-map-list]")).setState(value),
    state,
  );

test("map failure and retry preserve filters and selection", async ({ page }) => {
  await requireWebGL2(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await visitMap(page);
  await expect(page.locator(".u-map__surface")).toHaveAttribute("data-u-state", "ready");
  await page.getByLabel("Home type", { exact: true }).selectOption("House");
  await page.locator('[data-u-select="courtyard"]').click();
  await setMapState(page, "loading");
  await expect(page.locator(".u-map__surface")).toHaveAttribute("aria-busy", "true");
  await setMapState(page, "error");
  await expect(page.locator('[data-u-select="courtyard"]')).toHaveAttribute("aria-current", "true");
  await expect(page.locator(".u-map__canvas")).toBeHidden();
  await page.locator("[data-u-map-back]").click();
  await page.getByRole("button", { name: "Retry map" }).click();
  await setMapState(page, "ready");
  await expect(page.locator(".u-map__canvas")).toBeVisible();
  await expect(page.getByLabel("Home type", { exact: true })).toHaveValue("House");
  await expect(page.locator('[data-u-select="courtyard"]')).toHaveAttribute("aria-current", "true");
});

test("provider style failure retries the request and preserves selection", async ({ page }) => {
  await requireWebGL2(page);
  let failed = true;
  let requests = 0;
  await page.route("https://tiles.openfreemap.org/styles/*", async (route) => {
    requests++;
    if (failed) await route.fulfill({ status: 503, body: "Unavailable" });
    else await route.fulfill({ contentType: "application/json", body: JSON.stringify(testMapStyle) });
  });
  await page.setViewportSize({ width: 1280, height: 900 });
  await visitMap(page);
  await page.locator('[data-u-select="courtyard"]').click();
  await page.locator("[data-u-map-back]").click();
  await expect(page.getByRole("heading", { name: "The map couldn’t load" })).toBeVisible();
  failed = false;
  await page.getByRole("button", { name: "Retry map" }).click();
  await expect(page.locator(".u-map__surface")).toHaveAttribute("data-u-state", "ready");
  await expect(page.locator(".maplibregl-canvas")).toBeVisible();
  await expect(
    page.getByRole("button", { name: /^Select The Cedar & Glass Courtyard Residence/ }),
  ).toHaveAttribute("aria-pressed", "true");
  expect(requests).toBe(2);
});

test("nearby homes expand into individual markers and regroup when zoomed out", async ({ page }) => {
  await requireWebGL2(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await visitMap(page);
  // A group names its count and its members' price range, then the action.
  // At this width the list pane leaves room for the map to group two or three homes.
  const cluster = page.getByRole("button", {
    name: /^[23] properties, \$515,000–\$(765|890),000\. Expand group$/,
  });
  await cluster.focus();
  await page.keyboard.press("Enter");
  const condo = page.getByRole("button", {
    name: "Select The Lakeshore Mid-Rise Residence, $515,000",
    exact: true,
  });
  const remainder = page.getByRole("button", {
    name: "2 properties, $515,000–$765,000. Expand group",
    exact: true,
  });
  await expect.poll(async () => (await condo.isVisible()) || (await remainder.isVisible())).toBe(true);
  if (await remainder.isVisible()) await remainder.click();
  await expect(condo).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await condo.click();
  await expect(page.locator("[data-u-selection-title]")).toHaveText("The Lakeshore Mid-Rise Residence");
  // Desktop details keep the map visible; Show map restores the list and retains selection.
  await page.getByRole("button", { name: "Show map", exact: true }).click();
  // Zoom out a step at a time, as a person would, until the two homes regroup (at most three steps).
  await expect(condo).toBeVisible();
  const zoomOut = page.getByRole("button", { name: "Zoom out", exact: true });
  const regrouped = page.getByRole("button", {
    name: /[23] properties, \$515,000–\$(765|890),000. Expand group/,
    exact: false,
  });
  for (let step = 0; step < 6 && !(await regrouped.isVisible()); step++) {
    await zoomOut.click();
    await regrouped.waitFor({ state: "visible", timeout: 500 }).catch(() => {});
  }
  await expect(regrouped).toBeVisible();
  await expect(regrouped).toHaveAttribute("aria-pressed", "true");
  await page.getByLabel("Home type", { exact: true }).selectOption("House");
  await expect(
    page.getByRole("button", { name: "Select The Northfield Brick Bungalow, $645,000" }),
  ).toBeVisible();
  await expect(page.locator("[data-u-map-count]")).toHaveText("2 homes");
});

for (const width of [390, 1280]) {
  test(`controls share heights and toolbar alignment at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const path of ["map-list.html", "searchable-collection.html"]) {
      await page.goto(base + path);
      const boxes = await page
        .locator(path === "map-list.html" ? ".u-map__bar" : ".u-toolbar")
        .first()
        .evaluate((toolbar) =>
          // A segmented switcher is one control: its track is measured, not the radios inside it.
          [...toolbar.querySelectorAll("input:not(.u-segmented__input), select, button, .u-segmented__track")]
            .filter((control) => control.getClientRects().length)
            .map((control) => {
              const { top, bottom, height } = control.getBoundingClientRect();
              return { top, bottom, height, track: control.matches(".u-segmented__track") };
            }),
        );
      for (const box of boxes) {
        if (box.track) expect(box.height).toBeGreaterThanOrEqual(47.5);
        else expect(box.height).toBeCloseTo(48, 0);
      }
      if (width === 1280) {
        for (const box of boxes) {
          if (box.track) expect(box.bottom).toBeCloseTo(boxes[0].bottom, 0);
          else {
            expect(box.top).toBeCloseTo(boxes[0].top, 0);
            expect(box.bottom).toBeCloseTo(boxes[0].bottom, 0);
          }
        }
      }
    }
  });
}

test("table bottom border is consistent after filtering and sorting", async ({ page }) => {
  await page.goto(base + "searchable-collection.html");
  async function checkLastRow() {
    const borders = await page
      .locator("[data-u-row]:visible")
      .last()
      .evaluate((row) => [...row.children].map((cell) => getComputedStyle(cell).borderBottomWidth));
    expect(borders).toEqual(["0px", "0px", "0px", "0px"]);
  }
  await checkLastRow();
  await page.getByRole("button", { name: "Document" }).click();
  await checkLastRow();
  await page.getByLabel("Status", { exact: true }).selectOption("ready");
  await checkLastRow();
});
test("property summary shows matching details and remembers shortlist choices across selections", async ({
  page,
}) => {
  await visitMap(page);
  await page.locator('[data-u-select="courtyard"]').click();
  await expect(page.locator("[data-u-selection-price]")).toHaveText("$1,180,000");
  await expect(page.locator("[data-u-selection-layout]")).toHaveText("3 bd · 2.5 ba · 2,350 sq ft");
  await expect(page.locator("[data-u-selection-description]")).toContainText("courtyard house");
  await page.getByRole("button", { name: "Save property", exact: true }).click();
  await expect(page.getByRole("button", { name: "Saved to shortlist" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.locator("[data-u-map-saved]")).toHaveText("1");
  await leaveMobileDetails(page);
  await page.locator('[data-u-select="condo"]').click();
  await expect(page.locator("[data-u-selection-layout]")).toHaveText("2 bd · 2 ba · 1,280 sq ft");
  await expect(page.getByRole("button", { name: "Save property", exact: true })).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await leaveMobileDetails(page);
  await page.locator('[data-u-select="courtyard"]').click();
  await page.getByRole("button", { name: "Saved to shortlist" }).click();
  await expect(page.locator("[data-u-map-selection]")).toContainText(
    "Removed The Cedar & Glass Courtyard Residence from shortlist. 0 saved.",
  );
  await expect(page.locator("[data-u-map-saved]")).toHaveText("0");
});

test("sortable headings match the typography of other column headings", async ({ page }) => {
  await page.goto(base + "searchable-collection.html");
  const styles = await page.locator(".u-table thead").evaluate((head) =>
    [...head.querySelectorAll("th")].map((cell) => {
      const style = getComputedStyle(cell.querySelector("button") || cell);
      return Object.fromEntries(
        ["fontFamily", "fontSize", "fontWeight", "lineHeight", "letterSpacing", "textTransform", "color"].map(
          (property) => [property, style[property]],
        ),
      );
    }),
  );
  for (const style of styles) expect(style).toEqual(styles[0]);
  expect(styles[0].textTransform).toBe("none");
});

test("workspace cards stack independently without gaps from the neighboring column", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(base + "searchable-collection.html");
  const columns = await page.locator(".u-columns > .u-stack").evaluateAll((stacks) =>
    stacks.map((stack) => {
      const cards = [...stack.children].map((card) => card.getBoundingClientRect());
      return {
        actualGap: cards[1].top - cards[0].bottom,
        expectedGap: parseFloat(getComputedStyle(stack).rowGap),
      };
    }),
  );
  expect(columns).toHaveLength(2);
  for (const column of columns) expect(column.actualGap).toBeCloseTo(column.expectedGap, 0);
});

for (const width of [390, 1280]) {
  test(`listing photos and complete details remain accessible at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await visitMap(page);
    if (width < 1024) await chooseView(page, "List");
    for (const [id, count] of [
      ["courtyard", 3],
      ["bungalow", 5],
      ["condo", 3],
    ]) {
      await page.locator(`[data-u-select="${id}"]`).click();
      await expect(page.locator(".u-map__sheet .u-gallery figure")).toHaveCount(count);
      await expect(page.locator("[data-u-selection-price]")).toBeVisible();
      // The details are one continuous document with Save property outside its scroll viewport.
      const save = page.getByRole("button", { name: "Save property" });
      await expect(save).toBeInViewport();
      const facts = page.locator("[data-u-selection-facts]");
      await facts.evaluate((pane) => pane.scrollTo({ top: pane.scrollHeight, behavior: "instant" }));
      await expect(page.locator("[data-u-selection-layout]")).toBeInViewport();
      if (width <= 700)
        expect((await page.locator(".u-sheet__dialog").boundingBox()).height).toBeCloseTo(900, 2);
      await leaveMobileDetails(page);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}

test("every home in the explorer has its own photo", async ({ page }) => {
  await visitMap(page);
  const sources = await page
    .locator(".u-map__results [data-u-record] .u-card__media img")
    .evaluateAll((images) => images.map((image) => image.getAttribute("src")));
  expect(sources).toHaveLength(5);
  expect(new Set(sources).size).toBe(5);
  for (const src of sources) expect(src).toMatch(/^(?:\.\.\/)+media\//);
  const all = await page
    .locator("[data-u-photos] img")
    .evaluateAll((images) => images.map((image) => image.getAttribute("src")));
  expect(new Set(all).size).toBe(all.length);
});

test("the page carries one example-data note and no developer reference", async ({ page }) => {
  await visitMap(page);
  await expect(page.getByText("Example data · AI-generated photos")).toHaveCount(1);
  await expect(page.getByText("Pattern reference")).toHaveCount(0);
  await expect(page.getByText("Pattern · property explorer")).toHaveCount(0);
  await expect(page.locator(".u-card__sample, [data-u-state] figcaption")).toHaveCount(0);
});

test("the search layout keeps the list and the details above the fold at 1280", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await visitMap(page);
  await expect(page.locator("[data-u-map-count]")).toHaveText("5 homes");
  await expect(page.locator("[data-u-map-search]")).toBeVisible();
  const fits = await page.locator(".u-map__results [data-u-record]").evaluateAll((cards) => {
    const pane = document.querySelector(".u-map__results").getBoundingClientRect();
    return cards.map((card) => {
      const box = card.getBoundingClientRect();
      return box.top >= pane.top - 1 && box.bottom <= pane.bottom + 1 && box.bottom <= innerHeight;
    });
  });
  expect(fits.filter(Boolean).length).toBeGreaterThanOrEqual(2);
  // The headline, the shortlist count, the price chip order: price first inside each card.
  const first = page.locator('[data-u-record="bungalow"] .u-card__body').first();
  expect(
    await first.evaluate((body) => body.firstElementChild.querySelector(".u-card__price") !== null),
  ).toBe(true);
  await page.locator('[data-u-select="bungalow"]').click();
  await expect(page.locator(".u-map__sheet")).toBeVisible();
  const panel = await page.locator(".u-map__sheet").boundingBox();
  expect(panel.y).toBeGreaterThanOrEqual(0);
  expect(panel.y + panel.height).toBeLessThanOrEqual(720);
  await expect(page.getByRole("button", { name: "Save property" })).toBeInViewport();
  await expect(page.locator("[data-u-selection-title]")).toBeInViewport();
});

// The details are an abbreviated view: the way to the full property page has to stay in them.
test("selected details link to that home's full property page", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await visitMap(page);
  for (const id of ["bungalow", "courtyard"]) {
    await page.locator(`[data-u-select="${id}"]`).click();
    const full = page.locator(".u-map__sheet").getByRole("link", { name: "View full details" });
    await expect(full).toBeVisible();
    // The Playground routes a property page to its own address; a page opened directly links the file.
    await expect(full).toHaveAttribute("href", new RegExp(`property-${id}(\\.html)?$`));
    await page.locator("[data-u-map-back]").click();
  }
});

test("on a phone the map comes first, the list peeks and a Map | List pill sits at the bottom", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(base + "map-list.html");
  const pill = page.locator(".u-map__views");
  await expect(pill).toBeVisible();
  const box = await pill.boundingBox();
  expect(box.y + box.height).toBeGreaterThan(844 * 0.8);
  expect(box.y + box.height).toBeLessThanOrEqual(844);
  await expect(page.locator(".u-map__surface")).toBeVisible();
  await expect(page.locator(".u-map__surface")).toHaveAttribute("data-u-state", "ready");
  await expect(page.locator('[data-u-record="bungalow"]')).toBeHidden();
  await chooseView(page, "List");
  await expect(page.locator(".u-map__surface")).toBeHidden();
  await expect(page.locator('[data-u-record="greystone"]')).toBeAttached();
  await chooseView(page, "Map");
  await expect(page.locator(".u-map__surface")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("property cards select from their photo or text and support keyboard activation", async ({ page }) => {
  await visitMap(page);
  const card = page.locator('[data-u-record="courtyard"]');
  await card.scrollIntoViewIfNeeded();
  const photo = card.locator(".u-card__media img");
  await photo.scrollIntoViewIfNeeded();
  const box = await photo.boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(page.locator("[data-u-selection-title]")).toHaveText("The Cedar & Glass Courtyard Residence");
  const link = card.locator("[data-u-select]");
  await dismissSelection(page);
  await link.focus();
  await page.keyboard.press("Enter");
  await expect(link).toHaveAttribute("aria-current", "true");
  await expect(card).toHaveAttribute("data-u-state", "selected");
  await expect(card.locator(".u-card__selected")).toHaveCount(0);
});

test("property results scroll with hidden scrollbar chrome", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await visitMap(page);
  const state = await page.locator(".u-map__results").evaluate((list) => {
    const cards = list.querySelectorAll("[data-u-record]");
    list.scrollTo({ top: cards[1].offsetTop - cards[0].offsetTop, behavior: "instant" });
    return { scrollbar: getComputedStyle(list).scrollbarWidth, scrolled: list.scrollTop };
  });
  expect(state.scrollbar).toBe("none");
  expect(state.scrolled).toBeGreaterThan(0);
});

test("native scrolling snaps gently, contains result scrolling and honors reduced motion", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await visitMap(page);
  const scrolling = () =>
    page.locator(".u-map__results").evaluate((list) => {
      const style = getComputedStyle(list);
      return {
        snap: style.scrollSnapType,
        chaining: style.overscrollBehaviorY,
        behavior: style.scrollBehavior,
      };
    });
  // Browsers serialize the default proximity strictness as just the axis.
  expect(await scrolling()).toEqual({ snap: "y", chaining: "contain", behavior: "smooth" });
  await expect(page.locator(".u-map__results > .u-card").first()).toHaveCSS("scroll-snap-align", "start");
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await scrolling()).toEqual({ snap: "none", chaining: "contain", behavior: "auto" });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.getByLabel("Home type", { exact: true })).toHaveCSS("font-size", "16px");
  await expect(page.getByLabel("Home type", { exact: true })).toHaveCSS("touch-action", "manipulation");
});

test("selection without coordinates explains the unchanged map and still opens details", async ({ page }) => {
  await requireWebGL2(page);
  await visitMap(page);
  // A listing whose location is not known yet: it stays in the list and its details still open.
  await page.locator('[data-u-record="townhouse"]').evaluate((card) => {
    card.removeAttribute("data-lat");
    card.removeAttribute("data-lng");
  });
  await page.locator('[data-u-select="townhouse"]').click();
  await expect(page.locator("[data-u-selection-title]")).toHaveText("The Charcoal & Brick Rowhouse");
  if (page.viewportSize().width < 768) {
    await expect(page.locator("[data-u-map-location-status]")).not.toHaveAttribute("hidden", "");
    await expect(page.locator("[data-u-map-selection]")).toContainText("Location unknown");
  } else {
    await dismissSelection(page);
    await expect(page.locator("[data-u-map-location-status]")).toBeVisible();
  }
  await expect(page.locator("[data-u-map-location-status]")).toContainText("Location unknown");
  await expect(page.locator("[data-u-selection-price]")).toHaveText("$765,000");
  await expect(page.locator(".u-map__canvas")).toHaveAttribute("aria-hidden", "true");
  await leaveMobileDetails(page);
  if (page.viewportSize().width < 768) await chooseView(page, "List");
  await page.locator('[data-u-select="courtyard"]').click();
  await expect(page.locator("[data-u-map-location-status]")).toBeHidden();
  await expect(page.locator(".u-map__canvas")).toHaveAttribute("aria-hidden", "false");
});

test("the first result card and map align at the top of the explorer", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await visitMap(page);
  const card = await page.locator(".u-map__results > .u-card").first().boundingBox();
  const map = await page.locator(".u-map__surface").boundingBox();
  expect(card.y).toBeCloseTo(map.y, 0);
});

test("property context actions support right-click, keyboard navigation and touch openers", async ({
  page,
}) => {
  await visitMap(page);
  const trigger = page.locator('[data-u-select="courtyard"]');
  await trigger.click({ button: "right" });
  const menu = page.getByRole("menu", { name: "Property actions" });
  await expect(menu).toBeVisible();
  await expect(menu.getByRole("menuitem", { name: "View details" })).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  // Saving from the menu changes the shortlist and leaves the details closed.
  await expect(page.locator(".u-toast__message")).toHaveText("Saved to shortlist.");
  await expect(page.locator("[data-u-selection-facts]")).toBeHidden();
  await trigger.focus();
  await page.keyboard.press("Shift+F10");
  await expect(menu.getByRole("menuitem", { name: "Remove from shortlist" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
  await expect(trigger).not.toHaveAttribute("aria-current", "true");
  await page.locator('[data-u-record="courtyard"] .u-context-trigger').click();
  await menu.getByRole("menuitem", { name: "View details" }).click();
  await expect(details(page)).toBeFocused();
  // The closed menu keeps no position behind (the popover's toggle event clears it, a task later).
  await expect(page.locator("#property-context")).not.toHaveAttribute("style", /\S/);
});

test("expanding document details preserves every column position and width", async ({ page }) => {
  await page.goto(base + "searchable-collection.html");
  const geometry = () =>
    page.locator(".u-table thead th").evaluateAll((cells) =>
      cells.map((cell) => {
        const { x, width } = cell.getBoundingClientRect();
        // Reaching a row can scroll the table sideways; measure columns within that scroll.
        return { x: x + cell.closest(".u-table").scrollLeft, width };
      }),
    );
  const before = await geometry();
  await page
    .getByRole("button", { name: /File information/ })
    .first()
    .click();
  expect(await geometry()).toEqual(before);
});

test("mobile property photos stay large and scroll without moving the close control", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await visitMap(page);
  await chooseView(page, "List");
  await page.locator('[data-u-select="courtyard"]').click();
  const photos = page.locator(".u-map__sheet .u-gallery__photos");
  await photos.scrollIntoViewIfNeeded();
  const width = await photos.evaluate((element) => element.clientWidth);
  const sizes = await photos
    .locator("figure")
    .evaluateAll((figures) => figures.map((figure) => figure.getBoundingClientRect().width));
  expect(sizes).toHaveLength(3);
  for (const size of sizes) expect(size).toBeCloseTo(width, 0);
  const close = page.locator(".u-map__sheet .u-overlay__close");
  const closePosition = () =>
    close.evaluate((button) => {
      const bounds = button.getBoundingClientRect();
      const sheet = button.closest(".u-map__sheet").getBoundingClientRect();
      return { x: bounds.x - sheet.x, width: bounds.width, height: bounds.height };
    });
  const before = await closePosition();
  await photos.evaluate((element) => {
    element.scrollLeft = element.scrollWidth;
  });
  await expect.poll(() => photos.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0);
  // A partial swipe must settle on a complete photo even with reduced motion.
  const snap = await photos.evaluate((element) => {
    element.scrollLeft = 0;
    const stride =
      element.children[1].getBoundingClientRect().left - element.children[0].getBoundingClientRect().left;
    element.scrollLeft = stride * 0.7;
    return stride;
  });
  await expect.poll(() => photos.evaluate((element) => element.scrollLeft)).toBeCloseTo(snap, 0);
  expect(await closePosition()).toEqual(before);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("first mobile selection in map and list reveals details and can reopen after dismiss", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(base + "map-list.html");
  await expect(page.locator(".u-map__layout")).toHaveAttribute("data-u-view", "both");
  await expect(page.locator("[data-u-selection-facts]")).toBeHidden();
  await chooseView(page, "List");
  for (const id of ["courtyard", "condo"]) {
    await page.locator(`[data-u-select="${id}"]`).click();
    await expect(page.locator("[data-u-selection-facts]")).toBeVisible();
    await expect(details(page)).toBeFocused();
    const panel = await page.locator(".u-map__sheet").boundingBox();
    expect(panel.y).toBeGreaterThanOrEqual(0);
    // The sheet opens at its peek: its top is within the upper 60% of the screen, so the details show.
    expect(panel.y).toBeLessThan(844 * 0.6);
    await dismissSelection(page);
    await expect(page.locator("[data-u-selection-facts]")).toBeHidden();
  }
});

// A stacked table turns into cards inside its own container: no sideways scroll at phone widths, and the one
// sort control stays a full-size, reachable button above the cards.
const checkStacks = async (page) => {
  const stacks = page.locator(".u-table--stack");
  expect(await stacks.count()).toBeGreaterThan(0);
  for (const stack of await stacks.all()) {
    const { clientWidth, scrollWidth } = await stack.evaluate((el) => ({
      clientWidth: el.clientWidth,
      scrollWidth: el.scrollWidth,
    }));
    expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
    const sort = stack.locator(".u-sort").first();
    if (!(await sort.count())) continue;
    await sort.scrollIntoViewIfNeeded();
    const box = await sort.boundingBox();
    expect(box.height).toBeGreaterThanOrEqual(44);
    // Clickable: the point at its center belongs to the button, nothing covers it.
    expect(
      await sort.evaluate((el) => {
        const r = el.getBoundingClientRect();
        return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
      }),
    ).toBe(true);
  }
};

for (const width of [320, 390]) {
  test(`stacked tables fit ${width}px with a reachable sort control`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(base + "searchable-collection.html");
    await checkStacks(page);
    const thead = page.locator(".u-table--stack thead").first();
    expect(await thead.evaluate((el) => getComputedStyle(el).display)).toBe("block");
    await page.goto("/dist/vars.css");
    await page.setContent(
      `<!doctype html><html lang="en" data-u-theme="dark"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /><link rel="stylesheet" href="/dist/design.css" /></head><body class="u-root"><main>${readFileSync(new URL("../catalog/examples/table.html", import.meta.url), "utf8")}</main></body></html>`,
      { waitUntil: "load" },
    );
    await checkStacks(page);
  });
}

// A page that follows the device theme without setting data-u-theme (an adopter page, or a fresh scaffold)
// still gets the matching basemap, and switches with the device.
test("with no data-u-theme the basemap follows the device theme", async ({ page }) => {
  const styles = [];
  await page.route("https://tiles.openfreemap.org/styles/*", (route) => {
    styles.push(new URL(route.request().url()).pathname.split("/").pop());
    return route.fulfill({ contentType: "application/json", body: JSON.stringify(testMapStyle) });
  });
  await page.route("**/playground/examples/map-list.html", async (route) => {
    const response = await route.fetch();
    const body = (await response.text()).replace(
      /<script[^>]*src="[^"]*theme\.js[^"]*"[^>]*><\/script>/g,
      "",
    );
    await route.fulfill({ response, body });
  });
  await page.emulateMedia({ colorScheme: "light" });
  await visitMap(page);
  await requireWebGL2(page);
  expect(await page.evaluate(() => document.documentElement.hasAttribute("data-u-theme"))).toBe(false);
  await expect.poll(() => styles.at(-1)).toBe("positron");
  await page.emulateMedia({ colorScheme: "dark" });
  await expect.poll(() => styles.at(-1)).toBe("dark");
});

// Below 64em the map and list are one view at a time. A tablet keeps a peek row over the map that clears the
// pinned Map | List switch; a phone's map view is the map alone once it is live.
test("a tablet's peek row clears the Map | List switch, and a phone's map view is the map alone", async ({
  page,
}) => {
  await requireWebGL2(page);
  for (const [width, peek] of [
    [768, true],
    [390, false],
  ]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(base + "map-list.html");
    await expect(page.locator(".u-map__surface")).toHaveAttribute("data-u-state", "ready");
    const results = page.locator(".u-map__results");
    if (!peek) {
      await expect(results).toBeHidden();
      continue;
    }
    const [card, views] = await Promise.all([
      results.locator(".u-card").first().boundingBox(),
      page.locator(".u-map__views").boundingBox(),
    ]);
    expect(card.y + card.height).toBeLessThanOrEqual(views.y - 8);
  }
});
