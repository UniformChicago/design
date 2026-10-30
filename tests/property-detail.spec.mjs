import { readFileSync } from "node:fs";
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { SITE } from "./support/browser.mjs";

// The property detail pattern: one page per record of the shared example dataset (u-listing).
const data = JSON.parse(readFileSync(new URL("../site/data/draftline.json", import.meta.url), "utf8"));
const page_ = (id) => `${SITE}/workflows/property-${id}.html`;
const usd = (n) => `$${new Intl.NumberFormat("en-US").format(n)}`;
const bungalow = data.properties.find((p) => p.id === "bungalow");

test("every record has a page: the name is the h1, the price comes before the facts, the photos are links", async ({
  page,
}) => {
  for (const property of data.properties) {
    await page.goto(page_(property.id));
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(property.name);
    await expect(page).toHaveTitle(new RegExp(`^${property.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`));
    const summary = page.locator(".u-listing__summary");
    await expect(summary.locator(".u-listing__price")).toHaveText(usd(property.price));
    const f = property.facts;
    await expect(summary.locator(".u-listing__facts")).toHaveText(
      `${f.beds} bd · ${f.baths} ba · ${new Intl.NumberFormat("en-US").format(f.sqft)} sq ft`,
    );
    await expect(summary.locator(".u-listing__place")).toContainText("(Fictional)");
    await expect(summary.locator(".u-tag")).toHaveText(property.status);
    const order = await summary.evaluate((el) => [...el.children].map((c) => c.className.split(" ")[0]));
    expect(order.indexOf("u-listing__headline")).toBeLessThan(order.indexOf("u-listing__facts"));
    const links = page.locator(".u-listing__mosaic a.u-gallery__open");
    expect(await links.count()).toBe(Math.min(5, property.media.photos.length));
    for (const href of await links.evaluateAll((all) => all.map((a) => a.getAttribute("href"))))
      expect(href).toMatch(/^\/media\/.+-1600\.webp$/);
    await expect(page.getByText("AI-generated sample", { exact: true })).toBeVisible();
    for (const label of ["Photos", "Facts", "Location", "Costs", "Listed by", "Similar homes"])
      await expect(
        page.locator(".u-listing__nav").getByRole("link", { name: label, exact: true }),
      ).toBeVisible();
    for (const id of ["facts", "location", "costs", "listed-by", "similar"])
      await expect(page.locator(`section#${id}`)).toHaveCount(1);
    // Sections a record lacks are left out together with their navigation entry.
    const hasPlan = Boolean(property.media.plan);
    await expect(page.locator("#plan")).toHaveCount(hasPlan ? 1 : 0);
    await expect(page.locator("#tour")).toHaveCount(property.media.tour?.length ? 1 : 0);
    await expect(page.locator(".u-listing__nav").getByRole("link", { name: "Floor plan" })).toHaveCount(
      hasPlan ? 1 : 0,
    );
    await expect(page.locator("#listed-by")).toContainText("fictional");
    await expect(page.locator("#similar .u-card")).toHaveCount(3);
  }
});

test("the structured data parses as a fictional RealEstateListing with an Offer and a Place", async ({
  page,
}) => {
  for (const property of data.properties) {
    await page.goto(page_(property.id));
    const raw = await page.locator('script[type="application/ld+json"]').textContent();
    const ld = JSON.parse(raw);
    expect(ld["@type"]).toBe("RealEstateListing");
    expect(ld.name).toBe(property.name);
    expect(ld.offers["@type"]).toBe("Offer");
    expect(ld.offers.price).toBe(property.price);
    expect(ld.about["@type"]).toBe("Place");
    expect(JSON.stringify(ld)).toMatch(/fictional/i);
    expect(JSON.stringify(ld)).not.toMatch(/streetAddress|postalCode|PostalAddress/);
  }
});

