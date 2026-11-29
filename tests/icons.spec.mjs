import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { capture, readPng } from "./support/png.mjs";

const manifest = JSON.parse(readFileSync(new URL("../dist/icons.json", import.meta.url), "utf8"));
const names = manifest.icons.map((icon) => icon.name);
const custom = manifest.icons.filter((icon) => icon.source === "custom");
const PAGE = `${process.env.UNIFORM_SITE_URL}/icons/`;
const tile = (page, name) => page.locator(`.ip-tile[data-icon="${name}"]`);
async function openIcon(page, name) {
  await tile(page, name).click();
}
const shown = (page) => page.locator(".ip-grid li:not([hidden]) .ip-tile");
const shownNames = async (page) => shown(page).evaluateAll((els) => els.map((e) => e.dataset.icon));

// Every icon at 16, 20 and 24, in both themes and in forced colors: it paints, the page raises no CSP
// violation (the page is served under a strict policy), and each size draws at its own width. The tiles draw
// the 24 symbol; the 16 and 20 symbols are laid out beside them by the test and read the same way.
const cases = [
  ["light", { colorScheme: "light" }],
  ["dark", { colorScheme: "dark" }],
  ["forced-colors", { colorScheme: "light", forcedColors: "active" }],
];

// True once `needed` pixels in the box differ from the pixel just outside its top-left corner.
function painted(png, scale, { x, y, size }, needed = 6) {
  const outside = png
    .pixel(Math.max(0, Math.floor(x * scale) - 1), Math.max(0, Math.floor(y * scale) - 1))
    .join();
  let n = 0;
  for (let py = Math.floor(y * scale); py < Math.ceil((y + size) * scale); py++)
    for (let px = Math.floor(x * scale); px < Math.ceil((x + size) * scale); px++)
      if (png.pixel(px, py).join() !== outside && ++n >= needed) return true;
  return false;
}

for (const [name, media] of cases)
  test(`every icon paints at 16, 20 and 24 (${name}) with no CSP violation`, async ({ page }) => {
    test.setTimeout(180_000);
    const violations = [];
    page.on("console", (m) => /Content Security Policy/i.test(m.text()) && violations.push(m.text()));
    await page.route("**/icons/", async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        headers: {
          ...response.headers(),
          "content-security-policy":
            "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'",
        },
      });
    });
    await page.emulateMedia(media);
    await page.goto(PAGE);
    await expect(page.locator(".ip-tile")).toHaveCount(names.length);
    const fromPage = [...violations];

    // The sticky header and toolbar would cover the icons being read, so they sit in the flow here.
    await page.evaluate(() => {
      for (const el of document.querySelectorAll(".u-shell-header, .ip-toolbar, .ip-inspector"))
        el.style.position = "static";
    });

    // A strip of every icon at 16 and 20, drawn from the sprite by the same markup the panel uses.
    await page.evaluate((list) => {
      const host = document.createElement("div");
      host.id = "size-check";
      host.className = "u-cluster";
      for (const { name, optical } of list)
        for (const size of [16, 20])
          host.insertAdjacentHTML(
            "beforeend",
            `<svg class="u-icon u-icon--${size}" data-id="${name}" data-size="${size}"><use href="../dist/icons.svg#u-icon-${name}${optical ? `-${size}` : ""}"/></svg>`,
          );
      document.querySelector("main").append(host);
    }, manifest.icons);

    // One viewport screenshot per screenful; each icon is read only inside its own box.
    const empty = [];
    const selector = ".ip-tile svg, #size-check svg";
    const total = await page.locator(selector).count();
    for (let first = 0; first < total;) {
      const { boxes, next } = await page.evaluate(
        ({ first, selector }) => {
          const all = [...document.querySelectorAll(selector)];
          all[first].scrollIntoView({ block: "start" });
          const boxes = [];
          let next = first;
          for (; next < all.length; next++) {
            const b = all[next].getBoundingClientRect();
            if (b.bottom > innerHeight && next > first) break;
            const tileEl = all[next].closest(".ip-tile");
            boxes.push({
              id: tileEl ? tileEl.dataset.icon : all[next].dataset.id,
              size: tileEl ? 24 : Number(all[next].dataset.size),
              x: b.left,
              y: b.top,
              w: b.width,
            });
          }
          return { boxes, next };
        },
        { first, selector },
      );
      const png = readPng(await capture(page));
      const dpr = png.width / (await page.evaluate(() => innerWidth));
      for (const box of boxes) {
        expect(Math.round(box.w), `${box.id} at ${box.size}`).toBe(box.size);
        if (!painted(png, dpr, box)) empty.push(`${box.id}@${box.size}`);
      }
      first = next;
    }
    expect(empty).toEqual([]);
    expect(fromPage).toEqual([]);
  });

