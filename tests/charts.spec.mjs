import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { SITE } from "./support/browser.mjs";
import { specs } from "./fixtures/charts-data.mjs";

const LIVE = "/tests/fixtures/charts-live.html";
const IDS = { revenue: "bar", listings: "stacked", visits: "line", views: "spark" };

// Draws every placeholder chart into the fixture page (strict CSP, no inline styles).
async function drawAll(page, theme = "dark") {
  await page.addInitScript(() => {
    window.__csp = [];
    document.addEventListener("securitypolicyviolation", (e) =>
      window.__csp.push(`${e.violatedDirective} ${e.blockedURI}`),
    );
  });
  await page.goto(LIVE);
  await page.evaluate(
    ([specs, ids, theme]) => {
      document.documentElement.dataset.uTheme = theme;
      for (const [name, id] of Object.entries(ids))
        UniformCharts.draw(document.getElementById(id), specs[name]);
    },
    [specs, IDS, theme],
  );
}

// Screen-space geometry from the fill box and the rendered transform, so it reads the same in every engine
// (some include stroke width in getBoundingClientRect, some do not).
const barScale = (page, selector) =>
  page.$$eval(`${selector} rect[data-u-value]`, (rects) =>
    rects.map((r) => {
      const box = r.getBBox();
      const m = r.getScreenCTM();
      return {
        value: Number(r.dataset.uValue),
        label: r.dataset.uLabel,
        height: box.height * m.d,
        bottom: (box.y + box.height) * m.d + m.f,
      };
    }),
  );

// The drawn height of each bar against its value must be one constant scale (zero baseline, honest axis).
function expectProportional(bars) {
  const first = bars.find((b) => b.value > 0);
  const unit = first.height / first.value;
  for (const b of bars)
    expect(Math.abs(b.height - b.value * unit), `${b.label} drawn to scale`).toBeLessThan(0.6);
}

