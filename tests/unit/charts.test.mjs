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

test("the renderer stays within its gzip budget", () => {
  const bytes = gzipSync(readFileSync(new URL("../../interactions/charts.js", import.meta.url))).length;
  assert.ok(bytes <= 4500, `${bytes} gzip bytes`);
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
          /^(?:data-u-[a-z]+|class|role|aria-label|viewBox|x|y|x1|x2|y1|y2|cx|cy|r|d|width|height|tabindex|scope|preserveAspectRatio|aria-hidden)$/,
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

// Honesty lint: every part of a chart that states or shows a value is checked.
const honesty = (html) => lintDesign(html, catalog).filter((f) => f.rule === "chart-honesty");
const swap = (html, from, to) => {
  assert.ok(html.includes(from), `fixture lost ${from}`);
  return html.replace(from, to);
};

test("every rect and circle in a chart must carry its value", () => {
  const missing = (html) =>
    honesty(html).filter((f) => /every rect and circle in a chart carries data-u-value/.test(f.message));
  const html = render(specs.revenue);
  assert.equal(missing(html).length, 0);
  const june = html.match(/<rect[^>]*data-u-value="50"[^>]*>/)[0];
  assert.equal(missing(swap(html, june, june.replace(' data-u-value="50"', ""))).length, 1);
  const spark = render(specs.views);
  const point = spark.match(/<circle[^>]*data-u-value="52"[^>]*>/)[0];
  assert.equal(missing(swap(spark, point, point.replace(/ data-u-value="52"/, ""))).length, 1);
  // A decoration with no value is a rect nobody can check: refused inside a chart, fine outside one.
  assert.equal(
    missing(swap(html, "</svg><text", '<rect x="0" y="0" width="5" height="5"></rect></svg><text')).length,
    1,
  );
  assert.deepEqual(
    lintDesign('<svg viewBox="0 0 9 9"><rect width="4" height="4"></rect></svg>', catalog),
    [],
  );
});

test("stacked segments are checked against the running sum of the segments below them", () => {
  const html = render(specs.listings);
  assert.deepEqual(honesty(html), []);
  // Pending Q1 is 5 on top of Active Q1 (12): its top must be at the 17 mark.
  const pending = html.match(/<rect[^>]*data-u-series="2"[^>]*data-u-value="5"[^>]*>/)[0];
  const y = +/ y="([\d.]+)"/.exec(pending)[1];
  const lifted = honesty(swap(html, pending, pending.replace(/ y="[\d.]+"/, ` y="${y - 4}"`)));
  assert.equal(lifted.length, 1);
  assert.match(lifted[0].message, /Pending: Q1.*sum of the segments below/);
  // Standing on the wrong base (as if drawn from zero) is caught too.
  const grounded = pending.replace(/ y="[\d.]+"/, ` y="${156 - +/height="([\d.]+)"/.exec(pending)[1]}"`);
  assert.equal(honesty(swap(html, pending, grounded)).length, 1);
});

test("each value text is checked against its mark, its stack and the digits it shows", () => {
  const html = render(specs.revenue);
  // The label says 55, the bar is 50 and the text still states 50.
  const forged = swap(html, ">50</text>", ">55</text>");
  const readings = honesty(forged);
  assert.equal(readings.length, 1);
  assert.match(readings[0].message, /"55" does not read as 50/);
  // The text states a number the mark under it does not have.
  const wrongState = swap(html, 'data-u-states="50"', 'data-u-states="51"');
  assert.match(honesty(wrongState)[0].message, /states 51 but the mark under it is 50/);
  // A value text with no stated number cannot be checked.
  assert.match(honesty(swap(html, ' data-u-states="50"', ""))[0].message, /carries data-u-states/);
  // A text with no mark under it.
  const first = /class="u-bar-chart__value" x="[\d.]+%/.exec(html)[0];
  assert.match(
    honesty(swap(html, first, 'class="u-bar-chart__value" x="2%'))[0].message,
    /no mark sits under/,
  );
  // A stack's total is what the text above it states.
  const stacks = render(specs.listings);
  assert.deepEqual(honesty(stacks), []);
  assert.match(honesty(swap(stacks, ">25</text>", ">23</text>"))[0].message, /"23" does not read as 25/);
  assert.match(
    honesty(swap(stacks, 'data-u-states="25"', 'data-u-states="12"'))[0].message,
    /states 12 but the mark/,
  );
  // High and Low words around the number are fine, and a sparkline's labels are checked like any other.
  const spark = render(specs.views);
  assert.deepEqual(honesty(spark), []);
  assert.match(honesty(swap(spark, ">High 52<", ">High 59<"))[0].message, /does not read as 52/);
  // Several formats, all read back: grouping, decimals, other locales, currency and compact suffixes.
  const read = (values, format, locale = "en") => {
    const spec = {
      type: "bar",
      labels: values.map((_, i) => `L${i}`),
      series: [{ label: "S", values }],
      format,
      locale,
    };
    assert.deepEqual(honesty(render(spec)), [], `${locale} ${JSON.stringify(format)}`);
    return render(spec);
  };
  read([1234.5, 2000], undefined, "de");
  read([1234.5, 2000], { style: "currency", currency: "USD" });
  read([1234.5, 2000], { style: "currency", currency: "EUR" }, "fr");
  read([1999, 25000, 1500000], { notation: "compact" });
  read([1999, 25000, 1500000], { notation: "compact" }, "ja");
  read([1999, 25000, 1500000], { notation: "compact" }, "de");
  read([1234.5, 2000], undefined, "ar-EG");
  read([0.5, 0.25], { style: "percent" });
  const compact = read([1999, 25000], { notation: "compact" });
  assert.match(honesty(swap(compact, ">1.9K<", ">2.9K<"))[0].message, /does not read as 1999/);
  // A label that moves the decimal point is not a compact label.
  assert.match(honesty(swap(compact, ">25K<", ">25<"))[0].message, /does not read as 25000/);
});

test("line paths are checked vertex by vertex, and values outside the domain are flagged", () => {
  const html = render(specs.visits);
  assert.deepEqual(honesty(html), []);
  const path = html.match(/<path class="u-sparkline__line" data-u-series="1" d="([^"]*)"/);
  // Move one vertex of the line away from its point.
  const moved = path[1].replace(/L(\S+) (\S+)/, (_, x, y) => `L${x} ${+y + 6}`);
  const off = honesty(swap(html, path[1], moved));
  assert.ok(
    off.some((f) => /not on a vertex of its line/.test(f.message)),
    "the point lost its vertex",
  );
  // A vertex that leaves the plot would be a value beyond the scale.
  const out = honesty(swap(html, path[1], path[1].replace(/ [\d.]+$/, " 400")));
  assert.ok(out.some((f) => /outside the plot/.test(f.message)));
  // A sparkline's intermediate vertices have no point, but they are still held inside the plot.
  const spark = render(specs.views);
  const line = spark.match(/class="u-sparkline__line" data-u-series="1" d="([^"]*)"/)[1];
  assert.ok(
    honesty(swap(spark, line, line.replace(/L100 [\d.]+/, "L100 90"))).some((f) =>
      /outside the plot/.test(f.message),
    ),
  );
  // A value outside the declared domain, even with geometry that agrees with it.
  const narrow = swap(html, /data-u-domain="0 210"/.exec(html)[0], 'data-u-domain="0 150"');
  const beyond = honesty(narrow).filter((f) => /outside the declared domain/.test(f.message));
  assert.ok(beyond.length >= 1);
  const bars = render(specs.revenue);
  assert.ok(
    honesty(swap(bars, 'data-u-domain="0 90"', 'data-u-domain="0 80"')).some((f) =>
      /outside the declared domain/.test(f.message),
    ),
  );
  assert.ok(honesty(swap(bars, 'data-u-domain="0 90"', 'data-u-domain="0 90"')).length === 0);
});