test("the custom shelf comes first, then the Lucide shelf", async ({ page }) => {
  await page.goto(PAGE);
  const headings = await page.locator(".ip-shelf h2").allTextContents();
  expect(headings[0]).toContain("Uniform custom");
  expect(headings[1]).toContain("Lucide");
  const firstShelf = await page
    .locator("#custom .ip-tile")
    .evaluateAll((els) => els.map((e) => e.dataset.icon));
  expect(firstShelf.sort()).toEqual(custom.map((i) => i.name).sort());
  await expect(page.locator("#custom .ip-tile")).toHaveCount(custom.length);
  await expect(page.locator("#lucide .ip-tile")).toHaveCount(names.length - custom.length);
  await expect(page.locator("#ip-count")).toHaveText(`${names.length} of ${names.length} icons`);
});

test("search finds real estate terms by synonym, announces the count and restores ?q=", async ({ page }) => {
  await page.goto(PAGE);
  const q = page.locator("#ip-q");
  await q.fill("hoa");
  expect(await shownNames(page)).toContain("hoa");
  await q.fill("open house");
  const open = await shownNames(page);
  expect(open).toContain("listing-open-house");
  expect(open).toContain("door-open");
  await q.fill("bed");
  const bed = await shownNames(page);
  expect(bed).toContain("bed");
  await expect(page.locator("#ip-count")).toHaveText(`${bed.length} of ${names.length} icons`);
  await expect(page.locator("#ip-count")).toHaveAttribute("aria-live", "polite");
  await q.fill("parking");
  expect(await shownNames(page)).toEqual(expect.arrayContaining(["square-parking", "garage"]));
  await q.fill("sq ft");
  expect(await shownNames(page)).toContain("area");
  await q.fill("hoa");
  await expect(page).toHaveURL(/\?q=hoa$/);
  await page.reload();
  await expect(q).toHaveValue("hoa");
  expect(await shownNames(page)).toContain("hoa");
  await page.goto(`${PAGE}?q=${encodeURIComponent("open house")}`);
  await expect(q).toHaveValue("open house");
  expect(await shownNames(page)).toContain("listing-open-house");
});

test("filters, clear, the / shortcut and the empty state", async ({ page }) => {
  await page.goto(PAGE);
  await page.keyboard.press("/");
  await expect(page.locator("#ip-q")).toBeFocused();
  await page.keyboard.type("hoa");
  await expect(page.locator("#ip-clear")).toBeVisible();
  await page.locator("#ip-clear").click();
  await expect(page.locator("#ip-q")).toHaveValue("");
  await expect(page.locator("#ip-q")).toBeFocused();
  await expect(page).not.toHaveURL(/q=/);

  await page.getByLabel("Custom", { exact: false }).first().check({ force: true });
  await expect(page.locator("#lucide")).toBeHidden();
  await expect(page.locator("#ip-count")).toHaveText(`${custom.length} of ${names.length} icons`);
  await page.getByLabel("Lucide", { exact: false }).first().check({ force: true });
  await page.locator('.ip-chip[data-category="map"]').click();
  expect((await shownNames(page)).length).toBe(
    manifest.icons.filter((i) => i.source !== "custom" && i.category === "map").length,
  );

  await page.getByLabel("All", { exact: false }).first().check({ force: true });
  await page.locator('.ip-chip[data-category="all"]').click();
  await page.locator("#ip-q").fill("bedd");
  await expect(page.locator("#ip-empty")).toBeVisible();
  await page.locator("#ip-empty [data-term]").first().click();
  await expect(page.locator("#ip-empty")).toBeHidden();
  expect((await shownNames(page)).length).toBeGreaterThan(0);
});

