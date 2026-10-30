import { test, expect } from "@playwright/test";
import { readdirSync, readFileSync } from "node:fs";
import { example, openMedia } from "./support/media.mjs";
import { openMapElement, mapReady } from "./support/map-element.mjs";

// One icon button. Every icon-only button in the kit (close, previous, next, clear selection, toast close,
// the map's zoom and fit group, the shell's header actions) is a .u-icon-button: the same rounded square
// as a text button, the same 44px target and the same 20px icon. The checks read computed values from the
// gallery, the media examples, the toast and the map workflow, so a button that drifts back to its own shape
// or size fails here.
const wide = { width: 1280, height: 800 };

// Runs in the page. Shows what the page keeps hidden until used, then reads every visible icon-only button:
// a button or link with no text of its own that holds an svg.
function collect() {
  for (const dialog of document.querySelectorAll("dialog:not([open])")) dialog.show();
  for (const el of document.querySelectorAll(".u-icon-button[hidden]")) el.hidden = false;
  const probe = document.createElement("button");
  probe.className = "u-button";
  probe.textContent = "Probe";
  document.body.append(probe);
  const textRadius = getComputedStyle(probe).borderTopLeftRadius;
  probe.remove();
  const visible = (el) => {
    const style = getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden") return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 2 && rect.height > 2;
  };
  const iconOnly = (el) => !el.textContent.trim() && el.querySelector("svg");
  const buttons = [...document.querySelectorAll("button, a[href], [role='button']")].filter(
    (el) => iconOnly(el) && !el.closest(".u-geo-map .leaflet-control-attribution") && visible(el),
  );
  return {
    textRadius,
    buttons: buttons.map((el) => {
      const style = getComputedStyle(el);
      const box = el.getBoundingClientRect();
      const px = parseFloat(style.borderTopLeftRadius);
      const circle =
        style.borderTopLeftRadius.includes("%") ||
        (px > 0 && px >= Math.min(box.width, box.height) / 2 - 0.5) ||
        px >= 9999;
      const svg = getComputedStyle(el.querySelector("svg"));
      return {
        name: el.getAttribute("aria-label") || el.className,
        className: el.className,
        radius: style.borderTopLeftRadius,
        circle,
        inline: style.inlineSize,
        block: style.blockSize,
        svgInline: svg.inlineSize,
        svgBlock: svg.blockSize,
        stroke: svg.strokeWidth,
      };
    }),
  };
}

async function audit(page, label, minimum = 1) {
  const { textRadius, buttons } = await page.evaluate(collect);
  expect(buttons.length, `${label}: icon-only buttons found`).toBeGreaterThanOrEqual(minimum);
  for (const button of buttons) {
    const where = `${label}: ${button.name}`;
    expect(button.className, `${where} is a .u-icon-button`).toContain("u-icon-button");
    expect(button.radius, `${where} radius matches .u-button`).toBe(textRadius);
    expect(button.radius, `${where} radius is not a circle`).not.toMatch(/%|9999|999/);
    expect(button.inline, `${where} inline size`).toBe("44px");
    expect(button.block, `${where} block size`).toBe("44px");
    expect(button.svgInline, `${where} icon width`).toBe("20px");
    expect(button.svgBlock, `${where} icon height`).toBe("20px");
    expect(button.stroke, `${where} icon stroke`).toBe("2px");
  }
  return buttons;
}

// Runs in the page. Reveals what a page keeps out of sight until it is used, so a control in a hidden state
// is measured too: dialogs open, hidden icon buttons show, search fields get text (which shows their clear
// button), menus and popovers open, and a toast with an action and its close appears.
async function reveal(page) {
  await page.evaluate(() => {
    for (const input of document.querySelectorAll('input[type="search"], .u-search__input')) {
      if (input.value || input.disabled) continue;
      input.value = "a";
      input.dispatchEvent(new Event("input", { bubbles: true }));
    }
    for (const details of document.querySelectorAll("details:not([open])")) details.open = true;
    for (const el of document.querySelectorAll("[popover]")) {
      try {
        el.showPopover();
      } catch {
        /* already open, or not showable here */
      }
    }
    for (const el of document.querySelectorAll('[aria-haspopup="menu"], [aria-haspopup="true"]'))
      try {
        el.click();
      } catch {
        /* a menu that needs more than a click */
      }
    if (window.UniformInteractions?.toast) window.UniformInteractions.toast("Saved.", { undo() {} });
  });
  await page.waitForTimeout(50);
}

