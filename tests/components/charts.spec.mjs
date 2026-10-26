import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import { specs } from "../fixtures/charts-data.mjs";
import { openData, fitsWidth } from "../support/data.mjs";
import { cvdDistance } from "../../build/theme-engine.mjs";
import { deltaE } from "../../build/color.mjs";

// Charts, the parts beyond the honesty checks in tests/charts.spec.mjs: labels that never overlap at any
// width, the data table, forced colors, the categorical palette under simulated color-vision deficiencies,
// and status colors kept out of the plot.
const system = JSON.parse(readFileSync(new URL("../../tokens/system.json", import.meta.url), "utf8"));
const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const dense = {
  bars: {
    type: "bar",
    title: "Twelve months, three series",
    labels: months,
    series: [
      {
        label: "Active",
        values: [1999, 12500, 3300, 4100, 5200, 6100, 7400, 8800, 9100, 10200, 11300, 12400],
      },
      { label: "Pending", values: [900, 1200, 1300, 1400, 1500, 1600, 1700, 1800, 1900, 2000, 2100, 2200] },
      { label: "Closed", values: [300, 400, 500, 600, 700, 800, 900, 1000, 1100, 1200, 1300, 1400] },
    ],
  },
  words: {
    type: "bar",
    title: "Long category names",
    labels: ["Downtown core", "Northside", "Lakefront east", "Old Town", "Westgate", "Southport"],
    series: [{ label: "Sales", values: [412, 380, 512, 298, 276, 330] }],
  },
  stacked: {
    type: "stacked",
    title: "Quarters",
    labels: Array.from({ length: 8 }, (_, i) => `Quarter ${i + 1}`),
    series: [
      { label: "A", values: [12, 15, 11, 18, 14, 16, 13, 17] },
      { label: "B", values: [5, 7, 6, 9, 6, 8, 7, 9] },
    ],
  },
  line: {
    type: "line",
    title: "Visits and inquiries",
    labels: months,
    series: [
      { label: "Visits", values: [120, 150, 135, 180, 210, 190, 175, 160, 188, 205, 199, 230] },
      { label: "Inquiries", values: [30, 42, 38, 55, 61, 52, 49, 44, 58, 63, 60, 71] },
    ],
  },
  spark: specs.views,
};
const WIDTHS = [160, 200, 240, 320, 358, 480, 640];

const draw = async (page, spec, width, { theme = "dark" } = {}) => {
  await openData(page, `<figure id="c" style="inline-size:${width}px;margin:0"></figure>`, {
    theme,
    scripts: ["strings.js", "charts.js"],
  });
  await page.evaluate((spec) => UniformCharts.draw(document.getElementById("c"), spec), spec);
};

const shown = (page) =>
  page.evaluate(() => {
    const items = [...document.querySelectorAll("#c text")]
      .filter((t) => getComputedStyle(t).display !== "none")
      .map((t) => ({
        text: t.textContent,
        states: t.dataset.uStates ?? null,
        box: t.getBoundingClientRect(),
      }));
    const bad = [];
    for (let i = 0; i < items.length; i++)
      for (let j = i + 1; j < items.length; j++) {
        const a = items[i].box;
        const b = items[j].box;
        if (
          a.left < b.right - 0.5 &&
          b.left < a.right - 0.5 &&
          a.top < b.bottom - 0.5 &&
          b.top < a.bottom - 0.5
        )
          bad.push(`${items[i].text} / ${items[j].text}`);
      }
    return { items: items.map((i) => ({ text: i.text, states: i.states })), bad };
  });

