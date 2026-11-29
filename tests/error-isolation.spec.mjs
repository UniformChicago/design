import { test, expect } from "@playwright/test";
import { openKitPage, pattern, recordConsole } from "./support/kit-page.mjs";

// Error isolation: a handler that throws, or a setup that fails, is reported once and never reaches the
// page or the other components. A component whose setup failed keeps its script-free state. Failures are
// injected into the page, so each test breaks exactly one thing and checks the rest.

const reported = (messages, component) =>
  messages.filter(
    (message) => message.type === "error" && message.text.startsWith(`Uniform: ${component} failed`),
  );

const mountAll = () => {
  UniformInteractions.mount(document);
  UniformContextMenu.mount(document);
  const list = document.querySelector("[data-u-map-list]");
  if (list) UniformMapList.mount(list);
};

// What the other components can still do.
async function expectOthersWork(page) {
  const search = page.locator("#document-search");
  await search.fill("zzz-no-such-document");
  await expect(page.locator("[data-u-count]").first()).toContainText("0");
  await search.fill("");
  await page.locator("button[data-u-context-open]").first().click();
  await expect(page.locator("#property-context")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("#property-context")).toBeHidden();
  const card = page.locator("[data-u-record]").first();
  const expectedTitle = await card.locator(".u-card__title").textContent();
  await card.locator("[data-u-select]").click();
  await expect(page.locator("[data-u-selection-title]")).toHaveText(expectedTitle.trim());
}

const body = () => pattern("multi-step-intake") + pattern("searchable-collection") + pattern("map-list");

test("a handler that throws in the stepper leaves the collection, context menu and map list working", async ({
  page,
}) => {
  const messages = recordConsole(page);
  const pageErrors = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  await openKitPage(page, { body: body() });
  await page.evaluate(mountAll);
  await page.evaluate(() => {
    HTMLInputElement.prototype.checkValidity = () => {
      throw new Error("injected stepper failure");
    };
  });
  await page.locator("#next").click();
  await page.locator("#next").click();
  // Reported once with the component name, recorded for the page, and never an uncaught error.
  await expect.poll(() => reported(messages, "interactions").length).toBe(1);
  expect(await page.evaluate(() => UniformErrors.map((entry) => entry.component))).toEqual(["interactions"]);
  expect(pageErrors).toEqual([]);
  // The stepper itself stays where it was; nothing else is affected.
  await expect(page.locator('#request-form [data-u-step="0"]')).toBeVisible();
  await expectOthersWork(page);
});

test("a setup that throws leaves that component in its script-free state and the rest mounted", async ({
  page,
}) => {
  const messages = recordConsole(page);
  await openKitPage(page, { body: body() });
  await page.evaluate(() => {
    // The stepper's setup writes the next button's label; make that fail.
    Object.defineProperty(document.querySelector("#next"), "textContent", {
      configurable: true,
      get: () => "",
      set() {
        throw new Error("injected setup failure");
      },
    });
  });
  await page.evaluate(mountAll);
  expect(reported(messages, "stepper")).toHaveLength(1);
  const form = page.locator("#request-form");
  // No data-u-ready: every step shows on one page, and what needs the script stays out of the page.
  await expect(form).not.toHaveAttribute("data-u-ready", /.*/);
  await expect(form).not.toHaveAttribute("novalidate", /.*/);
  await expect(form.locator('[data-u-step="0"]')).toBeVisible();
  await expect(form.locator('[data-u-step="1"]')).toBeVisible();
  await expect(page.locator("#back")).toBeHidden();
  // Its listeners were removed too: submitting is the browser's own submit, not a half-built stepper.
  const submitted = await form.evaluate((element) => {
    // Read after the form's own listeners ran, then cancel so the page does not navigate.
    let prevented;
    const read = (event) => {
      prevented = event.defaultPrevented;
      event.preventDefault();
    };
    document.addEventListener("submit", read, { once: true });
    element.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    return prevented;
  });
  expect(submitted).toBe(false);
  await expectOthersWork(page);
});