test.describe("drawn from data in the browser", () => {
  test("bars are drawn to their values and the chart works under a strict CSP", async ({ page }) => {
    await drawAll(page);
    const bars = await barScale(page, "#bar");
    expect(bars.map((b) => b.value)).toEqual(specs.revenue.series[0].values);
    expectProportional(bars);
    // Every bar stands on the same baseline: bars start at zero.
    for (const b of bars) expect(Math.abs(b.bottom - bars[0].bottom)).toBeLessThan(0.6);
    expect(await page.evaluate(() => window.__csp)).toEqual([]);
    expect(await page.locator("[style]").count()).toBe(0);
    // Created through the SVG namespace, not parsed from a string.
    expect(await page.evaluate(() => document.querySelector("#bar rect").namespaceURI)).toBe(
      "http://www.w3.org/2000/svg",
    );
  });

  test("stacked segments add up and each series is named in a legend", async ({ page }) => {
    await drawAll(page);
    expectProportional(await barScale(page, "#stacked"));
    expect(await page.locator("#stacked .u-legend li").allInnerTexts()).toEqual([
      "Active",
      "Pending",
      "Closed",
    ]);
    expect(await page.locator("#stacked .u-legend__swatch").count()).toBe(3);
  });

  test("line points sit on one linear scale", async ({ page }) => {
    await drawAll(page);
    const points = await page.$$eval("#line circle[data-u-series='1']", (nodes) =>
      nodes.map((n) => {
        const box = n.getBBox();
        const m = n.getScreenCTM();
        return { value: Number(n.dataset.uValue), y: (box.y + box.height / 2) * m.d + m.f };
      }),
    );
    expect(points.length).toBe(6);
    const [a, b] = [points[0], points[points.length - 1]];
    const slope = (b.y - a.y) / (b.value - a.value);
    expect(slope).toBeLessThan(0);
    for (const p of points) expect(Math.abs(a.y + (p.value - a.value) * slope - p.y)).toBeLessThan(0.6);
  });

  test("the sparkline labels first, last, lowest and highest and has no gradient", async ({ page }) => {
    await drawAll(page);
    const labels = (await page.locator("#spark .u-sparkline__value").allTextContents()).join("|");
    expect(labels).toMatch(/Low 10/);
    expect(labels).toMatch(/High 52/);
    expect(await page.locator("#spark linearGradient, #spark defs").count()).toBe(0);
    expect(
      await page.locator("#spark path.u-sparkline__line").evaluate((n) => getComputedStyle(n).fill),
    ).toBe("none");
  });

  test("every chart states its data in a text alternative", async ({ page }) => {
    await drawAll(page);
    for (const [name, id] of Object.entries(IDS)) {
      const svg = page.locator(`#${id} svg[role="img"]`);
      await expect(svg).toHaveAttribute("role", "img");
      const label = await svg.getAttribute("aria-label");
      expect(label.startsWith(specs[name].title)).toBe(true);
      for (const s of specs[name].series)
        for (const v of s.values) expect(label).toContain(`${s.label} ${v}`);
    }
  });

  test("numbers follow the nearest lang, and drawing again replaces the chart", async ({ page }) => {
    await drawAll(page);
    await page.evaluate(() =>
      UniformCharts.draw(document.getElementById("german"), {
        type: "bar",
        title: "Umsatz",
        labels: ["Jan", "Feb"],
        series: [{ label: "Umsatz", values: [1234.5, 2000] }],
      }),
    );
    expect(await page.locator("#german .u-bar-chart__value").allTextContents()).toEqual(["1.234,5", "2.000"]);
    await page.evaluate(() =>
      UniformCharts.draw(document.getElementById("german"), {
        type: "bar",
        labels: ["a"],
        series: [{ label: "S", values: [3] }],
      }),
    );
    expect(await page.locator("#german svg[role=img]").count()).toBe(1);
    expect(await page.locator("#german rect").count()).toBe(1);
    // Live data that cannot be drawn honestly throws instead of drawing.
    expect(
      await page.evaluate(() => {
        try {
          UniformCharts.draw(document.getElementById("german"), {
            type: "bar",
            labels: ["a"],
            series: [{ label: "S", values: [-1] }],
          });
          return "drew";
        } catch (error) {
          return error.name;
        }
      }),
    ).toBe("RangeError");
  });

  test("an empty data set shows an empty state", async ({ page }) => {
    await drawAll(page);
    await page.evaluate(() =>
      UniformCharts.draw(document.getElementById("bar"), { type: "bar", labels: [], series: [] }),
    );
    await expect(page.locator("#bar svg[role=img]")).toContainText("No data");
    expect(await page.locator("#bar rect").count()).toBe(0);
  });

  for (const theme of ["dark", "light"])
    test(`axe finds no violations in the ${theme} theme`, async ({ page }) => {
      await drawAll(page, theme);
      const result = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"])
        .analyze();
      expect(result.violations.map((v) => `${v.id}: ${v.nodes.length} node(s)`)).toEqual([]);
    });

  test("charts fit a 320 px wide screen", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await drawAll(page);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth),
    ).toBe(true);
  });

  // Text is drawn outside the scaled plot: a label is the type token's size on a phone and on a desktop, not
  // the size of the viewBox unit it was placed in.
  for (const width of [320, 375, 768, 1280])
    test(`chart text renders at the label type size at ${width}px wide`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await drawAll(page);
      const token = await page.evaluate(() => {
        const probe = document.createElement("div");
        probe.style.fontSize = "var(--u-font-size-label)";
        document.body.append(probe);
        const size = parseFloat(getComputedStyle(probe).fontSize);
        probe.remove();
        return size;
      });
      expect(token).toBeGreaterThanOrEqual(12);
      const sizes = await page.$$eval("svg[role=img] text", (nodes) =>
        nodes.map((node) => {
          const matrix = node.getScreenCTM();
          return {
            text: node.textContent,
            cls: node.getAttribute("class"),
            size: parseFloat(getComputedStyle(node).fontSize) * Math.hypot(matrix.a, matrix.b),
          };
        }),
      );
      expect(sizes.length).toBeGreaterThan(20);
      for (const { text, cls, size } of sizes) {
        expect(size, `${cls} "${text}"`).toBeGreaterThanOrEqual(12 - 0.01);
        expect(size, `${cls} "${text}"`).toBeCloseTo(token, 1);
      }
    });

  test("value text stays over its mark as the chart is resized", async ({ page }) => {
    await drawAll(page);
    const offsets = async () =>
      page.$$eval("#bar text.u-bar-chart__value", (texts) =>
        texts.map((text, i) => {
          const bar = document.querySelectorAll("#bar rect")[i].getBoundingClientRect();
          const box = text.getBoundingClientRect();
          return {
            centre: Math.abs(box.left + box.width / 2 - (bar.left + bar.width / 2)),
            gap: bar.top - box.bottom,
          };
        }),
      );
    for (const width of [375, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      for (const { centre, gap } of await offsets()) {
        expect(centre).toBeLessThan(1.5);
        expect(gap, "the value sits just above its bar, never inside it").toBeGreaterThanOrEqual(-2);
        expect(gap).toBeLessThan(16);
      }
    }
  });

  test("forced colors keep the series distinguishable", async ({ page }) => {
    await page.emulateMedia({ forcedColors: "active" });
    await drawAll(page);
    test.skip(
      !(await page.evaluate(() => matchMedia("(forced-colors: active)").matches)),
      "this engine cannot emulate forced colors",
    );
    const style = (selector, props) =>
      page.$$eval(
        selector,
        (nodes, props) => nodes.map((n) => props.map((p) => getComputedStyle(n)[p]).join(" ")),
        props,
      );
    const fills = [];
    for (const n of [1, 2, 3])
      fills.push((await style(`#stacked rect[data-u-series="${n}"]`, ["fill", "stroke"]))[0]);
    expect(new Set(fills).size).toBe(3);
    const swatches = await style("#stacked .u-legend__swatch", ["backgroundColor", "borderTopColor"]);
    expect(new Set(swatches).size).toBe(3);
    const lines = await style("#line path.u-sparkline__line", ["stroke", "strokeDasharray"]);
    expect(new Set(lines).size).toBe(2);
    // Marks stay visible: every bar has an outline even where fills collapse to the page color.
    for (const width of await style("#stacked rect", ["strokeWidth"]))
      expect(parseFloat(width)).toBeGreaterThan(0);
    await expect(page.locator("#bar svg[role=img]")).toHaveAttribute("role", "img");
  });
});