test("the detail panel shows the exact per-size symbol ids, and copy confirms where you clicked", async ({
  page,
  browserName,
  context,
}) => {
  if (browserName === "chromium") await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto(PAGE);
  await openIcon(page, "listing-sold");
  const dialog = page.locator("#ip-detail");
  await expect(dialog).toBeVisible();
  const hrefs = await dialog
    .locator("#ip-sizes use")
    .evaluateAll((els) => els.map((u) => u.getAttribute("href")));
  expect(hrefs).toEqual([
    "../dist/icons.svg#u-icon-listing-sold-16",
    "../dist/icons.svg#u-icon-listing-sold-20",
    "../dist/icons.svg#u-icon-listing-sold",
  ]);
  await expect(dialog.locator("#ip-sprite")).toContainText("icons.svg#u-icon-listing-sold");
  await dialog.locator(`.u-segmented__option:has(input[value="16"])`).click();
  await expect(dialog.locator("#ip-sprite")).toContainText('class="u-icon u-icon--16"');
  await expect(dialog.locator("#ip-sprite")).toContainText("icons.svg#u-icon-listing-sold-16");
  await expect(dialog.locator("#ip-inline")).toContainText('width="16"');
  await dialog.locator(`.u-segmented__option:has(input[value="20"])`).click();
  await expect(dialog.locator("#ip-sprite")).toContainText("icons.svg#u-icon-listing-sold-20");
  await expect(dialog).toContainText("Apache-2.0");

  await dialog.locator("#ip-markup summary").click();
  await expect(dialog.locator("#ip-label-note")).toBeVisible();
  const copy = dialog.locator('[data-copy-target="ip-sprite"]');
  await copy.click();
  await expect(copy).toHaveText("Copied");
  await expect(dialog.locator("#ip-copy-status")).toContainText("Copied to clipboard");
  if (browserName === "chromium")
    expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(
      "icons.svg#u-icon-listing-sold-20",
    );
  await page.keyboard.press("Escape");

  // A Lucide icon uses one symbol at every size.
  await openIcon(page, "bed");
  const lucide = await dialog
    .locator("#ip-sizes use")
    .evaluateAll((els) => els.map((u) => u.getAttribute("href")));
  expect(new Set(lucide)).toEqual(new Set(["../dist/icons.svg#u-icon-bed"]));
  await dialog.locator(`.u-segmented__option:has(input[value="16"])`).click();
  await expect(dialog.locator("#ip-sprite")).toContainText('class="u-icon u-icon--16"');
  await expect(dialog.locator("#ip-sprite")).toContainText("icons.svg#u-icon-bed");
  await expect(dialog.locator("#ip-sprite")).not.toContainText("bed-16");
  await expect(dialog).toContainText("ISC");
  await expect(dialog.locator(".ip-context__lead")).toContainText("3 beds");
  await page.keyboard.press("Escape");
  await openIcon(page, "hoa");
  await expect(dialog.locator(".ip-context__lead")).toContainText("$320/mo");
});

test("keyboard: arrows move through the grid, Enter opens, Escape closes and returns focus", async ({
  page,
}) => {
  await page.goto(PAGE);
  await page.locator("#ip-q").focus();
  await page.keyboard.press("ArrowDown");
  const first = await shown(page).first().getAttribute("data-icon");
  await expect(tile(page, first)).toBeFocused();
  await page.keyboard.press("ArrowRight");
  const second = await shown(page).nth(1).getAttribute("data-icon");
  await expect(tile(page, second)).toBeFocused();
  await page.keyboard.press("ArrowDown");
  const moved = await page.evaluate(() => document.activeElement.dataset.icon);
  expect(moved).not.toBe(second);
  await page.keyboard.press("ArrowUp");
  await expect(tile(page, second)).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Enter");
  await expect(page.locator("#ip-detail")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("#ip-detail")).toBeHidden();
  await expect(tile(page, first)).toBeFocused();
});

test("a Lucide or status icon renders 1.5, 1.75 and 2 px strokes at 16, 20 and 24", async ({ page }) => {
  // The phone toolbar uses numeric size labels; compare the visible glyphs at a wide viewport.
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(PAGE);
  const rendered = [];
  for (const id of ["house", "status-warning"]) {
    await openIcon(page, id);
    rendered.push(
      await page.locator("#ip-sizes svg").evaluateAll((svgs) =>
        svgs.map((svg) => {
          const scale = svg.getBoundingClientRect().width / 24; // these symbols are drawn on the 24 grid
          return parseFloat(getComputedStyle(svg).strokeWidth) * scale;
        }),
      ),
    );
    await page.keyboard.press("Escape");
  }
  for (const widths of rendered) widths.forEach((w, i) => expect(w).toBeCloseTo([1.5, 1.75, 2][i], 2));
});

