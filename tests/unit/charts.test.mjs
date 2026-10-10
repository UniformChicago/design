import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { lintDesign } from "../../agent/lint.mjs";
import { pages, specs } from "../fixtures/charts-data.mjs";

const { layout, render } = globalThis.UniformCharts;
const catalog = JSON.parse(readFileSync(new URL("../../dist/catalog.json", import.meta.url), "utf8"));

// Flatten a layout into its nodes, and pick out the data marks.
const walk = (node, out = []) => {
  if (typeof node === "string") return out;
  out.push(node);
  node.slice(2).forEach((child) => walk(child, out));
  return out;
};
const all = (spec) => layout(spec).nodes.flatMap((node) => walk(node));
const marks = (spec) => all(spec).filter((node) => node[1] && "data-u-value" in node[1]);
const svg = (spec) => layout(spec).nodes[0];
const range = (spec) => svg(spec)[1]["data-u-range"].split(" ").map(Number);
const domain = (spec) => svg(spec)[1]["data-u-domain"].split(" ").map(Number);
const near = (a, b, tolerance = 0.011) => assert.ok(Math.abs(a - b) <= tolerance, `${a} is not ${b}`);

const bars = { type: "bar", labels: ["a", "b", "c"], series: [{ label: "S", values: [40, 75, 0] }] };

test("the renderer stays within its 2 KB gzip budget", () => {
  const bytes = gzipSync(readFileSync(new URL("../../interactions/charts.js", import.meta.url))).length;
  assert.ok(bytes <= 2048, `${bytes} gzip bytes`);
});

test("bars start at zero and are drawn in proportion to their values", () => {
  const [lo, hi] = domain(bars);
  const [top, bottom] = range(bars);
  assert.equal(lo, 0);
  assert.equal(hi, 75);
  const rects = marks(bars);
  for (const [, a] of rects) {
    near(+a.y + +a.height, bottom);
    near(+a.height, (a["data-u-value"] / hi) * (bottom - top));
  }
  assert.equal(rects[2][1].height, 0, "a zero value draws no height");
  // The chart never rescales: doubling every value doubles nothing but the domain.
  const doubled = { ...bars, series: [{ label: "S", values: [80, 150, 0] }] };
  assert.equal(domain(doubled)[1], 150);
  near(+marks(doubled)[1][1].height, +rects[1][1].height);
});

test("a bar chart of all zeros keeps a valid scale", () => {
  const zeros = { ...bars, series: [{ label: "S", values: [0, 0, 0] }] };
  assert.deepEqual(domain(zeros), [0, 1]);
  assert.deepEqual(
    marks(zeros).map((m) => +m[1].height),
    [0, 0, 0],
  );
});

test("stacked segments add up to the stack", () => {
  const spec = {
    type: "stacked",
    labels: ["Q1", "Q2"],
    series: [
      { label: "A", values: [10, 20] },
      { label: "B", values: [30, 5] },
    ],
  };
  const [top, bottom] = range(spec);
  const [, hi] = domain(spec);
  assert.equal(hi, 40, "the domain ends at the tallest stack");
  const [a1, a2, b1, b2] = marks(spec).map((m) => m[1]);
  const unit = (bottom - top) / hi;
  near(+a1.height, 10 * unit);
  near(+b1.height, 30 * unit);
  near(+a1.y, +b1.y + +b1.height, 0.02); // B sits directly on A
  near(+b1.y, top, 0.02); // the tallest stack reaches the top of the scale
  near(+a2.height + +b2.height, 25 * unit, 0.02);
  assert.ok(svg(spec)[1].class.includes("u-bar-chart--stacked"));
  assert.ok("data-u-stack" in svg(spec)[1]);
  // Only the total is written above a stack.
  const values = all(spec).filter((n) => n[1].class === "u-bar-chart__value");
  assert.deepEqual(
    values.map((n) => n[2]),
    ["40", "25"],
  );
});

test("negative bars, non-finite values and ragged series are rejected, never drawn", () => {
  const bad =
    (type, values, labels = ["a", "b"]) =>
    () =>
      layout({ type, labels, series: [{ label: "S", values }] });
  assert.throws(bad("bar", [1, -1]), RangeError);
  assert.throws(bad("stacked", [1, -1]), RangeError);
  assert.throws(bad("bar", [1, NaN]), RangeError);
  assert.throws(bad("line", [1, Infinity]), RangeError);
  assert.throws(bad("bar", [1]), RangeError);
});