test("the catalog states exactly what the lint checks", () => {
  const sentence = JSON.parse(
    readFileSync(new URL("../../catalog/components/charts.json", import.meta.url), "utf8"),
  ).requirements.find((item) => /lint/.test(item));
  for (const claim of [
    /data-u-value/,
    /domain/,
    /stack/i,
    /vertex|vertices/,
    /value text|data-u-states/,
    /not check|does not/,
  ])
    assert.match(sentence, claim);
});

// Sparklines and lines with no points, and with more than one series.
test("a series with no points is an empty state, never NaN", () => {
  for (const spec of [
    { type: "line", spark: true, labels: [], series: [{ label: "S", values: [] }] },
    {
      type: "line",
      spark: true,
      labels: [],
      series: [
        { label: "S", values: [] },
        { label: "T", values: [] },
      ],
    },
    { type: "line", labels: [], series: [{ label: "S", values: [] }] },
    { type: "bar", labels: [], series: [{ label: "S", values: [] }] },
    { type: "stacked", labels: [], series: [{ label: "S", values: [] }] },
  ]) {
    const html = render(spec);
    assert.match(html, /No data/);
    assert.doesNotMatch(html, /NaN|Infinity|undefined/);
    assert.equal(marks(spec).length, 0);
    assert.deepEqual(domain(spec), [0, 1]);
    assert.deepEqual(honesty(html), []);
  }
});