test.describe("labels never overlap", () => {
  for (const [name, spec] of Object.entries(dense))
    test(`${name}: no two texts touch at any width from 160px to 640px`, async ({ page }) => {
      for (const width of WIDTHS) {
        await draw(page, spec, width);
        const result = await shown(page);
        expect(result.bad, `${name} at ${width}px`).toEqual([]);
        expect(result.items.length, `${name} at ${width}px keeps something`).toBeGreaterThan(0);
      }
    });

  test("control: with the thinning rules defeated the same chart does overlap", async ({ page }) => {
    await openData(page, `<figure id="c" style="inline-size:240px;margin:0"></figure>`, {
      head: "<style>#c text[data-u-min]{display:inline !important}</style>",
      scripts: ["strings.js", "charts.js"],
    });
    await page.evaluate((spec) => UniformCharts.draw(document.getElementById("c"), spec), dense.bars);
    expect((await shown(page)).bad.length).toBeGreaterThan(3);
  });

  test("a chart with room keeps every label; a narrow one thins evenly and keeps the largest value", async ({
    page,
  }) => {
    await draw(page, dense.bars, 640);
    const wide = await shown(page);
    await draw(page, dense.bars, 240);
    const narrow = await shown(page);
    expect(narrow.items.length).toBeLessThan(wide.items.length);
    // The largest value is the last text to go.
    expect(narrow.items.some((i) => i.states === "12500")).toBe(true);
    // The first and last category stay (both ends are the next most important).
    const cats = narrow.items.map((i) => i.text).filter((t) => months.includes(t));
    expect(cats).toContain("Jan");
    expect(cats).toContain("Dec");
    // A simple six-bar chart is not thinned at phone width.
    await draw(page, specs.revenue, 358);
    expect((await shown(page)).items.length).toBe(12);
  });

  test("zoom: the same chart at 400% (80px of 320 css px per inch) still has no touching texts", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await openData(page, `<figure id="c" style="margin:0"></figure>`, {
      scripts: ["strings.js", "charts.js"],
    });
    await page.evaluate((spec) => UniformCharts.draw(document.getElementById("c"), spec), dense.line);
    expect((await shown(page)).bad).toEqual([]);
    expect(await fitsWidth(page)).toBe(true);
  });

  test("right-to-left and a German page still do not overlap", async ({ page }) => {
    await openData(page, `<figure id="c" style="inline-size:320px;margin:0"></figure>`, {
      dir: "rtl",
      lang: "de",
      scripts: ["strings.js", "charts.js"],
    });
    await page.evaluate((spec) => UniformCharts.draw(document.getElementById("c"), spec), dense.bars);
    expect((await shown(page)).bad).toEqual([]);
  });

  test("the text alternative still states every value when texts are thinned", async ({ page }) => {
    await draw(page, dense.bars, 200);
    const label = await page.locator("#c svg").first().getAttribute("aria-label");
    for (const value of ["1,999", "12,500", "2,200", "1,400"]) expect(label).toContain(value);
  });
});

test.describe("data table alternative", () => {
  const spec = { ...specs.revenue, table: true };

  test("a native disclosure the keyboard opens, holding a named region of the same numbers", async ({
    page,
    browserName,
  }) => {
    await draw(page, spec, 358);
    const summary = page.locator("#c details.u-chart__data > summary");
    await expect(summary).toHaveText("Data table");
    await expect(page.locator("#c table")).toBeHidden();
    await summary.focus();
    await expect(summary).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.locator("#c details")).toHaveAttribute("open", "");
    const region = page.locator("#c .u-table");
    await expect(region).toBeVisible();
    await expect(region).toHaveAttribute("role", "region");
    await expect(region).toHaveAttribute("aria-label", spec.title);
    await expect(region).toHaveAttribute("tabindex", "0");
    const rows = await page
      .locator("#c tbody tr")
      .evaluateAll((trs) => trs.map((tr) => [...tr.cells].map((c) => c.textContent)));
    expect(rows).toEqual(spec.labels.map((l, i) => [l, String(spec.series[0].values[i])]));
    await expect(page.locator("#c thead th")).toHaveText(["Category", "Revenue"]);
    expect(await page.locator("#c tbody th").first().getAttribute("scope")).toBe("row");
    // Space closes it again.
    await summary.focus();
    await page.keyboard.press(browserName === "webkit" ? "Enter" : "Space");
    await expect(page.locator("#c table")).toBeHidden();
  });

  test("axe is clean with the table open, in both themes", async ({ page }) => {
    for (const theme of ["dark", "light"]) {
      await draw(page, spec, 358, { theme });
      await page.locator("#c summary").click();
      const { violations } = await new AxeBuilder({ page }).include("main").analyze();
      expect(
        violations.map((v) => v.id),
        theme,
      ).toEqual([]);
    }
  });

  test("it is optional, absent for an empty chart, and the chart itself has no tab stop", async ({
    page,
  }) => {
    await draw(page, { ...specs.revenue, table: false }, 358);
    await expect(page.locator("#c details")).toHaveCount(0);
    await draw(
      page,
      { type: "bar", title: "Nothing", labels: [], series: [{ label: "S", values: [] }], table: true },
      358,
    );
    await expect(page.locator("#c details")).toHaveCount(0);
    await draw(page, spec, 358);
    const stops = await page
      .locator("#c")
      .evaluate((el) =>
        [...el.querySelectorAll("a[href],button,summary,[tabindex]")].map((e) => e.tagName.toLowerCase()),
      );
    expect(stops).toEqual(["summary", "div"]);
  });

  test("two series, a stacked chart and a line each list every number", async ({ page }) => {
    for (const spec of [dense.stacked, dense.line]) {
      await draw(page, { ...spec, table: true }, 358);
      const cells = await page.locator("#c tbody td").allTextContents();
      expect(cells.length).toBe(spec.labels.length * spec.series.length);
      expect(cells.map(Number)).toEqual(spec.labels.flatMap((_, i) => spec.series.map((s) => s.values[i])));
    }
  });
});

