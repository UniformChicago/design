import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { loadSources } from "../../build/theme.mjs";
import { resolveTheme, cvdDistance } from "../../build/theme-engine.mjs";
import { deltaE } from "../../build/color.mjs";
import { lintDesign } from "../../agent/lint.mjs";
import { parse, serialize } from "../../build/css.mjs";
import { matrixSpec, specs } from "../fixtures/charts-data.mjs";
import { budgets } from "../../scripts/budgets.mjs";

// The data family: the color engine's chart-versus-status distance under simulated color-vision deficiencies,
// label thinning and the data table in the chart layout, the comparison matrix layout, and the family's
// catalog and stylesheet contracts.
const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const read = (path) => readFileSync(`${ROOT}${path}`, "utf8");
const system = JSON.parse(read("tokens/system.json"));
const catalog = JSON.parse(read("dist/catalog.json"));
const { layout, render } = globalThis.UniformCharts;
const { layout: matrix, render: renderMatrix } = globalThis.UniformMatrix;
const STATUS = ["success", "warning", "danger", "info"];
// The limits come from scripts/budgets.mjs, the one list the budget check reads.
const CHARTS_BUDGET = budgets["charts.js"];
const MATRIX_BUDGET = budgets["matrix.js"];
const INTERACTIONS_BUDGET = budgets["interactions.js"];

// --- Engine ----------------------------------------------------------------------------------------

const model = resolveTheme(loadSources(ROOT));

test("the engine reports the chart-versus-status distance under every simulated deficiency", () => {
  const floor = system.dataviz.minStatusCvdDifference;
  assert.ok(
    floor > 0 && floor < system.dataviz.minStatusDifference,
    "a documented floor below the normal-vision one",
  );
  assert.match(system.dataviz.$description, /minStatusCvdDifference/);
  const combos = model.report.dataviz.combos;
  assert.ok(combos.length >= 8);
  for (const row of combos) {
    const solved = model.combos[row.brand][row.mode][row.contrast];
    let smallest = Infinity;
    for (let i = 1; i <= system.dataviz.count; i++)
      for (const status of STATUS)
        smallest = Math.min(smallest, cvdDistance(solved[`chart-${i}`].rgb, solved[status].rgb));
    assert.equal(row.minStatusCvdDifference, smallest, `${row.brand}/${row.mode}/${row.contrast}`);
    // Looking through a deficiency can only bring colors closer.
    assert.ok(row.minStatusCvdDifference <= row.minStatusDifference + 1e-12);
    assert.ok(
      row.minStatusCvdDifference >= floor,
      `${row.brand}/${row.mode}/${row.contrast} is under the floor`,
    );
  }
});

test("the floor sits just under the smallest shipped value, so it holds the palette where it is", () => {
  const smallest = Math.min(...model.report.dataviz.combos.map((r) => r.minStatusCvdDifference));
  const floor = system.dataviz.minStatusCvdDifference;
  assert.ok(smallest >= floor);
  // Within a factor of two of the real minimum: a regression guard, not a wish.
  assert.ok(smallest < floor * 2, `the floor ${floor} is far below the current minimum ${smallest}`);
});

test("the theme function reports the figure without letting a brand fail on a distance it cannot change", async () => {
  const { createTheme } = await import("../../dist/theme.js");
  const theme = createTheme({ name: "probe", colors: { primary: "#d0021b" } });
  assert.equal(theme.report.cvd.needs.minStatusCvdDifference, system.dataviz.minStatusCvdDifference);
  for (const row of theme.report.cvd.combos) {
    assert.equal(typeof row.minStatusCvdDifference, "number");
    assert.equal(typeof row.statusCvdAtFloor, "boolean");
  }
  assert.equal(
    theme.report.cvd.pass,
    theme.report.cvd.combos.every((r) => r.pass),
  );
});

test("a pair that confuses under protanopia is closer through it than in normal vision", () => {
  const red = [0.8, 0.2, 0.2];
  const green = [0.2, 0.55, 0.2];
  assert.ok(cvdDistance(red, green) < deltaE(red, green));
});

// --- Chart layout: thinning and the data table ----------------------------------------------------------

const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const texts = (spec) => {
  const out = [];
  const walk = (node) => {
    if (typeof node === "string") return;
    if (node[0] === "text") out.push(node);
    node.slice(2).forEach(walk);
  };
  layout(spec).nodes.forEach(walk);
  return out;
};
const dense = {
  type: "bar",
  title: "T",
  labels: months,
  series: [
    { label: "A", values: [1999, 12500, 3300, 4100, 5200, 6100, 7400, 8800, 9100, 10200, 11300, 12400] },
    { label: "B", values: months.map((_, i) => i * 100 + 50) },
  ],
};