test("a sparkline of several series labels each series by its own extremes, with no NaN", () => {
  const spec = {
    type: "line",
    spark: true,
    labels: ["a", "b", "c", "d"],
    series: [
      { label: "A", values: [20, 5, 50, 30] },
      { label: "B", values: [100, 90, 95, 80] },
    ],
  };
  const html = render(spec);
  assert.doesNotMatch(html, /NaN|Infinity|undefined/);
  const texts = all(spec).filter((n) => n[1].class === "u-sparkline__value");
  const labels = texts.map((n) => n[2]);
  for (const expected of ["20", "30", "High 50", "Low 5", "High 100", "Low 80"])
    assert.ok(labels.includes(expected), `${expected} in ${labels}`);
  // One shared scale across the series, so they stay comparable.
  assert.deepEqual(domain(spec), [5, 100]);
  assert.deepEqual(honesty(html), []);
  // Series B's first point is its highest and its last its lowest: two points, both labeled.
  assert.equal(marks(spec).filter((m) => m[1]["data-u-series"] == 2).length, 2);
  assert.equal(marks(spec).filter((m) => m[1]["data-u-series"] == 1).length, 4);
  for (const n of all(spec))
    for (const value of Object.values(n[1])) assert.ok(!/NaN|undefined/.test(String(value)), String(value));
  // A plain line with several series has no NaN either.
  assert.doesNotMatch(render(specs.visits), /NaN|Infinity|undefined/);
});

test("eight named series have dedicated colors and extra series aggregate as Other", () => {
  const many = (count, type) => ({
    type,
    labels: ["a", "b"],
    table: true,
    series: Array.from({ length: count }, (_, i) => ({ label: `S${i}`, values: [i + 1, i + 2] })),
  });
  for (const type of ["bar", "stacked", "line"]) {
    const eight = many(8, type);
    assert.doesNotThrow(() => layout(eight));
    const legend = all(eight).find((node) => node[0] === "ul" && node[1].class === "u-legend");
    assert.deepEqual(
      legend.slice(2).map((li) => li.at(-1)),
      eight.series.map((r) => r.label),
    );
    for (let n = 1; n <= 8; n++) assert.match(render(eight), new RegExp(`data-u-series="${n}"`));
    const ten = many(10, type);
    const extras = marks(ten).filter((node) => node[1]["data-u-series"] === 9);
    assert.deepEqual(
      extras.map((node) => node[1]["data-u-value"]),
      [19, 21],
    );
    assert.match(render(ten), /Other/);
    assert.doesNotMatch(render(ten), /data-u-series="10"/);
    assert.deepEqual(lintDesign(render(ten), catalog), []);
  }
  const missing = many(10, "line");
  missing.series[9].values[0] = null;
  assert.match(render(missing), /Unknown/);
  assert.deepEqual(
    marks(missing)
      .filter((n) => n[1]["data-u-series"] === 9)
      .map((n) => n[1]["data-u-value"]),
    [21],
  );
  const localized = { ...many(10, "bar"), strings: { other: "Remaining" } };
  assert.match(render(localized), /Remaining/);
  const invalid = many(10, "bar");
  invalid.series[9].values[0] = Infinity;
  assert.throws(() => layout(invalid), RangeError);
});