const root = new URL("..", import.meta.url);
const exampleNames = [
  ...new Set(
    ["catalog/examples", "site/examples"].flatMap((dir) =>
      readdirSync(new URL(`${dir}/`, root)).map((f) => `${dir}/${f}`),
    ),
  ),
].filter((f) => f.endsWith(".html"));
const docPages = [
  "/gallery/index.html",
  ...readdirSync(new URL("patterns/", root)).map((f) => `/patterns/${f}`),
  ...readdirSync(new URL("workflows/", root))
    .filter((f) => f.endsWith(".html"))
    .map((f) => `/workflows/${f}`),
];

test.describe("no icon-only control is a circle, anywhere", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize(wide);
  });

  for (const file of exampleNames) {
    test(`example ${file}`, async ({ page }) => {
      const body = readFileSync(new URL(file, root), "utf8").replaceAll(
        "/design/gallery/img/",
        "/gallery/img/",
      );
      await openMedia(page, body, {
        head: '<link rel="stylesheet" href="/dist/map.css" /><link rel="stylesheet" href="/dist/app.css" />',
      });
      await reveal(page);
      const { buttons } = await page.evaluate(collect);
      for (const button of buttons)
        expect(button.circle, `${file}: ${button.name} (${button.className}) is a circle`).toBe(false);
    });
  }

  for (const path of docPages) {
    test(`page ${path}`, async ({ page }) => {
      await page.goto(path);
      await page.waitForLoadState("load");
      await reveal(page);
      const { buttons } = await page.evaluate(collect);
      for (const button of buttons)
        expect(button.circle, `${path}: ${button.name} (${button.className}) is a circle`).toBe(false);
    });
  }

  test("a search field with text shows its clear button as an icon button", async ({ page }) => {
    await openMedia(page, readFileSync(new URL("site/examples/search.html", root), "utf8"));
    await reveal(page);
    const buttons = await audit(page, "search", 1);
    expect(buttons.some((b) => b.className.includes("u-search__clear"))).toBe(true);
  });

  test("a toast's action is a text button and its close is an icon button", async ({ page }) => {
    await openMedia(page, "<p>Page</p>");
    await page.evaluate(() => UniformInteractions.toast("Saved.", { undo() {} }));
    await expect(page.locator(".u-toast .u-button")).toHaveCount(1);
    await expect(page.locator(".u-toast .u-toast__action")).toHaveCount(0);
    await audit(page, "toast");
  });
});