test("a directional icon is mirrored in right-to-left text and a plain one is not", async ({ page }) => {
  await page.goto(PAGE);
  const transform = (dir, id) =>
    page.evaluate(
      ([dir, id]) => {
        document.documentElement.dir = dir;
        const svg = document.querySelector(`.ip-tile[data-icon="${id}"] svg.u-icon--24`);
        return getComputedStyle(svg).transform;
      },
      [dir, id],
    );
  expect(await transform("ltr", "arrow-left")).toBe("none");
  expect(await transform("rtl", "arrow-left")).toBe("matrix(-1, 0, 0, 1, 0, 0)");
  expect(await transform("rtl", "house")).toBe("none");
});

for (const width of [320, 390])
  test(`no horizontal overflow at ${width}px, with the panel open too`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto(PAGE);
    const wide = () => page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
    expect(await wide()).toBe(false);
    await page.locator("#ip-q").fill("bed");
    expect(await wide()).toBe(false);
    await openIcon(page, "bed");
    expect(await wide()).toBe(false);
    const box = await page.locator("#ip-detail").boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(width + 1);
  });

test("tiles are at least 44px and the grid has 6 to 10 columns on desktop, 2 to 3 on a phone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(PAGE);
  const columns = () =>
    page.evaluate(() => {
      const tops = [...document.querySelectorAll("#custom .ip-tile")].map((t) =>
        Math.round(t.getBoundingClientRect().top),
      );
      return tops.filter((t) => t === tops[0]).length;
    });
  expect(await columns()).toBeGreaterThanOrEqual(6);
  expect(await columns()).toBeLessThanOrEqual(10);
  const box = await tile(page, "bed").boundingBox();
  expect(box.height).toBeGreaterThanOrEqual(44);
  expect(box.width).toBeGreaterThanOrEqual(44);
  await page.setViewportSize({ width: 390, height: 800 });
  expect(await columns()).toBeGreaterThanOrEqual(2);
  expect(await columns()).toBeLessThanOrEqual(3);
});

