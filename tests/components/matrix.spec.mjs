import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { matrixSpec } from "../fixtures/charts-data.mjs";
import { openData, fitsWidth } from "../support/data.mjs";

// Comparison matrix: records side by side, every row on one scale from zero, the best value named in words,
// a sticky header and first column, a narrow layout, unknown cells, right-to-left and forced colors.
const SCRIPTS = ["strings.js", "format.js", "matrix.js"];
const draw = async (page, spec = matrixSpec, options = {}) => {
  await openData(page, `<div id="m"></div>`, { scripts: SCRIPTS, ...options });
  await page.evaluate((spec) => UniformMatrix.draw(document.getElementById("m"), spec), spec);
};

// Drawn lengths of a row's bars against the row's own scale, from the rects the browser laid out.
const rowBars = (page, row) =>
  page
    .locator("#m tbody tr")
    .nth(row)
    .evaluate((tr) =>
      [...tr.querySelectorAll("svg.u-matrix__bar")].map((svg) => {
        const track = svg.querySelector(".u-matrix__track").getBoundingClientRect();
        const fill = svg.querySelector(".u-matrix__fill").getBoundingClientRect();
        return {
          value: Number(svg.dataset.uValue),
          max: Number(svg.dataset.uMax),
          share: fill.width / track.width,
        };
      }),
    );