test.describe("icon buttons share one shape", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize(wide);
  });

  test("the media examples: viewer close, previous and next, carousel previous and next", async ({
    page,
  }, info) => {
    const touch = Boolean(info.project.use.hasTouch); // previous and next are hidden on a coarse pointer
    const body = `${example("gallery")}${example("carousel")}${example("viewer")}${example("hotspots")}`;
    await openMedia(page, body);
    await page.locator(".u-hotspots__marker").first().click();
    const buttons = await audit(page, "media", touch ? 2 : 5);
    const names = buttons.map((b) => b.className);
    expect(names.some((n) => n.includes("u-viewer__close"))).toBe(true);
    if (!touch) {
      expect(names.some((n) => n.includes("u-viewer__nav"))).toBe(true);
      expect(names.some((n) => n.includes("u-carousel__nav"))).toBe(true);
    }
    expect(names.some((n) => n.includes("u-hotspots__close"))).toBe(true);
  });

  test("the overlay variant has a solid fill and a rim; the default has neither at rest", async ({
    page,
  }) => {
    await openMedia(
      page,
      `${example("carousel")}<button class="u-icon-button" type="button" aria-label="Plain"><svg viewBox="0 0 24 24"><path d="M6 6l12 12" /></svg></button>`,
    );
    await page.evaluate(() =>
      document.querySelectorAll(".u-icon-button[hidden]").forEach((el) => (el.hidden = false)),
    );
    const read = (selector) =>
      page
        .locator(selector)
        .first()
        .evaluate((el) => {
          const style = getComputedStyle(el);
          return { fill: style.backgroundColor, rim: style.borderTopWidth, rimColor: style.borderTopColor };
        });
    const overlay = await read(".u-carousel__nav");
    const plain = await read("button[aria-label='Plain']");
    expect(overlay.rim).toBe("1px");
    expect(overlay.fill).not.toBe("rgba(0, 0, 0, 0)");
    expect(overlay.rimColor).not.toBe("rgba(0, 0, 0, 0)");
    expect(plain.fill).toBe("rgba(0, 0, 0, 0)");
    expect(plain.rimColor).toBe("rgba(0, 0, 0, 0)");
  });

  test("the toast close is a real icon button", async ({ page }) => {
    await openMedia(page, "<p>Page</p>");
    await page.evaluate(() => UniformInteractions.toast("Saved."));
    await expect(page.locator(".u-toast .u-toast__close svg")).toHaveCount(1);
    const buttons = await audit(page, "toast");
    expect(buttons.some((b) => b.className.includes("u-toast__close"))).toBe(true);
  });

  for (const path of ["/workflows/map.html", "/workflows/previews/map.html"]) {
    test(`${path}: the map's clear-selection control and zoom group`, async ({ page }) => {
      await page.goto(path);
      await page.locator("[data-u-map-dismiss]").waitFor({ state: "attached" });
      // The close control belongs to the details, which open with a selection.
      await page.locator('[data-u-select="courtyard"]').click();
      const phone = page.viewportSize().width < 768;
      const control = page.locator(phone ? "[data-u-map-dismiss]" : "[data-u-map-back]");
      await expect(control).toBeVisible();
      const buttons = await audit(page, path);
      expect(buttons.some((b) => b.className.includes("u-map__dismiss"))).toBe(phone);
    });
  }

  test("the map's clear-selection control does not sit on a photo", async ({ page }) => {
    await page.goto("/workflows/map.html");
    await page.locator("[data-u-map-dismiss]").waitFor({ state: "attached" });
    await page.evaluate(() => {
      document.querySelector("[data-u-map-dismiss]").hidden = false;
      const facts = document.querySelector("[data-u-selection-facts]");
      if (facts) facts.hidden = false;
    });
    const overlap = await page.evaluate(() => {
      const dismiss = document.querySelector("[data-u-map-dismiss]").getBoundingClientRect();
      return [...document.querySelectorAll(".u-map__sheet img")].some((img) => {
        const r = img.getBoundingClientRect();
        return (
          r.width > 0 &&
          dismiss.left < r.right &&
          dismiss.right > r.left &&
          dismiss.top < r.bottom &&
          dismiss.bottom > r.top
        );
      });
    });
    expect(overlap).toBe(false);
  });

  // The map's own tools: the layers toggle, each layer's show/hide toggle and the zoom group, in the state
  // where the legend is open.
  test("the <u-map-list> element: the layers toggle, the legend toggles and the zoom group", async ({
    page,
  }) => {
    await page.setViewportSize(wide);
    await openMapElement(page);
    await page.evaluate(() => {
      const point = (n) => ({
        type: "Feature",
        properties: {},
        geometry: { type: "Point", coordinates: [-87.65 + n / 100, 41.92] },
      });
      const list = document.querySelector("u-map-list");
      list.setOverlays([
        { id: "a", label: "Parks", data: point(0) },
        { id: "b", label: "Stops", data: point(1) },
      ]);
      return list.load();
    });
    await mapReady(page);
    await page.getByRole("button", { name: "Layers" }).click();
    const buttons = await audit(page, "map element", 5);
    const names = buttons.map((b) => b.name);
    expect(names).toEqual(expect.arrayContaining(["Layers", "Parks", "Stops"]));
    expect(
      buttons.filter((b) => b.className.includes("u-icon-button--overlay")).length,
    ).toBeGreaterThanOrEqual(3);
  });

  // The area tools: the toggle, draw, radius and clear, in the state where an area is applied.
  test("the <u-map-list> element: the area toggle and the draw, radius and clear buttons", async ({
    page,
  }) => {
    await page.setViewportSize(wide);
    await openMapElement(page, { attributes: 'data-u-renderer="leaflet" data-u-draw' });
    await page.evaluate(() => document.querySelector("u-map-list").load());
    await mapReady(page);
    await page.getByRole("button", { name: "Filter by area" }).click();
    await page.getByRole("button", { name: "Search this area" }).click();
    const buttons = await audit(page, "map area tools", 5);
    const names = buttons.map((b) => b.name);
    expect(names).toEqual(
      expect.arrayContaining(["Filter by area", "Draw an area", "Set a radius", "Clear area"]),
    );
    for (const name of ["Filter by area", "Draw an area", "Set a radius", "Clear area"])
      expect(buttons.find((b) => b.name === name).className).toContain("u-icon-button--overlay");
  });

  test("the docs gallery and shell patterns", async ({ page }) => {
    for (const path of ["/gallery/index.html", "/patterns/shell.html", "/workflows/index.html"]) {
      await page.goto(path);
      await page.waitForLoadState("load");
      await audit(page, path, 0);
    }
  });
});