test.describe("colors", () => {
  const read = (page) =>
    page.evaluate(() => {
      const rgb = (css) =>
        css
          .match(/[\d.]+/g)
          .slice(0, 3)
          .map((v) => Number(v) / 255);
      const probe = (value) => {
        const el = document.createElement("div");
        el.style.color = value;
        document.body.append(el);
        const color = getComputedStyle(el).color;
        el.remove();
        return rgb(color);
      };
      const series = [1, 2, 3].map((n) => {
        const bar = document.querySelector(`#c rect[data-u-series="${n}"]`);
        return rgb(getComputedStyle(bar).fill);
      });
      const painted = [...document.querySelectorAll("#c svg *")].flatMap((el) => {
        const css = getComputedStyle(el);
        return [css.fill, css.stroke].filter((v) => v.startsWith("rgb")).map(rgb);
      });
      return {
        series,
        painted,
        status: Object.fromEntries(
          ["success", "warning", "danger", "info", "focus"].map((s) => [s, probe(`var(--u-color-${s})`)]),
        ),
        other: probe("var(--u-color-chart-other)"),
      };
    });

  for (const theme of ["dark", "light"])
    for (const contrast of ["", "more"])
      test(`the three series stay apart under simulated deficiencies and away from status (${theme}${contrast ? ", more contrast" : ""})`, async ({
        page,
      }) => {
        await openData(page, `<figure id="c" style="inline-size:358px;margin:0"></figure>`, {
          theme,
          contrast,
          scripts: ["strings.js", "charts.js"],
        });
        await page.evaluate((spec) => UniformCharts.draw(document.getElementById("c"), spec), specs.listings);
        const { series, status, other } = await read(page);
        for (let i = 0; i < series.length; i++) {
          for (let j = i + 1; j < series.length; j++)
            expect(cvdDistance(series[i], series[j]), `series ${i + 1} and ${j + 1}`).toBeGreaterThanOrEqual(
              system.dataviz.minDifference,
            );
          expect(cvdDistance(series[i], other)).toBeGreaterThanOrEqual(system.dataviz.minDifferenceWithOther);
          for (const name of ["success", "warning", "danger", "info"]) {
            expect(deltaE(series[i], status[name]), `series ${i + 1} vs ${name}`).toBeGreaterThanOrEqual(
              system.dataviz.minStatusDifference,
            );
            expect(
              cvdDistance(series[i], status[name]),
              `series ${i + 1} vs ${name} under simulation`,
            ).toBeGreaterThanOrEqual(system.dataviz.minStatusCvdDifference);
          }
        }
      });

  test("no mark, line or axis is painted in a status color", async ({ page }) => {
    for (const theme of ["dark", "light"]) {
      await openData(page, `<figure id="c" style="inline-size:358px;margin:0"></figure>`, {
        theme,
        scripts: ["strings.js", "charts.js"],
      });
      await page.evaluate(
        (all) =>
          all.forEach((spec, i) =>
            UniformCharts.draw(document.getElementById("c").appendChild(document.createElement("div")), spec),
          ),
        [specs.revenue, specs.listings, specs.visits, specs.views],
      );
      const { painted, status } = await read(page);
      expect(painted.length).toBeGreaterThan(10);
      for (const color of painted)
        for (const [name, value] of Object.entries(status))
          expect(
            color.map((c) => c.toFixed(3)),
            `${theme}: ${name}`,
          ).not.toEqual(value.map((c) => c.toFixed(3)));
    }
  });
});