test("a calculator that fails to connect keeps its static figures and the page keeps working", async ({
  page,
}) => {
  const messages = recordConsole(page);
  await openKitPage(page, {
    body: pattern("calculator") + pattern("searchable-collection") + pattern("map-list"),
    scripts: [
      "strings.js",
      "format.js",
      // Runs before the calculator connects itself: its down payment control is gone.
      '<script>document.addEventListener("DOMContentLoaded", () => document.getElementById("calc-down").remove());</script>',
      "calculator.js",
      "interactions.js",
      "context-menu.js",
      "map-list.js",
    ],
  });
  await expect.poll(() => reported(messages, "calculator").length).toBe(1);
  const payment = page.locator("#calc-payment");
  const before = await payment.innerText();
  await page.locator("#calc-price").fill("900000");
  await page.locator("#calc-price").dispatchEvent("change");
  await expect(payment).toHaveText(before);
  await page.evaluate(mountAll);
  await expectOthersWork(page);
});

const mapPage = async (page, { block }) => {
  await page.route(block, (route) => route.abort());
  await openKitPage(page, {
    body: pattern("map-list"),
    stylesheets: ["design.css", "maplibre-gl.css", "map.css"],
    scripts: ["strings.js", "format.js", "interactions.js", "context-menu.js", "map-list.js", "maplibre.js"],
  });
};
const connectMap = (page) =>
  page.evaluate(async () => {
    const root = document.querySelector("[data-u-map-list]");
    UniformContextMenu.mount(document);
    let maplibre;
    try {
      maplibre = await import("/dist/vendor/maplibre/maplibre-gl.mjs");
      maplibre.setWorkerUrl(new URL("/dist/vendor/maplibre/maplibre-gl-worker.mjs", location.href).href);
    } catch {
      maplibre = undefined; // the lazy load failed
    }
    const records = [...root.querySelectorAll("[data-u-record]")].map((card) => ({
      id: card.dataset.uRecord,
      title: card.querySelector(".u-card__title").textContent,
      label: card.querySelector(".u-card__price").textContent,
      location: card.hasAttribute("data-lat") ? [Number(card.dataset.lat), Number(card.dataset.lng)] : null,
    }));
    try {
      UniformMapList.connect(root, {
        maplibre,
        records,
        provider: { style: { version: 8, sources: {}, layers: [] } },
      });
      return "connected";
    } catch (error) {
      return error.name;
    }
  });

async function expectListWorks(page) {
  // Below 64em the pinned Map | List switch chooses the list; the error card sits over the map's peek row.
  const list = page.getByRole("radio", { name: "List", exact: true });
  if (await page.locator(".u-map__views").isVisible()) {
    await page.locator(".u-segmented__option").filter({ has: list }).click();
    await expect(list).toBeChecked();
  }
  await page.locator("#property-kind").selectOption("House");
  await expect(page.locator("[data-u-record]:not([hidden])")).toHaveCount(2);
  const card = page.locator("[data-u-record]:not([hidden])").first();
  const expectedTitle = await card.locator(".u-card__title").textContent();
  await card.locator("[data-u-select]").click();
  await expect(page.locator("[data-u-selection-title]")).toHaveText(expectedTitle.trim());
}

test("a blocked map worker is reported once, shows the error state and leaves the list working", async ({
  page,
}) => {
  const messages = recordConsole(page);
  await mapPage(page, { block: "**/maplibre-gl-worker.mjs*" });
  await connectMap(page);
  await expect(page.locator(".u-map__surface")).toHaveAttribute("data-u-state", "error", { timeout: 25000 });
  await expect.poll(() => reported(messages, "map").length).toBe(1);
  expect(await page.evaluate(() => UniformErrors.map((entry) => entry.component))).toContain("map");
  await expect(page.locator("[data-u-map-retry]")).toBeVisible();
  await expectListWorks(page);
});

test("a map that fails to load lazily is reported, shows the error state and leaves the list working", async ({
  page,
}) => {
  const messages = recordConsole(page);
  await mapPage(page, { block: "**/maplibre-gl.mjs*" });
  expect(await connectMap(page)).toBe("TypeError");
  expect(reported(messages, "map")).toHaveLength(1);
  await expect(page.locator(".u-map__surface")).toHaveAttribute("data-u-state", "error");
  await expectListWorks(page);
});