test("a chart with room has no thinning marks, a dense one does, and the most important text never has one", () => {
  assert.equal(texts(specs.revenue).filter((t) => "data-u-min" in t[1]).length, 3);
  assert.equal(
    texts({ type: "bar", labels: ["a", "b"], series: [{ label: "S", values: [1, 2] }] }).filter(
      (t) => "data-u-min" in t[1],
    ).length,
    0,
  );
  const all = texts(dense);
  const thinned = all.filter((t) => "data-u-min" in t[1]);
  assert.ok(thinned.length > all.length / 2);
  for (const t of thinned)
    assert.ok([12, 16, 20, 24, 28, 32, 36, 40, 44, 48, 99].includes(t[1]["data-u-min"]), t[1]["data-u-min"]);
  // The largest value is drawn at every width; so are both ends of the category axis.
  const top = all.find((t) => t[1]["data-u-states"] === 12500);
  assert.equal("data-u-min" in top[1], false);
  const labels = all.filter((t) => t[1].class.endsWith("__label"));
  assert.equal("data-u-min" in labels[0][1], false);
});

test("thinning is deterministic and the same in static markup", () => {
  assert.equal(render(dense), render(dense));
  assert.match(render(dense), /data-u-min="\d+"/);
  assert.equal(render({ ...dense, table: true }).replace(/<details[\s\S]*<\/details>/, ""), render(dense));
});

test("thinning keeps a falling requirement as texts are further apart", () => {
  const need = (spec) =>
    Math.max(
      0,
      ...texts(spec)
        .map((t) => Number(t[1]["data-u-min"] ?? 0))
        .filter((n) => n < 99),
    );
  const few = {
    ...dense,
    labels: months.slice(0, 4),
    series: dense.series.map((s) => ({ ...s, values: s.values.slice(0, 4) })),
  };
  assert.ok(need(few) <= need(dense));
});

test("table: true adds a disclosure of the same numbers, named, with row and column headers", () => {
  const { nodes } = layout({ ...specs.revenue, table: true });
  const details = nodes.find((n) => n[0] === "details");
  assert.ok(details);
  assert.equal(details[1].class, "u-chart__data");
  const region = details[3];
  assert.deepEqual(
    { role: region[1].role, tabindex: region[1].tabindex, label: region[1]["aria-label"] },
    { role: "region", tabindex: "0", label: specs.revenue.title },
  );
  const html = render({ ...specs.revenue, table: true });
  for (const v of specs.revenue.series[0].values)
    assert.match(html, new RegExp(`<td class="u-table__num">${v}</td>`));
  assert.match(html, /<th scope="col">Category<\/th>/);
  assert.match(html, /<th scope="row">Jan<\/th>/);
  assert.equal(
    layout({ type: "bar", labels: [], series: [{ label: "S", values: [] }], table: true }).nodes.some(
      (n) => n[0] === "details",
    ),
    false,
  );
});

test("the data table words come from the string catalog", () => {
  const html = render({
    ...specs.revenue,
    table: true,
    strings: { "chart.table": "Tabla de datos", "chart.category": "Categoría" },
  });
  assert.match(html, /<summary>Tabla de datos<\/summary>/);
  assert.match(html, />Categoría</);
});

// --- Matrix layout -------------------------------------------------------------------------------------

const rows = (m) => {
  const out = [];
  const walk = (node) => {
    if (typeof node === "string") return;
    if (node[0] === "tr") out.push(node);
    node.slice(2).forEach(walk);
  };
  matrix(m).nodes.forEach(walk);
  return out;
};
const fills = (tr) => {
  const out = [];
  const walk = (node) => {
    if (typeof node === "string") return;
    if (node[1]?.class === "u-matrix__fill") out.push(Number(node[1].width));
    node.slice(2).forEach(walk);
  };
  walk(tr);
  return out;
};

test("every bar in a row is drawn on the row's own scale: width is value over the row maximum", () => {
  const body = rows(matrixSpec).slice(1); // the first tr is the header
  body.forEach((tr, r) => {
    const spec = matrixSpec.rows[r];
    const known = spec.values.filter((v) => v != null);
    const top = spec.max ?? Math.max(...known);
    const widths = fills(tr);
    assert.equal(widths.length, known.length);
    known.forEach((v, i) => assert.ok(Math.abs(widths[i] - (100 * v) / top) <= 0.01, `${spec.label}: ${v}`));
  });
});

test("the matrix draws from zero and truncates numbers to the digits shown", () => {
  const html = renderMatrix({
    title: "t",
    records: ["a", "b"],
    rows: [{ label: "r", values: [0, 1.999], format: { maximumFractionDigits: 1 } }],
  });
  assert.match(html, /class="u-matrix__fill" width="0"/);
  assert.match(html, />1\.9</);
});