for (const scheme of ["light", "dark"])
  test(`axe passes in ${scheme}, with the panel closed and open`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto(PAGE);
    const run = async () =>
      (await new AxeBuilder({ page }).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0].target}`);
    expect(await run()).toEqual([]);
    await openIcon(page, "hoa");
    await expect(page.locator("#ip-detail")).toBeVisible();
    // Axe reads colors, so it waits for the panel's entrance to finish rather than catching it mid-fade.
    await page.evaluate(() => Promise.allSettled(document.getAnimations().map((a) => a.finished)));
    expect(await run()).toEqual([]);
  });

test("the page uses the docs shell and theme control without a redundant breadcrumb", async ({ page }) => {
  await page.goto(PAGE);
  await expect(page.locator(".u-breadcrumbs")).toHaveCount(0);
  await expect(page.locator("#s-theme")).toBeVisible();
  await expect(page.locator(".ip-license")).toContainText("Lucide icons: ISC. Uniform glyphs: Apache-2.0");
  await expect(page.locator(".ip-license")).toContainText("Brand marks: see LICENSE-BRAND");
});

test("desktop inspector keeps search available and navigates only filtered results", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(PAGE);
  const search = page.locator("#ip-q");
  await search.fill("listing");
  const results = await shownNames(page);
  expect(results.length).toBeGreaterThan(1);
  await openIcon(page, results[0]);
  await expect(page.locator("#ip-inspector #ip-detail")).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.locator("#ip-previous")).toBeDisabled();
  await page.locator("#ip-next").click();
  await expect(tile(page, results[1])).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#ip-position")).toContainText(`2 of ${results.length}`);
  await expect(search).toHaveValue("listing");
  await search.fill("zzzznomatch");
  await expect(page.locator("#ip-detail")).toBeHidden();
  await expect(page.locator(".ip-catalog")).toBeVisible();
  await expect(page.locator('.ip-tile[aria-pressed="true"]')).toHaveCount(0);
});

test("global size uses optical symbols, follows copying and survives navigation and reload", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(PAGE);
  await openIcon(page, "listing-sold");
  await page.locator('input[name="ip-size"][value="16"]').check();
  const glyph = tile(page, "listing-sold").locator("svg");
  await expect(glyph.locator("use")).toHaveAttribute("href", /#u-icon-listing-sold-16$/);
  expect((await glyph.boundingBox()).width).toBe(16);
  await expect(page.locator("#ip-specimen-glyph use")).toHaveAttribute("href", /#u-icon-listing-sold-16$/);
  await expect(tile(page, "bed").locator("use")).toHaveAttribute("href", /#u-icon-bed$/);
  await openIcon(page, "listing-sold");
  await expect(page.locator('input[name="ip-size"][value="16"]')).toBeChecked();
  await expect(page.locator("#ip-sprite")).toContainText("u-icon-listing-sold-16");
  await page.locator('input[name="ip-size"][value="20"]').check();
  await expect(page.locator('input[name="ip-size"][value="20"]')).toBeChecked();
  await expect(tile(page, "listing-sold").locator("use")).toHaveAttribute("href", /#u-icon-listing-sold-20$/);
  await page.locator("#ip-next").click();
  await expect(page.locator('input[name="ip-size"][value="20"]')).toBeChecked();
  const selected = await page.locator('.ip-tile[aria-pressed="true"]').getAttribute("data-icon");
  await page.reload();
  await expect(tile(page, selected)).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator('input[name="ip-size"][value="20"]')).toBeChecked();
});

test("one inline workbench keeps its selection across desktop and mobile", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(PAGE);
  await openIcon(page, "bed");
  await expect(page.locator("#ip-context")).toBeVisible();
  await expect(page.locator(".ip-context__lead svg")).toHaveClass(/u-icon--16/);
  await expect(page.locator(".ip-context__lead")).toContainText("3 beds");
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator("#ip-inspector #ip-detail")).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.locator("#ip-detail")).toHaveCount(1);
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.locator("#ip-inspector #ip-detail")).toBeVisible();
  await expect(tile(page, "bed")).toHaveAttribute("aria-pressed", "true");
  await page.locator("#ip-detail [data-close]").click();
  await expect(tile(page, "bed")).toBeFocused();
});

test("inline details keep the grid available and copy failure recovers in place", async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 800 });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: async () => {
          throw Error("Unavailable");
        },
      },
    });
    document.execCommand = () => false;
  });
  await page.goto(PAGE);
  await openIcon(page, "bed");
  await expect(page.locator("#ip-inspector")).toHaveCSS("position", "sticky");
  await expect(page.locator(".ip-catalog")).toBeVisible();
  await page.locator('[data-copy-target="ip-inline"]').click();
  await expect(page.locator("#ip-markup")).toHaveAttribute("open", "");
  await expect(page.locator("#ip-inline").locator("..")).toBeFocused();
  await expect(page.locator("#ip-copy-status")).toContainText("Could not copy");
});

test("late SVG completion cannot replace the newly selected icon", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  let release;
  const wait = new Promise((resolve) => (release = resolve));
  await page.route("**/dist/icons/listing-sold-16.svg*", async (route) => {
    await wait;
    await route.continue();
  });
  await page.goto(PAGE);
  await openIcon(page, "bed");
  await page.locator('input[name="ip-size"][value="16"]').check();
  await openIcon(page, "listing-sold");
  await expect(page.locator('[data-copy-target="ip-inline"]')).toBeDisabled();
  await openIcon(page, "bed");
  await expect(page.locator('[data-copy-target="ip-inline"]')).toBeEnabled();
  const currentSvg = await page.locator("#ip-inline").textContent();
  const response = page.waitForResponse(/\/icons\/listing-sold-16\.svg/);
  release();
  await (await response).finished();
  await page.evaluate(() => Promise.resolve());
  await expect(page.locator("#ip-detail-title")).toHaveText("Bed");
  await expect(page.locator("#ip-inline")).toHaveText(currentSvg);
  await expect(tile(page, "bed")).toHaveAttribute("aria-pressed", "true");
});

test("size previews are the controls and examples match the selected icon", async ({ page }) => {
  await page.goto(PAGE);
  await openIcon(page, "at-sign");
  const detail = page.locator("#ip-detail");
  await expect(detail.locator('input[name="ip-size"]')).toHaveCount(3);
  await expect(detail.getByRole("radio", { name: "24px", exact: true })).toBeChecked();
  await detail.getByRole("radio", { name: "16px", exact: true }).check();
  await expect(detail.locator("#ip-inline")).toContainText('width="16"');
  await expect(detail.locator("#ip-context")).toContainText("hello@example.com");
  await expect(detail).not.toContainText("Listing fact");
  await expect(detail).not.toContainText("Snippet size");
  await expect(detail.getByRole("button", { name: "Copy SVG", exact: true })).toBeEnabled();
  await expect(detail.getByRole("button", { name: "Copy sprite", exact: true })).toBeHidden();
  await page.keyboard.press("Escape");
  await openIcon(page, "arrow-left");
  await expect(detail.locator("#ip-context")).toBeVisible();
  await expect(detail.locator("#ip-context-preview")).toHaveAccessibleName(
    "Navigation example: Back to listings",
  );
});

test("category strip scrolls in one row and inspector aligns its own header", async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 900 });
  await page.goto(PAGE);
  const strip = page.locator(".ip-filters .ip-chips");
  expect(
    await strip.evaluate((group) => {
      const rows = [...group.children].map((chip) => Math.round(chip.getBoundingClientRect().top));
      return new Set(rows).size === 1 && group.scrollWidth > group.clientWidth;
    }),
  ).toBe(true);
  await strip.locator("button").last().scrollIntoViewIfNeeded();
  expect(await strip.evaluate((group) => group.scrollLeft)).toBeGreaterThan(0);
  const name = tile(page, "listing-price-reduced").locator(".ip-tile__name");
  await expect(name).toHaveText("Price reduced");
  await openIcon(page, "listing-price-reduced");
  const header = page.locator(".ip-detail__header");
  const title = await header.locator(".ip-identity").boundingBox();
  const close = await header.locator("[data-close]").boundingBox();
  expect(Math.abs(title.y + title.height / 2 - (close.y + close.height / 2))).toBeLessThan(1);
  await expect(header).toContainText("listing-price-reduced");
  expect(
    await page.locator("#ip-detail").evaluate((detail) => {
      const panel = detail.parentElement;
      return Math.abs(
        detail.getBoundingClientRect().top -
          panel.getBoundingClientRect().top -
          parseFloat(getComputedStyle(panel).paddingTop) -
          parseFloat(getComputedStyle(panel).borderTopWidth),
      );
    }),
  ).toBeLessThan(1);
  await expect(header.locator("#ip-detail-meta")).toBeVisible();
  await expect(page.locator("#ip-next")).toBeVisible();
  await expect(page.locator("#ip-label-note")).toBeHidden();
});

test("all example presentations show selected artwork without introducing fake actions", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(PAGE);
  for (const [name, context, label, selector, size] of [
    ["save", "Button", "Save changes", "button.u-button", 20],
    ["arrow-left", "Navigation", "Back to listings", ".u-nav a", 20],
    ["at-sign", "Detail", "hello@example.com", ".u-card__facts", 16],
    ["status-warning", "Status", "Unsaved changes", ".u-tag", 16],
    ["ellipsis", "Button", "More listing actions", "button.u-button", 20],
    ["hoa", "Detail", "HOA $320/mo", ".u-card__facts", 16],
  ]) {
    await openIcon(page, name);
    await expect(page.locator("#ip-context")).toBeVisible();
    await expect(page.locator("#ip-context-preview")).toHaveAccessibleName(`${context} example: ${label}`);
    const sample = page.locator("#ip-context-sample");
    await expect(sample).toHaveAttribute("inert", "");
    await expect(sample.locator(selector)).toContainText(label);
    await expect(sample.locator("svg")).toHaveCount(1);
    await expect(sample.locator("svg")).toHaveClass(new RegExp(`u-icon--${size}`));
    const icon = manifest.icons.find((icon) => icon.name === name);
    await expect(sample.locator("use")).toHaveAttribute("href", `../dist/icons.svg#${icon.symbols[size]}`);
  }
});