test("a line chart keeps zero in view, including below it", () => {
  const spec = { type: "line", labels: ["a", "b", "c"], series: [{ label: "S", values: [-20, 10, 30] }] };
  const [lo, hi] = domain(spec);
  assert.deepEqual([lo, hi], [-20, 30]);
  const [top, bottom] = range(spec);
  const unit = (bottom - top) / (hi - lo);
  for (const [, a] of marks(spec)) near(+a.cy, bottom - (a["data-u-value"] - lo) * unit);
  const positive = { type: "line", labels: ["a", "b"], series: [{ label: "S", values: [100, 120] }] };
  assert.equal(domain(positive)[0], 0, "a line chart does not start its scale at the first value");
});

test("a sparkline labels its first, last, lowest and highest points", () => {
  const spec = specs.views;
  const labeled = all(spec).filter((n) => n[1].class === "u-sparkline__value");
  const text = labeled.map((n) => n[2]).join("|");
  assert.match(text, /Low 10/); // week 1 is also the lowest
  assert.match(text, /High 52/); // week 11 is also the highest
  const points = marks(spec);
  assert.equal(points.length, 2, "first/last coincide with min/max here");
  const middle = {
    type: "line",
    spark: true,
    labels: ["a", "b", "c", "d"],
    series: [{ label: "S", values: [20, 5, 50, 30] }],
  };
  const texts = all(middle)
    .filter((n) => n[1].class === "u-sparkline__value")
    .map((n) => n[2]);
  assert.deepEqual(texts.sort(), ["20", "30", "High 50", "Low 5"].sort());
  assert.equal(marks(middle).length, 4);
});

test("no decorative gradients, no style attributes, only geometry and kit attributes", () => {
  for (const spec of Object.values(specs)) {
    const html = render(spec);
    assert.doesNotMatch(html, /gradient|<defs|\sstyle=|fill-opacity|stroke-opacity/);
    for (const node of all(spec))
      for (const key of Object.keys(node[1]))
        assert.match(
          key,
          /^(?:data-u-[a-z]+|class|role|aria-label|viewBox|x|y|x1|x2|y1|y2|cx|cy|r|d|width|height)$/,
        );
  }
});

test("every mark carries its value and a label, and the text alternative states the data", () => {
  for (const spec of Object.values(specs)) {
    const label = svg(spec)[1]["aria-label"];
    assert.equal(svg(spec)[1].role, "img");
    assert.ok(label.startsWith(spec.title));
    for (const [, a] of marks(spec)) {
      assert.ok(Number.isFinite(Number(a["data-u-value"])));
      assert.ok(a["data-u-label"].length > 0);
    }
    spec.series.forEach((s) =>
      s.values.forEach((v, i) =>
        assert.ok(
          label.includes(`${s.label} ${v}`) ||
            label.includes(`${s.label} ${new Intl.NumberFormat("en").format(v)}`),
          `${s.label} ${spec.labels[i]}`,
        ),
      ),
    );
  }
});

test("values use Intl.NumberFormat with the requested locale and options", () => {
  const spec = { type: "bar", labels: ["a"], series: [{ label: "S", values: [1234.5] }], locale: "de" };
  assert.match(svg(spec)[1]["aria-label"], /1\.234,5/);
  const money = { ...spec, locale: "en", format: { style: "currency", currency: "USD" } };
  assert.match(svg(money)[1]["aria-label"], /\$1,234\.50/);
  assert.equal(marks(money)[0][1]["data-u-value"], 1234.5, "the raw value is kept for the geometry check");
});

test("strings come from an overridable catalog", () => {
  const spec = {
    type: "line",
    spark: true,
    labels: ["a", "b", "c"],
    series: [{ label: "S", values: [3, 1, 2] }],
    strings: { high: "Max", low: "Min" },
  };
  const text = all(spec)
    .filter((n) => n[1].class === "u-sparkline__value")
    .map((n) => n[2]);
  assert.ok(text.some((t) => t.startsWith("Max")) && text.some((t) => t.startsWith("Min")));
  const empty = layout({ type: "bar", strings: { none: "Keine Daten", title: "Diagramm" } });
  assert.match(
    svg({ type: "bar", strings: { none: "Keine Daten", title: "Diagramm" } })[1]["aria-label"],
    /^Diagramm: Keine Daten$/,
  );
  assert.ok(empty.nodes.length === 1);
});