for (const theme of ["dark", "light"])
  for (const contrast of ["", "more"])
    test(`matrix: no axe violations in the ${theme} theme${contrast ? " with more contrast" : ""}`, async ({
      page,
    }) => {
      await draw(page, matrixSpec, { theme, contrast });
      const { violations } = await new AxeBuilder({ page }).include("main").analyze();
      expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" ")}`)).toEqual([]);
    });

test("every bar is drawn to its value on the scale its whole row shares", async ({ page }) => {
  await draw(page);
  for (let row = 0; row < matrixSpec.rows.length; row++) {
    const bars = await rowBars(page, row);
    const spec = matrixSpec.rows[row];
    const present = bars.filter((b) => !Number.isNaN(b.value));
    expect(present.length).toBe(spec.values.filter((v) => v != null).length);
    // One scale per row: the same maximum on every bar, and the longest bar is the largest value.
    expect(new Set(present.map((b) => b.max)).size, `row ${row} shares one max`).toBe(1);
    expect(present[0].max).toBe(spec.max ?? Math.max(...spec.values.filter((v) => v != null)));
    for (const b of present)
      expect(Math.abs(b.share - b.value / b.max), `row ${row}: ${b.value}`).toBeLessThan(0.005);
  }
});

test("a row given a max shares that scale, so a smaller value is a shorter bar than its row's largest", async ({
  page,
}) => {
  await draw(page);
  const bars = await rowBars(page, 2); // Bedrooms 3, 3, 4 on a scale of 6
  expect(bars.map((b) => b.max)).toEqual([6, 6, 6]);
  expect(bars[2].share).toBeGreaterThan(bars[0].share);
  expect(bars[2].share).toBeLessThan(0.7);
});

test("the best value is named in words with the direction that wins, and only there", async ({ page }) => {
  await draw(page);
  const best = await page.locator("#m tbody tr").evaluateAll((trs) =>
    trs.map((tr) => ({
      label: tr.cells[0].firstChild.textContent,
      note: tr.cells[0].querySelector(".u-matrix__note")?.textContent ?? null,
      best: [...tr.cells].map((c, i) => (c.hasAttribute("data-u-best") ? i : null)).filter((i) => i !== null),
      words: [...tr.querySelectorAll(".u-matrix .u-tag--ok")].map((e) => e.textContent),
    })),
  );
  // Price: lower is better, 389,000 is the second record.
  expect(best[0]).toMatchObject({ note: "lower is better", best: [2], words: ["Best"] });
  // Area: higher is better, 2,400 is the third.
  expect(best[1]).toMatchObject({ note: "higher is better", best: [3], words: ["Best"] });
  // Bedrooms gives no direction, so nothing is marked and nothing is claimed.
  expect(best[2]).toMatchObject({ note: null, best: [], words: [] });
  // Days on market: lower is better among the known values (12), and an unknown cell is never best.
  expect(best[3]).toMatchObject({ best: [2], words: ["Best"] });
  expect(best[4]).toMatchObject({ best: [2] });
  // Best also takes an edge, so the mark is not the word alone.
  const edge = await page
    .locator("#m td[data-u-best]")
    .first()
    .evaluate((el) => getComputedStyle(el).borderInlineStartWidth);
  expect(edge).toBe("3px");
});

test("ties for best are all marked; a row of equal values or one value marks none", async ({ page }) => {
  await draw(page, {
    title: "Ties",
    records: ["A", "B", "C"],
    rows: [
      { label: "Tie", better: "higher", values: [5, 5, 3] },
      { label: "Same", better: "higher", values: [4, 4, 4] },
      { label: "Single", better: "lower", values: [7, null, null] },
    ],
  });
  const marked = await page
    .locator("#m tbody tr")
    .evaluateAll((trs) => trs.map((tr) => tr.querySelectorAll("[data-u-best]").length));
  expect(marked).toEqual([2, 0, 0]);
});

test("an unknown cell says Unknown in visible, muted words, never a zero or an empty bar", async ({
  page,
}) => {
  await draw(page);
  const cell = page.locator('#m td[data-u-state="unknown"]');
  await expect(cell).toHaveCount(1);
  await expect(cell).toHaveText("Unknown");
  await expect(cell.locator(".u-sr")).toHaveCount(0);
  await expect(cell.locator("svg")).toHaveCount(0);
  const [muted, plain] = await page.evaluate(() => [
    getComputedStyle(document.querySelector('#m td[data-u-state="unknown"]')).color,
    getComputedStyle(document.querySelector("#m td:not([data-u-state])")).color,
  ]);
  expect(muted).not.toBe(plain);
});

test("the four empty kinds take their words from UniformFormat.empty", async ({ page }) => {
  await draw(page, {
    title: "Empty kinds",
    records: ["A", "B", "C", "D"],
    rows: [
      {
        label: "Rate",
        better: "higher",
        values: [5, null, { state: "not-applicable" }, { state: "withheld" }],
        format: { style: "currency", currency: "USD", maximumFractionDigits: 0 },
      },
      {
        label: "Fees",
        values: [{ state: "zero" }, 3, 4, { state: "unknown" }],
        format: { style: "currency", currency: "USD", maximumFractionDigits: 0 },
      },
    ],
  });
  const words = await page.evaluate(() =>
    [...document.querySelectorAll("#m td[data-u-state]")].map((td) => [td.dataset.uState, td.textContent]),
  );
  expect(words).toEqual([
    ["unknown", "Unknown"],
    ["not-applicable", "Not applicable"],
    ["withheld", "Withheld"],
    ["zero", "$0$0, none"],
    ["unknown", "Unknown"],
  ]);
  // Each word is the one UniformFormat writes, in the page language too.
  await draw(
    page,
    { records: ["A", "B"], rows: [{ label: "R", values: [1, { state: "withheld" }] }] },
    { lang: "de" },
  );
  const german = await page.evaluate(() => UniformFormat.empty("withheld", { locale: "de" }).text);
  await expect(page.locator('#m td[data-u-state="withheld"]')).toHaveText(german);
  expect(
    await page.evaluate(() => {
      try {
        UniformMatrix.layout({ records: ["A", "B"], rows: [{ label: "R", values: [1, { state: "nope" }] }] });
      } catch (error) {
        return error.name;
      }
    }),
  ).toBe("RangeError");
});

test("values are truncated to the digits shown and follow the page language", async ({ page }) => {
  await draw(page, {
    title: "Truncation",
    records: ["A", "B"],
    rows: [{ label: "Rate", values: [1.999, 0.5], format: { maximumFractionDigits: 1 } }],
  });
  expect(await page.locator("#m .u-matrix__value").allTextContents()).toEqual(["1.9", "0.5"]);
  await draw(page, matrixSpec, { lang: "de" });
  expect((await page.locator("#m .u-matrix__value").first().textContent()).replace(/\s/g, " ")).toContain(
    "425.000",
  );
});

test("it is a named, focusable region with a header row, row headers and a caption", async ({ page }) => {
  await draw(page);
  const region = page.locator("#m .u-matrix");
  await expect(region).toHaveAttribute("role", "region");
  await expect(region).toHaveAttribute("tabindex", "0");
  await expect(region).toHaveAttribute("aria-label", matrixSpec.title);
  await expect(page.locator("#m caption")).toHaveText(matrixSpec.title);
  await expect(page.locator("#m thead th")).toHaveText(["Attribute", ...matrixSpec.records]);
  expect(await page.locator("#m tbody th[scope='row']").count()).toBe(matrixSpec.rows.length);
  // The drawn bars are decoration: the value is written.
  expect(await page.locator("#m svg.u-matrix__bar[aria-hidden='true']").count()).toBeGreaterThan(8);
});

test.describe("layout", () => {
  test("at 390px the page does not scroll sideways, the records scroll inside the region, and the first column stays", async ({
    page,
    browserName,
  }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await draw(page);
    expect(await fitsWidth(page)).toBe(true);
    const region = page.locator("#m .u-matrix");
    expect(await region.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
    await region.evaluate((el) => (el.scrollLeft = el.scrollWidth));
    const [wrapper, first, header] = await Promise.all([
      region.boundingBox(),
      page.locator("#m tbody th").first().boundingBox(),
      page.locator("#m thead th").first().boundingBox(),
    ]);
    expect(Math.abs(first.x - wrapper.x)).toBeLessThan(2);
    expect(Math.abs(header.x - wrapper.x)).toBeLessThan(2);
    if (browserName !== "webkit") {
      await region.evaluate((el) => (el.scrollLeft = 0));
      await region.focus();
      await page.keyboard.press("ArrowRight");
      await expect.poll(() => region.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
    }
  });

  test("the header stays while a tall matrix scrolls", async ({ page }) => {
    const rows = Array.from({ length: 20 }, (_, i) => ({ label: `Row ${i}`, values: [i + 1, i + 2] }));
    await draw(page, { title: "Tall", records: ["A", "B"], rows });
    const region = page.locator("#m .u-matrix");
    await region.evaluate((el) => (el.scrollTop = 300));
    const [wrapper, header] = await Promise.all([
      region.boundingBox(),
      page.locator("#m thead th").first().boundingBox(),
    ]);
    expect(Math.abs(header.y - wrapper.y)).toBeLessThan(2);
  });

  test("two, three and four records lay out; one and five are refused", async ({ page }) => {
    const rows = (n) => [{ label: "Price", values: Array.from({ length: n }, (_, i) => i + 1) }];
    for (const n of [2, 3, 4]) {
      await draw(page, { title: "N", records: Array.from({ length: n }, (_, i) => `R${i}`), rows: rows(n) });
      await expect(page.locator("#m thead th")).toHaveCount(n + 1);
    }
    for (const n of [1, 5]) {
      const message = await page.evaluate(
        ([n, rows]) => {
          try {
            UniformMatrix.layout({ title: "N", records: Array.from({ length: n }, (_, i) => `R${i}`), rows });
            return "no error";
          } catch (error) {
            return error.name;
          }
        },
        [n, rows(n)],
      );
      expect(message).toBe("RangeError");
    }
  });

  test("a negative value, a value above the row max and a wrong count are refused", async ({ page }) => {
    await draw(page);
    const results = await page.evaluate(() => {
      const attempt = (rows) => {
        try {
          UniformMatrix.layout({ records: ["A", "B"], rows });
          return "ok";
        } catch (error) {
          return error.name;
        }
      };
      return [
        attempt([{ label: "x", values: [-1, 2] }]),
        attempt([{ label: "x", values: [1, 9], max: 5 }]),
        attempt([{ label: "x", values: [1] }]),
        attempt([{ label: "x", values: [1, NaN] }]),
        attempt([{ label: "x", values: [1, 2], better: "bigger" }]),
        attempt([{ label: "x", values: [0, 0] }]),
      ];
    });
    expect(results).toEqual(["RangeError", "RangeError", "RangeError", "RangeError", "RangeError", "ok"]);
  });

  test("long record names and values wrap inside their cells at 320px", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await draw(page, {
      title: "Long",
      records: ["A very long street name that keeps going Apartment 4B", "Second"],
      rows: [
        { label: "An attribute with a long description of what it measures", values: [1234567890123, 5] },
      ],
    });
    expect(await fitsWidth(page)).toBe(true);
  });

  test("right-to-left mirrors the sticky column and the bars", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await draw(page, matrixSpec, { dir: "rtl" });
    const region = page.locator("#m .u-matrix");
    await region.evaluate((el) => (el.scrollLeft = -el.scrollWidth));
    const [wrapper, first] = await Promise.all([
      region.boundingBox(),
      page.locator("#m tbody th").first().boundingBox(),
    ]);
    expect(Math.abs(first.x + first.width - (wrapper.x + wrapper.width))).toBeLessThan(2);
    // The fill grows from the start edge (the right) in right-to-left.
    const bar = page.locator("#m svg.u-matrix__bar").first();
    const [track, fill] = await bar.evaluate((svg) => [
      svg.querySelector(".u-matrix__track").getBoundingClientRect().right,
      svg.querySelector(".u-matrix__fill").getBoundingClientRect().right,
    ]);
    expect(Math.abs(track - fill)).toBeLessThan(1);
  });
});

test("forced colors: the fill and the track stay apart, and Best is still written", async ({ page }) => {
  await draw(page);
  await page.emulateMedia({ forcedColors: "active" });
  test.skip(
    !(await page.evaluate(() => matchMedia("(forced-colors: active)").matches)),
    "no forced colors here",
  );
  const paint = await page
    .locator("svg.u-matrix__bar")
    .first()
    .evaluate((svg) => {
      const track = getComputedStyle(svg.querySelector(".u-matrix__track"));
      const fill = getComputedStyle(svg.querySelector(".u-matrix__fill"));
      return { track: `${track.fill}|${track.stroke}`, fill: fill.fill };
    });
  expect(paint.track).not.toContain(paint.fill);
  await expect(page.locator(".u-matrix .u-tag--ok").first()).toHaveText("Best");
});

test("rendered without JavaScript the matrix is the same table", async ({ browser }) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 390, height: 800 },
  });
  const page = await context.newPage();
  const html = globalThis.UniformMatrix.render(matrixSpec);
  await openData(page, html);
  await expect(page.locator(".u-matrix table")).toBeVisible();
  await expect(page.locator("[data-u-best]")).toHaveCount(4);
  expect(await fitsWidth(page)).toBe(true);
  await context.close();
});
