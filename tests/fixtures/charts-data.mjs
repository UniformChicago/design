// Placeholder data and page builders for the chart examples. The examples carry static SVG drawn from
// this data, so they work without JavaScript. Regenerate them with:  node tests/fixtures/charts-data.mjs --write
// (then prettier --write catalog/examples/charts.html).
import { writeFileSync } from "node:fs";
import "../../interactions/charts.js";

const { render } = globalThis.UniformCharts;
const root = new URL("../../", import.meta.url);

export const specs = {
  revenue: {
    type: "bar",
    title: "Monthly sample revenue, thousands of dollars",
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

const donut = `<svg viewBox="0 0 100 100" class="u-donut-chart" role="img" aria-label="30 percent complete">
    <path class="u-donut-chart__segment" fill="var(--u-link)" d="M50.000000 0.000000 A50 50 0 0 1 97.552826 65.450850 L82.335922 60.506578 A34 34 0 0 0 50.000000 16.000000 Z"></path>
    <path class="u-donut-chart__segment" fill="var(--u-line)" d="M97.552826 65.450850 A50 50 0 1 1 50.000000 0.000000 L50.000000 16.000000 A34 34 0 1 0 82.335922 60.506578 Z"></path>
    <text x="50" y="50" class="u-donut-chart__text">30%</text>
  </svg>
  <ul class="u-legend">
    <li><span class="u-meta"><span class="u-legend__swatch" data-u-series="1"></span>Complete</span> <strong>30%</strong></li>
    <li><span class="u-meta"><span class="u-legend__swatch" data-u-series="2"></span>Remaining</span> <strong>70%</strong></li>
  </ul>`;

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
    `<figure class="u-stack">\n  ${donut}\n  <figcaption class="u-hint">Sample share complete</figcaption>\n</figure>`,
  ];
  return {
    "catalog/examples/charts.html": `<div class="u-stack">\n${body.join("\n")}\n</div>\n`,
    "site/examples/charts.html": `<div class="s-chart-stack">\n${body.join("\n")}\n</div>\n`,
  };
}

if (process.argv[1] === new URL(import.meta.url).pathname && process.argv.includes("--write"))
  for (const [path, html] of Object.entries(pages())) writeFileSync(new URL(path, root), html);