test("empty data renders an empty state, not a broken chart", () => {
  for (const spec of [
    { type: "bar" },
    { type: "line", spark: true, labels: [], series: [] },
    { type: "stacked", labels: ["a"], series: [] },
  ]) {
    const html = render(spec);
    assert.match(html, /No data/);
    assert.doesNotMatch(html, /NaN|Infinity|undefined/);
    assert.equal(marks(spec).length, 0);
  }
});

test("text is escaped", () => {
  const html = render({
    type: "bar",
    title: 'A "quoted" <b>',
    labels: ["<i>&"],
    series: [{ label: "S", values: [1] }],
  });
  assert.doesNotMatch(html, /<b>|<i>/);
  assert.match(html, /&#60;i&#62;&#38;/);
});

test("a legend names every series when there is more than one", () => {
  const html = render(specs.listings);
  for (const name of ["Active", "Pending", "Closed"])
    assert.match(html, new RegExp(`data-u-series="\\d"></span>${name}</li>`));
  assert.doesNotMatch(render(specs.revenue), /u-legend/);
});

test("the honesty lint accepts correct marks and catches a mismatched bar or point", () => {
  for (const spec of Object.values(specs))
    assert.deepEqual(lintDesign(render(spec), catalog), [], spec.title);
  const html = render(specs.revenue);
  // June is 50: draw it at 55 percent of the plot, the defect this rule exists for.
  const june = html.match(/<rect[^>]*data-u-value="50"[^>]*>/)[0];
  const height = +/height="([\d.]+)"/.exec(june)[1];
  const forged = june.replace(/height="[\d.]+"/, `height="${(height * 1.1).toFixed(2)}"`);
  const findings = lintDesign(html.replace(june, forged), catalog).filter((f) => f.rule === "chart-honesty");
  assert.ok(findings.length >= 1);
  assert.match(findings[0].message, /Revenue: Jun: bar is drawn/);
  // Within half a unit is accepted; beyond it is not.
  const within = june.replace(/height="[\d.]+"/, `height="${(height + 0.4).toFixed(2)}"`);
  assert.deepEqual(lintDesign(html.replace(june, within), catalog), []);
  const beyond = june.replace(/height="[\d.]+"/, `height="${(height + 0.6).toFixed(2)}"`);
  assert.equal(
    lintDesign(html.replace(june, beyond), catalog).filter((f) => f.rule === "chart-honesty").length,
    1,
  );
  // A point drawn away from its value.
  const spark = render(specs.views);
  const point = spark.match(/<circle[^>]*data-u-value="52"[^>]*>/)[0];
  const moved = point.replace(/cy="([\d.]+)"/, (_, y) => `cy="${+y + 3}"`);
  assert.equal(
    lintDesign(spark.replace(point, moved), catalog).filter((f) => f.rule === "chart-honesty").length,
    1,
  );
});

test("the honesty lint requires a declared scale and a zero baseline for bars", () => {
  const html = render(specs.revenue);
  const unscaled = html.replace(/ data-u-domain="[^"]*"/, "");
  assert.ok(lintDesign(unscaled, catalog).some((f) => f.rule === "chart-scale"));
  const shifted = html.replace(/data-u-domain="0 /, 'data-u-domain="10 ');
  assert.ok(
    lintDesign(shifted, catalog).some((f) => f.rule === "chart-honesty" && /start at zero/.test(f.message)),
  );
  // Unrelated markup is untouched.
  assert.deepEqual(
    lintDesign('<svg viewBox="0 0 10 10"><rect width="4" height="4"></rect></svg>', catalog),
    [],
  );
});

test("plot areas never use status colors, and series colors come from tokens", () => {
  for (const file of ["bar-chart.css", "sparkline.css", "legend.css"]) {
    const css = readFileSync(new URL(`../../components/src/${file}`, import.meta.url), "utf8");
    assert.doesNotMatch(css, /--u-(?:ok|warn|error|danger|success)\b/, file);
    assert.doesNotMatch(css, /#[\da-f]{3,8}\b|rgba?\(/i, `${file} hard-codes a color`);
  }
});

test("the examples are the renderer's output for the placeholder data and pass the lint", () => {
  const squash = (text) => text.replace(/\s+/g, "");
  for (const [path, expected] of Object.entries(pages())) {
    const actual = readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");
    assert.equal(
      squash(actual),
      squash(expected),
      `${path} is stale: run node tests/fixtures/charts-data.mjs --write`,
    );
    const findings = lintDesign(actual, { ...catalog, classes: [...catalog.classes, "s-chart-stack"] });
    assert.deepEqual(findings, [], path);
    assert.doesNotMatch(actual, /gradient|\sstyle=|↑/);
  }
});