// Compact labels never read higher than the value.
test("compact chart labels truncate and never round up, in every locale", () => {
  const spec = (values, locale = "en") => ({
    type: "bar",
    labels: values.map((_, i) => `L${i}`),
    series: [{ label: "S", values }],
    format: { notation: "compact" },
    locale,
  });
  const texts = (s) =>
    all(s)
      .filter((n) => n[1].class === "u-bar-chart__value")
      .map((n) => n[2]);
  assert.deepEqual(texts(spec([1999, 999999, 1950, 19999])), ["1.9K", "999K", "1.9K", "19K"]);
  assert.match(svg(spec([1999, 999999]))[1]["aria-label"], /1\.9K.*999K/);
  assert.doesNotMatch(svg(spec([1999, 999999]))[1]["aria-label"], /\b2K|1M/);
  const scales = (locale) => {
    const out = new Map();
    for (let e = 3; e <= 12; e++) {
      const parts = new Intl.NumberFormat(locale, { notation: "compact" }).formatToParts(10 ** e);
      const word = parts.find((p) => p.type === "compact")?.value;
      if (word) out.set(word, 10 ** e / Number(parts.find((p) => p.type === "integer").value));
    }
    return out;
  };
  const values = [999, 1999, 9999, 19999, 99999, 999999, 1999999, 12345678, 999999999];
  for (const locale of ["en", "de", "fr", "ja", "es", "ko"]) {
    const map = scales(locale);
    const symbols = new Intl.NumberFormat(locale).formatToParts(12345.6);
    const decimal = symbols.find((p) => p.type === "decimal").value;
    const group = symbols.find((p) => p.type === "group").value;
    texts(spec(values, locale)).forEach((text, i) => {
      const number = new RegExp(
        `\\d+(?:${group.replace(".", "\\.")}\\d{3})*(?:${decimal.replace(".", "\\.")}\\d+)?`,
      ).exec(text)[0];
      const word = text.replace(number, "").replace(/[\s  ]/g, "");
      assert.ok(word === "" || map.has(word), `${locale}: ${text}`);
      const read = Number(number.split(group).join("").replace(decimal, ".")) * (map.get(word) ?? 1);
      assert.ok(read <= values[i], `${locale}: ${text} overstates ${values[i]}`);
    });
  }
});

test("null is unknown: a bar is not drawn, a dash and the word Unknown stand in, and only null may be missing", () => {
  const bar = {
    type: "bar",
    table: true,
    labels: ["a", "b", "c"],
    series: [{ label: "S", values: [40, null, 10] }],
  };
  assert.equal(marks(bar).length, 2);
  const html = render(bar);
  assert.match(html, /aria-label="[^"]*b S Unknown/);
  assert.match(html, /data-u-states="unknown"[^>]*>\u2014<title>Unknown<\/title><\/text>/);
  assert.match(html, /<td class="u-table__num">Unknown<\/td>/);
  assert.doesNotMatch(html, /NaN|undefined/);
  assert.deepEqual(lintDesign(html, catalog), []);
  // The scale comes from the known values only.
  assert.deepEqual(domain(bar), [0, 40]);
  // A mark removed without an unknown text standing for it is a finding; so is a mark under an unknown text.
  const drawn = html.match(/<rect[^>]*data-u-value="10"[^>]*><\/rect>/)[0];
  const dropped = lintDesign(html.replace(drawn, ""), catalog).filter((f) => f.rule === "chart-honesty");
  assert.ok(
    dropped.some((f) =>
      /may be missing only where a value text states data-u-states="unknown"/.test(f.message),
    ),
  );
  const note = html.match(/<text[^>]*data-u-states="unknown"[^>]*>/)[0];
  const lie = note.replace(/ x="[\d.]+%"/, ' x="18.33%"');
  assert.ok(lintDesign(html.replace(note, lie), catalog).some((f) => f.rule === "chart-honesty"));
});

test("null breaks a line: no vertex and no point at the gap, and a stack refuses null", () => {
  const line = {
    type: "line",
    labels: ["a", "b", "c", "d"],
    series: [{ label: "S", values: [10, null, 30, 40] }],
  };
  assert.equal(marks(line).length, 3);
  const html = render(line);
  const path = /class="u-sparkline__line"[^>]*d="([^"]*)"/.exec(html)[1];
  assert.equal(path.split("M").length - 1, 2, path);
  assert.equal(path.split("L").length - 1, 1, path);
  assert.match(html, /aria-label="[^"]*b S Unknown/);
  assert.deepEqual(lintDesign(html, catalog), []);
  const spark = render({ ...line, spark: true });
  assert.doesNotMatch(spark, /NaN|undefined/);
  assert.throws(
    () => layout({ type: "stacked", labels: ["a"], series: [{ label: "S", values: [null] }] }),
    RangeError,
  );
  assert.throws(() => layout({ ...bars, series: [{ label: "S", values: [1, undefined, 2] }] }), RangeError);
  // Nothing known at all is the empty state.
  assert.match(render({ ...bars, series: [{ label: "S", values: [null, null, null] }] }), /No data/);
});