test.describe("forced colors", () => {
  test("series are told apart without hue, and the legend names them", async ({ page }) => {
    await openData(
      page,
      `<figure id="c" style="inline-size:358px;margin:0"></figure><figure id="l" style="inline-size:358px;margin:0"></figure>`,
      {
        scripts: ["strings.js", "charts.js"],
      },
    );
    await page.evaluate(
      ([a, b]) => {
        UniformCharts.draw(document.getElementById("c"), a);
        UniformCharts.draw(document.getElementById("l"), b);
      },
      [specs.listings, specs.visits],
    );
    await page.emulateMedia({ forcedColors: "active" });
    test.skip(
      !(await page.evaluate(() => matchMedia("(forced-colors: active)").matches)),
      "no forced colors here",
    );
    const bars = await page.evaluate(() =>
      [1, 2, 3].map((n) => {
        const css = getComputedStyle(document.querySelector(`#c rect[data-u-series="${n}"]`));
        return `${css.fill}|${css.stroke}|${css.strokeWidth}`;
      }),
    );
    expect(new Set(bars).size).toBe(3);
    const lines = await page.evaluate(() =>
      [1, 2].map((n) => {
        const css = getComputedStyle(document.querySelector(`#l path[data-u-series="${n}"]`));
        return `${css.stroke}|${css.strokeDasharray}`;
      }),
    );
    expect(new Set(lines).size).toBe(2);
    const swatches = await page.evaluate(() =>
      [...document.querySelectorAll("#c .u-legend__swatch")].map((s) => getComputedStyle(s).backgroundColor),
    );
    expect(new Set(swatches).size).toBe(3);
    expect(await page.locator("#c .u-legend li").allInnerTexts()).toEqual(["Active", "Pending", "Closed"]);
    // The values are still written beside the marks.
    expect(await page.locator("#c text.u-bar-chart__value").count()).toBeGreaterThan(0);
  });
});

test("charts render as static markup without JavaScript, thinning included", async ({ browser }) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 390, height: 800 },
  });
  const page = await context.newPage();
  const { default: charts } = await import("../support/charts-render.mjs");
  await openData(page, `<figure id="c" style="inline-size:200px;margin:0">${charts(dense.bars)}</figure>`);
  const result = await shown(page);
  expect(result.bad).toEqual([]);
  expect(result.items.length).toBeGreaterThan(0);
  await context.close();
});

test.describe("null is unknown", () => {
  const months3 = ["Jan", "Feb", "Mar", "Apr"];
  const values = [40, null, 25, 60];
  const gaps = {
    bar: {
      type: "bar",
      table: true,
      title: "Visits",
      labels: months3,
      series: [{ label: "Visits", values }],
    },
    line: {
      type: "line",
      table: true,
      title: "Visits",
      labels: months3,
      series: [{ label: "Visits", values }],
    },
  };
  for (const [name, spec] of Object.entries(gaps))
    test(`${name}: no mark at the gap, a dash and Unknown in its place, and nothing overlaps`, async ({
      page,
    }) => {
      for (const width of [240, 480]) {
        await draw(page, spec, width);
        expect(await page.locator(name === "bar" ? "#c rect" : "#c circle").count()).toBe(3);
        const dash = page.locator('#c text[data-u-states="unknown"]');
        await expect(dash).toHaveCount(1);
        expect(await dash.evaluate((el) => getComputedStyle(el).display)).not.toBe("none");
        expect(await dash.textContent()).toContain("Unknown");
        expect(await dash.evaluate((el) => el.firstChild.textContent)).toBe("—");
        expect((await shown(page)).bad).toEqual([]);
      }
      expect(await page.locator("#c svg[role=img]").getAttribute("aria-label")).toContain(
        "Feb Visits Unknown",
      );
      await page.locator("#c summary").click();
      await expect(page.locator("#c tbody tr").nth(1).locator("td")).toHaveText("Unknown");
    });

  test("the line breaks at the gap", async ({ page }) => {
    await draw(page, gaps.line, 480);
    const d = await page.locator("#c path.u-sparkline__line").getAttribute("d");
    expect(d.match(/M/g)).toHaveLength(2);
    expect(d.match(/L/g)).toHaveLength(1);
  });
});
