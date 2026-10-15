import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { openData, fitsWidth } from "../support/data.mjs";

// Facts: label and value pairs that follow the width of their own container, tabular figures, the four kinds of
// empty value, long content, right-to-left and forced colors.
const markup = readFileSync(new URL("../../site/examples/facts.html", import.meta.url), "utf8");
const box = (width, html = markup) => `<div id="box" style="max-inline-size:${width}">${html}</div>`;
const SCRIPTS = ["strings.js", "format.js"];

for (const theme of ["dark", "light"])
  test(`facts: no axe violations in the ${theme} theme`, async ({ page }) => {
    await openData(page, markup, { theme });
    const { violations } = await new AxeBuilder({ page }).include("main").analyze();
    expect(violations.map((v) => v.id)).toEqual([]);
  });

test("two columns when the list has room, one when it does not, whatever the viewport", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  const first = (id) =>
    page.locator(`#box .u-facts:not(.u-facts--stacked)`).evaluate((dl, id) => {
      const dt = dl.querySelector("dt").getBoundingClientRect();
      const dd = dl.querySelector("dd").getBoundingClientRect();
      return { sideBySide: dd.left > dt.left + 4 && Math.abs(dd.top - dt.top) < 12, id };
    }, id);
  await openData(page, box("40rem"));
  expect((await first("wide")).sideBySide).toBe(true);
  await openData(page, box("18rem"));
  expect((await first("narrow")).sideBySide).toBe(false);
  // And a narrow viewport with a wide container keeps two columns.
  await page.setViewportSize({ width: 700, height: 900 });
  await openData(page, box("40rem"));
  expect((await first("wide on a small viewport")).sideBySide).toBe(true);
});

test("the stacked variant is always one column", async ({ page }) => {
  await openData(page, box("40rem"));
  const sideBySide = await page.locator("#box .u-facts--stacked").evaluate((dl) => {
    const dt = dl.querySelector("dt").getBoundingClientRect();
    const dd = dl.querySelector("dd").getBoundingClientRect();
    return dd.left > dt.left + 4;
  });
  expect(sideBySide).toBe(false);
});

test("values use tabular figures", async ({ page }) => {
  await openData(page, markup);
  const numeric = await page
    .locator(".u-facts dd")
    .first()
    .evaluate((el) => getComputedStyle(el).fontVariantNumeric);
  expect(numeric).toContain("tabular-nums");
});

test.describe("the four empty values", () => {
  test("UniformFormat.put writes each in words, and the kind it returns marks the value", async ({
    page,
  }) => {
    await openData(
      page,
      `<dl class="u-facts"><dt>A</dt><dd id="a"></dd><dt>B</dt><dd id="b"></dd><dt>C</dt><dd id="c"></dd><dt>D</dt><dd id="d"></dd><dt>E</dt><dd id="e"></dd></dl>`,
      {
        scripts: SCRIPTS,
      },
    );
    const shown = await page.evaluate(() => {
      const put = (id, value, options) => {
        const el = document.getElementById(id);
        const { kind } = UniformFormat.put(el, value, options);
        if (kind !== "value") el.dataset.uState = kind;
        return { text: el.textContent, state: el.dataset.uState ?? null, visible: el.innerText };
      };
      return {
        known: put("a", 425000, { as: "currency", currency: "USD", digits: 0 }),
        unknown: put("b", null),
        na: put("c", { state: "not-applicable" }),
        withheld: put("d", { state: "withheld" }),
        zero: put("e", 0, { as: "currency", currency: "USD" }),
      };
    });
    expect(shown.known).toMatchObject({ text: "$425,000", state: null });
    expect(shown.unknown).toMatchObject({ state: "unknown" });
    expect(shown.unknown.text).toContain("Unknown");
    // (The dash itself is not asserted: the harness page can decode kit scripts as Latin-1.)
    expect(shown.unknown.visible.length).toBeGreaterThan("Unknown".length);
    expect(shown.na).toMatchObject({ state: "not-applicable", text: "Not applicable" });
    expect(shown.withheld).toMatchObject({ state: "withheld", text: "Withheld" });
    expect(shown.zero.state).toBe("zero");
    expect(shown.zero.text).toContain("none");
    // Four different words, so none is mistaken for another.
    expect(new Set([shown.unknown.text, shown.na.text, shown.withheld.text, shown.zero.text]).size).toBe(4);
  });

  test("an empty value in the example is muted and keeps its words for a screen reader", async ({ page }) => {
    await openData(page, markup);
    const states = await page.locator(".u-facts dd[data-u-state]").all();
    expect(states.length).toBe(4);
    const muted = await page.evaluate(() => {
      const probe = document.createElement("div");
      probe.style.color = "var(--u-color-on-surface-muted)";
      document.body.append(probe);
      const color = getComputedStyle(probe).color;
      probe.remove();
      return color;
    });
    for (const dd of states) {
      const state = await dd.getAttribute("data-u-state");
      const color = await dd.evaluate((el) => getComputedStyle(el).color);
      if (state === "zero") expect(color).not.toBe(muted);
      else expect(color).toBe(muted);
      expect((await dd.textContent()).trim().length).toBeGreaterThan(1);
    }
  });
});