test.describe("static output without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("the documented charts are drawn, to scale, and state their data", async ({ page }) => {
    await page.goto(SITE + "/components/");
    const charts = page.locator("#charts .s-preview svg[role='img']");
    expect(await charts.count()).toBe(4);
    for (const name of Object.keys(IDS)) {
      const svg = page.locator(`#charts .s-preview svg[aria-label^="${specs[name].title}:"]`);
      await expect(svg).toHaveCount(1);
      const label = await svg.getAttribute("aria-label");
      for (const s of specs[name].series)
        for (const v of s.values) expect(label).toContain(`${s.label} ${v}`);
      expect(await svg.locator("[data-u-value]").count()).toBeGreaterThan(0);
    }
    // Plain bounding boxes: the revenue bars carry no stroke, and scripts are off here.
    const rects = page.locator(
      `#charts .s-preview svg[aria-label^="${specs.revenue.title}:"] rect[data-u-value]`,
    );
    const bars = [];
    for (let i = 0; i < (await rects.count()); i++)
      bars.push({
        value: Number(await rects.nth(i).getAttribute("data-u-value")),
        label: await rects.nth(i).getAttribute("data-u-label"),
        height: (await rects.nth(i).boundingBox()).height,
      });
    expect(bars.map((b) => b.value)).toEqual(specs.revenue.series[0].values);
    expectProportional(bars);
    // June is 50 of 90, not 55 percent of the plot: the old example's defect.
    expect(Math.abs(bars[5].height / bars[3].height - 50 / 90)).toBeLessThan(0.01);
    expect(await page.locator("#charts svg linearGradient").count()).toBe(0);
  });

  test("the legend names every series", async ({ page }) => {
    await page.goto(SITE + "/components/");
    const items = (await page.locator("#charts .s-preview .u-legend li").allInnerTexts()).join("|");
    for (const name of ["Active", "Pending", "Closed", "Visits", "Inquiries"]) expect(items).toContain(name);
  });
});