test("standalone SVG exports are named for ordinary and abstract icons", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(PAGE);
  await expect(page.locator('input[name="ip-preview-size"]')).toHaveCount(0);
  for (const [name, label] of [
    ["bed", "Bed"],
    ["hoa", "Homeowners association"],
  ]) {
    await openIcon(page, name);
    await expect(page.locator("#ip-inline")).toContainText('role="img"');
    await expect(page.locator("#ip-inline")).toContainText(`aria-label="${label}"`);
    await expect(page.locator("#ip-sprite")).toContainText(`aria-label="${label}"`);
    await expect(page.locator("#ip-inline")).not.toContainText('aria-hidden="true"');
  }
  await openIcon(page, "grip-vertical");
  const sample = page.locator("#ip-context-sample");
  await expect(sample.locator(".ip-reorder-label")).toHaveText("Kitchen photo");
  await expect(sample.locator("button")).toHaveAttribute("aria-label", "Reorder photo");
  await expect(sample).toHaveAttribute("inert", "");
});

test("source captions and counts remain whole on a narrow screen", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto(PAGE);
  await page.evaluate(() => document.fonts.ready);
  const source = page.getByRole("group", { name: "Source", exact: true });
  await expect(source).toBeVisible();
  const lines = await source.locator(".u-segmented__label").evaluateAll((labels) =>
    labels.flatMap((label) => {
      return [label.firstChild, label.querySelector(".ip-source__n").firstChild].map((text) => {
        const range = document.createRange();
        range.selectNodeContents(text);
        return range.getClientRects().length;
      });
    }),
  );
  expect(lines).toEqual([1, 1, 1, 1, 1, 1]);
  await source.getByRole("radio").last().focus();
  await expect(source.getByRole("radio").last()).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test("header search results stay above the sticky icon toolbar", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(PAGE);
  await page.locator("[data-s-search-input]").first().fill("s");
  const results = page.getByRole("listbox", { name: "Results", exact: true }).first();
  await expect(results).toBeVisible();
  expect(
    await results.evaluate((list) => {
      const box = list.getBoundingClientRect();
      const toolbar = document.querySelector(".ip-toolbar").getBoundingClientRect();
      const y = Math.max(box.top + 2, toolbar.top + 10);
      return y < box.bottom && list.contains(document.elementFromPoint(box.x + box.width / 2, y));
    }),
  ).toBe(true);
});

