import { test, expect } from "@playwright/test";
import { SITE } from "./support/browser.mjs";
import { openKitPage } from "./support/kit-page.mjs";

// One media object. Every icon + title + description row in the kit is a .u-media: the icon is top-aligned to
// the title's first line (its centre is that line's centre, within 1px), the icon column is the icon's width
// plus one space step, and the description sits under the title at the title's start. The checks read
// geometry from a fixture of mixed icon and title sizes and from every page that has such rows (the docs
// home entry cards, the Playground picker), at 390, 768 and 1440 px in both themes, so a page that draws
// its own icon row, or a size that breaks the offset, fails here.
const VIEWPORTS = [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1440, height: 900 },
];
const SCHEMES = ["light", "dark"];

// Runs in the page: the geometry of every visible .u-media row.
function rows() {
  const visible = (el) => {
    const box = el.getBoundingClientRect();
    return box.width > 2 && box.height > 2 && getComputedStyle(el).visibility !== "hidden";
  };
  const firstLine = (el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    const rect = [...range.getClientRects()].find((r) => r.width > 0);
    return rect ?? el.getBoundingClientRect();
  };
  const lineCount = (el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    return new Set([...range.getClientRects()].filter((r) => r.width > 0).map((r) => Math.round(r.top))).size;
  };
  return [...document.querySelectorAll(".u-media")].filter(visible).map((row) => {
    const icon = row.querySelector(":scope > .u-media__icon");
    const body = row.querySelector(":scope > .u-media__body");
    const title = row.querySelector(".u-media__title");
    const text = row.querySelector(".u-media__text");
    const i = icon.getBoundingClientRect();
    const line = firstLine(title);
    const rowStyle = getComputedStyle(row);
    return {
      name: title.textContent.trim(),
      iconCentre: i.top + i.height / 2,
      lineCentre: line.top + line.height / 2,
      iconWidth: i.width,
      bodyStart: body.getBoundingClientRect().left - i.left,
      gap: parseFloat(rowStyle.columnGap),
      column: rowStyle.gridTemplateColumns.split(" ")[0],
      textStart: text ? text.getBoundingClientRect().left - title.getBoundingClientRect().left : 0,
      titleLines: lineCount(title),
      textBelow: text ? text.getBoundingClientRect().top >= title.getBoundingClientRect().bottom - 1 : true,
    };
  });
}

function expectRule(found) {
  expect(found.length).toBeGreaterThan(0);
  for (const row of found) {
    expect(
      Math.abs(row.iconCentre - row.lineCentre),
      `${row.name}: icon centre vs first line`,
    ).toBeLessThanOrEqual(1);
    // The icon column is the icon size plus one space step.
    expect(row.bodyStart, `${row.name}: icon column`).toBeCloseTo(row.iconWidth + row.gap, 0);
    expect(parseFloat(row.column), `${row.name}: column is the icon`).toBeCloseTo(row.iconWidth, 0);
    expect(row.textStart, `${row.name}: description at the title's start`).toBeCloseTo(0, 0);
    expect(row.textBelow, `${row.name}: description under the title`).toBe(true);
  }
}

const FIXTURE = (size, title, text, modifier = "") => `
  <div class="u-media ${modifier}" style="${size}">
    <svg class="u-icon u-media__icon" aria-hidden="true"><use href="/dist/icons.svg#u-icon-house" /></svg>
    <div class="u-media__body"><p class="u-media__title">${title}</p>${
      text ? `<p class="u-media__text">${text}</p>` : ""
    }</div>
  </div>`;

for (const scheme of SCHEMES)
  for (const viewport of VIEWPORTS)
    test(`the icon centres on the title's first line for any icon and title size (${scheme}, ${viewport.width})`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await page.emulateMedia({ colorScheme: scheme });
      const long =
        "A longer description that wraps to several lines in a narrow column, to prove the icon stays with the title.";
      await openKitPage(page, {
        stylesheets: ["design.css"],
        scripts: [],
        body: [
          FIXTURE("", "Default row", long),
          FIXTURE("--u-media-icon: 1rem", "Small icon", long),
          FIXTURE("--u-media-icon: 1.25rem", "Twenty pixel icon", "Short"),
          FIXTURE("--u-media-icon: 2rem", "Large icon, one line", ""),
          FIXTURE("", "A small title in a dense list", "Label-size description", "u-media--small"),
          FIXTURE(
            "",
            "A larger title that is long enough to wrap onto a second line inside a narrow phone column",
            long,
            "u-media--large",
          ),
          FIXTURE("--u-media-icon: 2rem; --u-media-icon-block: 1.5rem", "Wide picture", "Not square"),
        ].join(""),
      });
      expectRule(await page.evaluate(rows));
    });

for (const scheme of SCHEMES)
  for (const viewport of VIEWPORTS)
    test(`the docs entry cards and the Playground picker follow the rule (${scheme}, ${viewport.width})`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await page.emulateMedia({ colorScheme: scheme });
      await page.goto(`${SITE}/`);
      const entries = await page.evaluate(rows);
      expect(entries.map((r) => r.name)).toEqual(["Install", "Find a component", "Theme it"]);
      expectRule(entries);
      // The pictogram list is on screen on a desktop and a tablet; a phone picks from a select instead.
      await page.goto(`${SITE}/playground/`);
      const picker = await page.evaluate(rows);
      if (viewport.width >= 768) {
        expect(picker.length).toBeGreaterThan(8);
        expectRule(picker);
      }
      if (viewport.width === 1440) {
        // A title never wraps at desktop: the icon column costs the icon, not a block.
        for (const row of picker) expect(row.titleLines, `${row.name} wraps`).toBe(1);
      }
    });

test("no page keeps its own icon row beside the kit's", async ({ page }) => {
  await page.goto(`${SITE}/playground/`);
  await expect(page.locator(".g-preset-text")).toHaveCount(0);
  await expect(page.locator("[data-preset]:not(.u-media)")).toHaveCount(0);
  await page.goto(`${SITE}/`);
  await expect(page.locator(".s-entry .u-card__title")).toHaveCount(0);
});