test("two to four records, finite non-negative numbers, a known direction", () => {
  const ok = { title: "t", records: ["a", "b"], rows: [{ label: "r", values: [1, 2] }] };
  assert.doesNotThrow(() => matrix(ok));
  for (const bad of [
    { ...ok, records: ["a"] },
    { ...ok, records: ["a", "b", "c", "d", "e"] },
    { ...ok, rows: [{ label: "r", values: [1] }] },
    { ...ok, rows: [{ label: "r", values: [-1, 2] }] },
    { ...ok, rows: [{ label: "r", values: [1, Infinity] }] },
    { ...ok, rows: [{ label: "r", values: [1, 9], max: 5 }] },
    { ...ok, rows: [{ label: "r", values: [1, 2], better: "more" }] },
  ])
    assert.throws(() => matrix(bad), RangeError);
});

test("best is marked only where a direction is given and the values differ; unknown never wins", () => {
  const html = renderMatrix({
    title: "t",
    records: ["a", "b", "c"],
    rows: [
      { label: "low", better: "lower", values: [5, null, 3] },
      { label: "same", better: "higher", values: [2, 2, 2] },
      { label: "none", values: [1, 2, 3] },
    ],
  });
  assert.equal((html.match(/data-u-best/g) || []).length, 1);
  assert.equal((html.match(/u-tag u-tag--ok"/g) || []).length, 1);
  assert.match(html, /lower is better/);
  // The direction is stated for every row that has one, whether or not it marks a best cell.
  assert.match(html, /higher is better/);
});

test("matrix words are replaceable", () => {
  const html = renderMatrix({
    title: "t",
    records: ["a", "b"],
    rows: [{ label: "r", better: "higher", values: [1, 2] }],
    strings: { "matrix.best": "Mejor", "matrix.higher": "más alto es mejor", "matrix.attribute": "Atributo" },
  });
  for (const word of ["Mejor", "más alto es mejor", "Atributo"]) assert.match(html, new RegExp(word));
});

test("the example is the renderer's output and passes the design lint", () => {
  const actual = read("catalog/examples/matrix.html");
  assert.deepEqual(lintDesign(actual, catalog), []);
  assert.match(actual, /Best/);
  assert.doesNotMatch(actual, /\sstyle=|gradient/);
});

// --- Stylesheets and catalog -----------------------------------------------------------------------------

test("no data stylesheet paints a plot or a bar in a status color or a literal one", () => {
  for (const file of ["bar-chart.css", "sparkline.css", "legend.css", "matrix.css"]) {
    const css = read(`components/src/${file}`);
    assert.doesNotMatch(css, /--u-color-(?:success|warning|danger|info|focus)\b/, file);
    assert.doesNotMatch(css, /#[\da-f]{3,8}\b|rgba?\(/i, file);
  }
});

test("every data component is in the catalog with its states, blocks and an example", () => {
  const ids = ["table", "facts", "stats", "charts", "matrix", "card"];
  for (const id of ids) {
    const entry = catalog.components.find((c) => c.id === id);
    assert.ok(entry, id);
    assert.ok(entry.states.length >= 2, id);
    assert.ok(entry.markup.length > 40, id);
    assert.ok(entry.blocks.length >= 1, id);
  }
  assert.deepEqual(catalog.components.find((c) => c.id === "stats").blocks, ["u-stat", "u-stats"]);
  assert.equal(catalog.patterns.find((p) => p.id === "status-dashboard").components.includes("stats"), true);
});

test("the table's behavior part is owned by the table fragment and is a part of dist/interactions.js", () => {
  const entry = JSON.parse(read("catalog/components/table.json"));
  assert.deepEqual(entry.behavior, ["interactions/parts/table.js"]);
  assert.match(read("dist/interactions.js"), /register\(\s*"table"/);
});

test("the charts renderer and the interactions script stay inside their budgets", () => {
  const gz = (path) => gzipSync(read(path)).length;
  assert.ok(gz("dist/charts.js") <= CHARTS_BUDGET, `charts.js ${gz("dist/charts.js")}`);
  assert.ok(gz("dist/matrix.js") <= MATRIX_BUDGET, `matrix.js ${gz("dist/matrix.js")}`);
  assert.ok(
    gz("dist/interactions.js") <= INTERACTIONS_BUDGET,
    `interactions.js ${gz("dist/interactions.js")}`,
  );
});

test("the weights in docs/data-components.md are the measured gzip sizes, rounded up to 50 bytes", () => {
  const doc = read("docs/data-components.md");
  const rows = [...doc.matchAll(/^\| ([\w-]+\.css)\s*\| (\d+) B\s*\|$/gm)];
  assert.equal(rows.length, 8);
  for (const [, file, bytes] of rows) {
    const measured = gzipSync(serialize(parse(read(`components/src/${file}`)))).length;
    assert.ok(measured <= Number(bytes), `${file} is ${measured} B, over its documented ${bytes} B`);
    assert.ok(
      Number(bytes) - measured < 50,
      `${file} is ${measured} B, well under its documented ${bytes} B: update the page`,
    );
  }
});