test("Request a showing opens a form that confirms, in words, that nothing is sent", async ({ page }) => {
  await page.goto(page_("townhouse"));
  const opener = page.getByRole("link", { name: "Request a showing" });
  await opener.click();
  const dialog = page.getByRole("dialog", { name: "Request a showing" });
  await expect(dialog).toBeVisible();
  // Nothing is sent: an empty form is refused first, with the error summary.
  await dialog.getByRole("button", { name: "Send request" }).click();
  await expect(dialog.locator(".u-error-summary, .u-field__error:not([hidden])").first()).toBeVisible();
  await dialog.getByLabel("Your name").fill("Sample Person");
  await dialog.getByLabel("Email").fill("sample@example.com");
  await dialog.getByRole("button", { name: "Send request" }).click();
  const done = dialog.locator("[data-u-sample-done]");
  await expect(done).toBeVisible();
  await expect(done).toContainText("Sample: nothing is sent");
  await expect(done).toBeFocused();
  await expect(page).toHaveURL(page_("townhouse"));
  await done.getByRole("button", { name: "Done" }).click();
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
  // Opened again, the form is back and empty.
  await opener.click();
  await expect(dialog.getByLabel("Your name")).toHaveValue("");
});

test("Save keeps a sample shortlist and Share answers", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]).catch(() => {});
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "share", { configurable: true, value: undefined });
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: async () => {} },
    });
  });
  await page.goto(page_("condo"));
  const save = page.getByRole("button", { name: /^Save /, exact: false });
  await expect(save).toHaveAttribute("aria-pressed", "false");
  await save.click();
  await expect(save).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".u-toast__message")).toHaveText("Saved to your shortlist.");
  await page.getByRole("button", { name: /^Share / }).click();
  await expect(page.locator(".u-toast__message").last()).toHaveText("Link copied.");
});

test("a floor-plan room opens that room's photos in the viewer", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(page_("bungalow"));
  const rooms = new Map();
  for (const photo of bungalow.media.photos)
    if (photo.planRoom) rooms.set(photo.planRoom, [...(rooms.get(photo.planRoom) ?? []), photo]);
  // Every room that has photos is a link in the drawing and in the legend; a room without photos is not.
  expect(await page.locator(".u-plan__svg a[data-u-plan-room]").count()).toBe(rooms.size);
  expect(await page.locator("svg.u-plan__svg").count()).toBe(1);
  for (const room of ["kitchen", "primary-bedroom", "porch"]) {
    const photos = rooms.get(room);
    await page.locator(`.u-plan__legend a[data-u-plan-room="${room}"]`).click();
    const viewer = page.locator("#photo-viewer");
    await expect(viewer).toBeVisible();
    // The viewer opens on the room's first photo.
    await expect(viewer.locator(".u-viewer__caption")).toContainText(photos[0].caption);
    await expect(viewer.locator("img").first()).toHaveAttribute("alt", photos[0].alt);
    await page.keyboard.press("Escape");
    await expect(viewer).toBeHidden();
  }
  // A drawing's room is the same link: a press on it opens the same photo.
  await page.locator('.u-plan__svg a[data-u-plan-room="living"]').click({ force: true });
  await expect(page.locator("#photo-viewer img").first()).toHaveAttribute(
    "alt",
    bungalow.media.photos.find((p) => p.planRoom === "living").alt,
  );
});

test("a mosaic photo opens the viewer with its sample label", async ({ page }) => {
  await page.goto(page_("greystone"));
  await page.locator(".u-listing__mosaic a").nth(1).click();
  const viewer = page.locator("#photo-viewer");
  await expect(viewer).toBeVisible();
  await expect(viewer.locator(".u-viewer__count")).toContainText("2 of 3");
  await page.keyboard.press("Escape");
  await expect(page.locator(".u-listing__mosaic a").nth(1)).toBeFocused();
});

test("the tour starts only when asked and the clip is the property's own", async ({ page }) => {
  await page.goto(page_("bungalow"));
  await expect(page.locator("#tour .u-tour")).toHaveCount(bungalow.media.tour.length);
  await expect(page.locator("#tour iframe")).toHaveCount(0);
  await page.locator("#tour .u-tour__load").first().click();
  const frame = page.locator("#tour iframe").first();
  const base = bungalow.media.tour[0].video
    .split("/")
    .pop()
    .replace(/\.mp4$/, "");
  await expect(frame).toHaveAttribute("src", new RegExp(`${base}(?:-light)?\\.mp4$`));
});