test("long content wraps inside the list at 320px and in a 12rem container", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  const long = `<dl class="u-facts"><dt>${"Estimated-monthly-payment-including-everything".repeat(2)}</dt><dd>${"x".repeat(120)}</dd></dl>`;
  await openData(page, long);
  expect(await fitsWidth(page)).toBe(true);
  await openData(page, box("12rem", long));
  const overflow = await page.locator("#box .u-facts").evaluate((el) => el.scrollWidth > el.clientWidth + 1);
  expect(overflow).toBe(false);
});

test("an estimate keeps its qualifier next to the value", async ({ page }) => {
  await openData(page, markup);
  const note = page.locator(".u-facts__note").first();
  await expect(note).toHaveText("Estimated, not an appraisal");
  expect(await note.evaluate((el) => getComputedStyle(el).display)).toBe("block");
});

test("right-to-left puts the labels on the right", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await openData(page, box("40rem"), { dir: "rtl" });
  const [dt, dd] = await page.locator("#box .u-facts:not(.u-facts--stacked)").evaluate((dl) => {
    const rect = (el) => el.getBoundingClientRect();
    return [rect(dl.querySelector("dt")).right, rect(dl.querySelector("dd")).right];
  });
  expect(dt).toBeGreaterThan(dd);
});

test("200% and 400% zoom: the page does not scroll sideways", async ({ page }) => {
  for (const width of [640, 320]) {
    await page.setViewportSize({ width, height: 800 });
    await openData(page, markup);
    expect(await fitsWidth(page), `${width}px`).toBe(true);
  }
});

test("in forced colors an empty value is not drawn in a shade of its own", async ({ page }) => {
  await openData(page, markup, { contrast: "more" });
  await page.emulateMedia({ forcedColors: "active" });
  test.skip(
    !(await page.evaluate(() => matchMedia("(forced-colors: active)").matches)),
    "no forced colors here",
  );
  const [system, empty] = await page.evaluate(() => {
    const probe = document.createElement("div");
    probe.style.color = "CanvasText";
    document.body.append(probe);
    const system = getComputedStyle(probe).color;
    probe.remove();
    return [system, getComputedStyle(document.querySelector("dd[data-u-state='unknown']")).color];
  });
  expect(empty).toBe(system);
});

test("renders without JavaScript", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await openData(page, markup);
  await expect(page.locator(".u-facts").first()).toBeVisible();
  await expect(page.locator('dd[data-u-state="unknown"]')).toContainText("Unknown");
  await context.close();
});

test("two lists one after the other keep a gap", async ({ page }) => {
  await openData(page, markup);
  const [a, b] = await page
    .locator(".u-facts")
    .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON()));
  expect(b.top - a.bottom).toBeGreaterThanOrEqual(16);
});