test("select another icon directly without moving the grid or scrolling", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(PAGE);
  await page.locator("#ip-q").fill("listing");
  const position = () =>
    page.evaluate(() => ({
      grid: document.querySelector(".ip-grid").getBoundingClientRect().top + window.scrollY,
      preview: document.querySelector("#ip-inspector").getBoundingClientRect().height,
      scroll: window.scrollY,
    }));
  const before = await position();
  await openIcon(page, "listing-new");
  expect(await position()).toEqual(before);
  await expect(page.locator(".ip-catalog")).toBeVisible();
  await expect(page.locator("#ip-inspector")).toBeVisible();
  await openIcon(page, "listing-sold");
  await expect(page.locator("#ip-detail-title")).toHaveText("Sold");
  expect(await position()).toEqual(before);
  await page.locator("#ip-markup summary").click();
  await expect(page.getByRole("region", { name: "Icon source" })).toBeVisible();
  expect(await position()).toEqual(before);
  await page.getByRole("button", { name: "Close code", exact: true }).click();
  expect(await position()).toEqual(before);
  await expect(page.locator("#ip-detail")).toHaveCount(1);
  await expect(page.locator("#ip-q")).toHaveValue("listing");
  await expect(page.getByRole("button", { name: "Back to icons" })).toHaveCount(0);
  await page.locator("[data-close]").click();
  await expect(tile(page, "listing-sold")).toBeFocused();
  expect(await position()).toEqual(before);
});

test("late enhancement preserves the reserved toolbar, preview and grid geometry", async ({ page }) => {
  // Let the document and fonts finish normally; defer only the icon module's execution.
  await page.route("**/icons-page.js*", async (route) => {
    const response = await route.fetch();
    const source = await response.text();
    await route.fulfill({ response, body: `globalThis.__startIcons = () => {\n${source}\n};` });
  });
  await page.goto(PAGE);
  await page.evaluate(() => document.fonts.ready);
  const geometry = () =>
    page.evaluate(() => ({
      grid: document.querySelector(".ip-grid").getBoundingClientRect().top,
      preview: document.querySelector("#ip-inspector").getBoundingClientRect().height,
      toolbar: document.querySelector("#ip-toolbar").getBoundingClientRect().height,
    }));
  const before = await geometry();
  await expect(page.locator("#ip-toolbar")).toHaveAttribute("inert", "");
  await page.evaluate(() => globalThis.__startIcons());
  await expect(page.locator("#ip-toolbar")).not.toHaveAttribute("inert", "");
  await expect(page.locator("#ip-detail")).toBeVisible();
  expect(await geometry()).toEqual(before);
});
