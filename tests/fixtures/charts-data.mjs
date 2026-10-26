// Placeholder data and page builders for the chart examples. The examples carry static SVG drawn from
// this data, so they work without JavaScript. Regenerate them with:  node tests/fixtures/charts-data.mjs --write
// (then prettier --write catalog/examples/charts.html).
import { writeFileSync } from "node:fs";
import "../../interactions/format.js";
import "../../interactions/charts.js";
import "../../interactions/matrix.js";

const { render } = globalThis.UniformCharts;
const root = new URL("../../", import.meta.url);

export const specs = {
  revenue: {
    type: "bar",
    title: "Monthly sample revenue, thousands of dollars",
    table: true,
    labels: ["Jan", "Feb", "Mar", "Apr", "May", "Jun"],
    series: [{ label: "Revenue", values: [40, 75, 55, 90, 60, 50] }],
  },
  listings: {
    type: "stacked",
    title: "Sample listings by quarter",
    labels: ["Q1", "Q2", "Q3", "Q4"],
    series: [
      { label: "Active", values: [12, 15, 11, 18] },
      { label: "Pending", values: [5, 7, 6, 9] },
      { label: "Closed", values: [8, 9, 12, 10] },
    ],
  },
  visits: {
    type: "line",
    title: "Sample visits and inquiries by month",
    labels: ["Jan", "Feb", "Mar", "Apr", "May", "Jun"],
    series: [
      { label: "Visits", values: [120, 150, 135, 180, 210, 190] },
      { label: "Inquiries", values: [30, 42, 38, 55, 61, 52] },
    ],
  },
  views: {
    type: "line",
    spark: true,
    title: "Sample weekly views",
    labels: [
      "Week 1",
      "Week 2",
      "Week 3",
      "Week 4",
      "Week 5",
      "Week 6",
      "Week 7",
      "Week 8",
      "Week 9",
      "Week 10",
      "Week 11",
    ],
    series: [{ label: "Views", values: [10, 18, 14, 28, 24, 44, 34, 48, 40, 46, 52] }],
  },
};

// Three sample homes on one scale per row. Placeholder data.
export const matrixSpec = {
  title: "Sample homes compared",
  records: ["12 Example Street", "48 Sample Avenue", "7 Placeholder Court"],
  format: { maximumFractionDigits: 0 },
  rows: [
    {
      label: "Price, dollars",
      better: "lower",
      values: [425000, 389000, 512000],
      format: { style: "currency", currency: "USD" },
    },
    { label: "Living area, sq ft", better: "higher", values: [1800, 1650, 2400] },
    { label: "Bedrooms", values: [3, 3, 4], max: 6 },
    { label: "Days on market", better: "lower", values: [41, 12, null] },
    {
      label: "Annual taxes, dollars",
      better: "lower",
      values: [5200, 4100, 7300],
      format: { style: "currency", currency: "USD" },
    },
  ],
};

const figure = (name, caption, before = "") =>
  `<figure class="u-stack">\n  ${before}${render(specs[name])}\n  <figcaption class="u-hint">${caption}</figcaption>\n</figure>`;
const views = '<p class="u-meta">52 views in week 11, up from 10 in week 1</p>\n  ';

export function pages() {
  const body = [
    figure("revenue", "Sample revenue by month, thousands of dollars. Bars start at zero."),
    figure(
      "listings",
      "Sample listings by quarter, stacked by status. Each stack is labeled with its total.",
    ),
    figure("visits", "Sample visits and inquiries by month. The vertical scale starts at zero."),
    figure("views", "Sample weekly views. The first, last, highest and lowest points are labeled.", views),
  ];
  return {
    "catalog/examples/charts.html": `<div class="u-stack">\n${body.join("\n")}\n</div>\n`,
    "catalog/examples/matrix.html": `<div class="u-stack">\n  ${globalThis.UniformMatrix.render(matrixSpec)}\n  <p class="u-hint">Sample homes, each row on one scale from zero. Best is named in words; lower or higher is better is stated beside each row.</p>\n</div>\n`,
    "site/examples/charts.html": `<div class="s-chart-stack">\n${body.join("\n")}\n</div>\n`,
  };
}

if (process.argv[1] === new URL(import.meta.url).pathname && process.argv.includes("--write"))
  for (const [path, html] of Object.entries(pages())) writeFileSync(new URL(path, root), html);