test("the actions are a bar at the bottom of a phone and a sticky rail from 1280", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(page_("condo"));
  const actions = page.locator(".u-listing__actions");
  const bar = await actions.boundingBox();
  expect(bar.y + bar.height).toBeCloseTo(844, 0);
  expect(bar.width).toBeCloseTo(390, 0);
  await expect(actions.getByRole("link", { name: "Request a showing" })).toBeVisible();
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.reload();
  const rail = actions;
  await expect(rail).toHaveCSS("position", "sticky");
  const before = await rail.boundingBox();
  expect(before.x).toBeGreaterThan(1280 * 0.6);
  await page.evaluate(() => window.scrollTo(0, 900));
  const after = await rail.boundingBox();
  // It stays in view while the page scrolls.
  expect(after.y).toBeGreaterThanOrEqual(0);
  expect(after.y).toBeLessThan(200);
  await expect(rail.getByRole("link", { name: "Request a showing" })).toBeInViewport();
});

test("Back to results restores the filters the person had", async ({ page }) => {
  await page.route("https://tiles.openfreemap.org/styles/*", (route) =>
    route.fulfill({ json: { version: 8, sources: {}, layers: [] } }),
  );
  await page.goto(`${SITE}/workflows/map.html`);
  await page.getByLabel("Home type", { exact: true }).selectOption("House");
  await expect(page.locator("[data-u-map-count]")).toHaveText("2 homes");
  await page.locator('[data-u-select="bungalow"]').click();
  await page.getByRole("link", { name: "View full details" }).click();
  await expect(page).toHaveURL(page_("bungalow"));
  await page.getByRole("link", { name: "Back to results" }).click();
  await expect(page).toHaveURL(`${SITE}/workflows/map.html`);
  await expect(page.getByLabel("Home type", { exact: true })).toHaveValue("House");
  await expect(page.locator("[data-u-map-count]")).toHaveText("2 homes");
});

test("a card's link opens the property page without script", async ({ page }) => {
  await page.route("https://tiles.openfreemap.org/styles/*", (route) =>
    route.fulfill({ json: { version: 8, sources: {}, layers: [] } }),
  );
  await page.goto(`${SITE}/workflows/map.html`);
  const hrefs = await page
    .locator(".u-map__results .u-card__link")
    .evaluateAll((links) => links.map((a) => a.getAttribute("href")));
  expect(hrefs.sort()).toEqual(data.properties.map((p) => `property-${p.id}.html`).sort());
});

for (const width of [320, 390]) {
  test(`no page scrolls sideways at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    for (const property of data.properties) {
      await page.goto(page_(property.id));
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }
  });
}

for (const theme of ["light", "dark"])
  test(`the pages have no axe violations in the ${theme} theme`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme });
    for (const id of ["bungalow", "courtyard"]) {
      await page.goto(page_(id));
      await page.evaluate((value) => (document.documentElement.dataset.uTheme = value), theme);
      await page.locator("#similar").scrollIntoViewIfNeeded();
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations.map((v) => `${v.id}: ${v.nodes[0]?.target}`)).toEqual([]);
    }
  });

test("the page works with scripts off: the link to the agent's section, the room links and the sections", async ({
  browser,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto(page_("bungalow"));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(bungalow.name);
  await expect(page.locator(".u-plan__legend a").first()).toHaveAttribute(
    "href",
    /\/media\/bungalow\/.+\.webp$/,
  );
  await expect(page.locator("#tour .u-tour__load").first()).toHaveAttribute("href", /\.mp4$/);
  await page.getByRole("link", { name: "Request a showing" }).click();
  await expect(page).toHaveURL(/#listed-by$/);
  await context.close();
});

test("navigation works with View Transitions switched off", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(document, "startViewTransition", { configurable: true, value: undefined });
  });
  await page.route("https://tiles.openfreemap.org/styles/*", (route) =>
    route.fulfill({ json: { version: 8, sources: {}, layers: [] } }),
  );
  await page.goto(`${SITE}/workflows/map.html`);
  await page.locator('[data-u-select="condo"]').click();
  await expect(page.locator("[data-u-selection-title]")).toHaveText("The Lakeshore Mid-Rise Residence");
  await page.getByRole("link", { name: "View full details" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("The Lakeshore Mid-Rise Residence");
  await page.getByRole("link", { name: "Back to results" }).click();
  await expect(page.locator("[data-u-map-count]")).toHaveText("5 homes");
});
