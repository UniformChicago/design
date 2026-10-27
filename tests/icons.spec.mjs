import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { readPng } from "./support/png.mjs";

const manifest = JSON.parse(readFileSync(new URL("../dist/icons.json", import.meta.url), "utf8"));
const names = manifest.icons.map((icon) => icon.name);
const custom = manifest.icons.filter((icon) => icon.source === "custom");
const PAGE = `${process.env.UNIFORM_SITE_URL}/icons/`;
const tile = (page, name) => page.locator(`.ip-tile[data-icon="${name}"]`);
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
      for (const el of document.querySelectorAll(".u-shell-header, .ip-toolbar"))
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
      const png = readPng(await page.screenshot());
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

test("the custom shelf comes first, with every custom glyph tagged, then the Lucide shelf", async ({
  page,
}) => {
  await page.goto(PAGE);
  const headings = await page.locator(".ip-shelf h2").allTextContents();
  expect(headings[0]).toContain("Uniform custom");
  expect(headings[1]).toContain("Lucide");
  const firstShelf = await page
    .locator("#custom .ip-tile")
    .evaluateAll((els) => els.map((e) => e.dataset.icon));
  expect(firstShelf.sort()).toEqual(custom.map((i) => i.name).sort());
  await expect(page.locator("#custom .ip-tag")).toHaveCount(custom.length);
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

  await page.getByLabel("Uniform custom", { exact: false }).first().check({ force: true });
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
  await tile(page, "listing-sold").click();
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
  await expect(dialog.locator("#ip-label-note")).toBeVisible();
  await expect(dialog).toContainText("Apache-2.0");

  const copy = dialog.locator('[data-copy-target="ip-sprite"]');
  await copy.click();
  await expect(copy).toHaveText("Copied");
  await expect(dialog.locator("#ip-copy-status")).toContainText("Copied the sprite snippet");
  if (browserName === "chromium")
    expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(
      "icons.svg#u-icon-listing-sold-20",
    );
  await page.keyboard.press("Escape");

  // A Lucide icon uses one symbol at every size.
  await tile(page, "bed").click();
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
  await tile(page, "hoa").click();
  await expect(dialog.locator(".ip-context__lead")).toContainText("$320/mo");
});

test("the quickstart snippet copies with a confirmation", async ({ page }) => {
  await page.goto(PAGE);
  const button = page.locator('[data-copy-target="ip-quick"]');
  await button.click();
  await expect(button).toHaveText("Copied");
  await expect(page.locator("#use [role=status]")).toContainText("Copied the snippet");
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
  await page.goto(PAGE);
  const rendered = [];
  for (const id of ["house", "status-warning"]) {
    await tile(page, id).click();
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
    await tile(page, "bed").click();
    expect(await wide()).toBe(false);
    const box = await page.locator("#ip-detail").boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(width + 1);
  });

test("tiles are at least 44px and the grid has 6 to 8 columns on desktop, 2 to 3 on a phone", async ({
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
  expect(await columns()).toBeLessThanOrEqual(8);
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
    await tile(page, "hoa").click();
    await expect(page.locator("#ip-detail")).toBeVisible();
    // Axe reads colors, so it waits for the panel's entrance to finish rather than catching it mid-fade.
    await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished)));
    expect(await run()).toEqual([]);
  });

test("the page sits in the docs shell with a way back and a theme control", async ({ page }) => {
  await page.goto(PAGE);
  await expect(page.locator("header.u-shell-header")).toBeVisible();
  await expect(page.locator(".u-breadcrumbs a").first()).toHaveText("Docs");
  await expect(page.locator("#s-theme")).toBeVisible();
  await expect(page.locator(".ip-license")).toContainText("Lucide icons: ISC. Uniform glyphs: Apache-2.0");
  await expect(page.locator(".ip-license")).toContainText("Brand marks: see LICENSE-BRAND");
});
