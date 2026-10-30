# Data components

The data family shows records and numbers: the table, labeled facts, stats, charts, the comparison matrix and the card (with its listing variant). Each has a catalog entry (`catalog/components/<id>.json`) with its states, requirements, limitations and a copy-paste example, and a spec in `tests/components/`. This page says what the family guarantees and which choices are yours.

## Using it from a CDN

Link the stylesheets, then only the scripts you use. Pin the exact version; `dist/cdn.json` has each tag with its integrity hash.

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@uniformchicago/design@X.Y.Z/dist/design.css" />
<!-- charts and the comparison matrix -->
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@uniformchicago/design@X.Y.Z/dist/widgets.css" />
<script src="https://cdn.jsdelivr.net/npm/@uniformchicago/design@X.Y.Z/dist/strings.js"></script>
<script src="https://cdn.jsdelivr.net/npm/@uniformchicago/design@X.Y.Z/dist/format.js"></script>
<script src="https://cdn.jsdelivr.net/npm/@uniformchicago/design@X.Y.Z/dist/charts.js"></script>
<!-- the comparison matrix, only to draw it in the browser -->
<script src="https://cdn.jsdelivr.net/npm/@uniformchicago/design@X.Y.Z/dist/matrix.js"></script>
<!-- sortable tables -->
<script src="https://cdn.jsdelivr.net/npm/@uniformchicago/design@X.Y.Z/dist/interactions.js"></script>
```

The tables, facts, stats and cards work without any script. `charts.js` is only for drawing from live data: `UniformCharts.render` writes the same markup as a build step, and that markup works with scripts off.

## Weight

Gzip size of each stylesheet source with its comments removed, rounded up to 50 bytes; a unit test fails when a source outgrows its figure (the module budgets are in `scripts/budgets.mjs`).

| Source        | Gzip   |
| ------------- | ------ |
| table.css     | 2000 B |
| facts.css     | 650 B  |
| stats.css     | 700 B  |
| card.css      | 1350 B |
| matrix.css    | 600 B  |
| bar-chart.css | 900 B  |
| sparkline.css | 800 B  |
| legend.css    | 600 B  |

`charts.js` holds the chart renderer, label thinning and the data table; `matrix.js` holds the comparison matrix. Both are optional; the table sort is a part of `interactions.js` (about 0.5 KB of its total).

## Table: two ways to fit a narrow screen

Choose per table. Both keep the table a table.

- **Scroll (the default).** The `u-table` wrapper scrolls sideways. It must be a named region a keyboard can reach: `role="region"`, an `aria-label` and `tabindex="0"`. A shadow shows on the edge that has more to scroll to and goes at the end. `u-table--sticky-col` keeps the first column in view; `u-table--sticky-head` keeps the header in view while the body scrolls inside `--u-table-max-block`. Use it when the columns only make sense side by side.
- **Stack (`u-table--stack`).** Below 40rem of the table's own width every row becomes a block of labeled lines. The label is `data-u-label` on each cell, written beside the header text, so it works without scripts. The header row stays in the page for assistive technology. Put `role="table"`, `"rowgroup"`, `"row"`, `"columnheader"`, `"rowheader"` and `"cell"` on the elements of a stacked table, because some browsers drop table semantics when rows are laid out as blocks. Use it when each row is a record someone reads down.

Number columns carry `u-table__num`. Rows that stand in for data (`u-table__status`, with `data-u-state` of `loading`, `empty`, `error`, `partial` or `offline`) hold the words; the colour only supports them. Sorting is the `table` part of `UniformInteractions`: add `data-u-sortable` to the table and `data-u-sort` to a header. Without the script the headers stay plain text and the rows keep the order you wrote.

## Four kinds of empty value

Unknown, not applicable, withheld and zero are different statements, so facts, stats, table cells and the listing price say which one in words. `UniformFormat.put(element, value, options)` writes the words and returns `{ kind }`; set `element.dataset.uState = kind` when `kind` is not `"value"`. A dash is always paired with its word for assistive technology, and a missing number is never drawn as zero.

## Charts

- **Labels never overlap.** When a chart is drawn, every value and category text is ranked (the largest value and both ends of the axis first, then evenly spaced ones) and checked against the more important texts for the container width at which they would touch. A text that would touch another carries `data-u-min`, the chart width in rem below which the stylesheet does not draw it. The same markup serves every width, with scripts off too, and the `aria-label` always states every value. The spec draws dense charts at widths from 160px to 640px and fails on any two touching texts, and a control run with the rule defeated shows that it would notice.
- **A data table.** `table: true` in the spec adds a native `details` with a named, keyboard-reachable table of the same numbers.
- **Colour.** Series use the chart roles, which the colour engine keeps apart from each other and from the status roles. Status colours are never used in a plot area (a test reads the painted colours), and colour is never the only cue: values are written, series are named in the legend, and in forced colours the series differ by fill, outline and dash pattern.
- **Colour-vision floor.** The engine reports the distance between each chart colour and each status role as seen through simulated protanopia, deuteranopia and tritanopia. The floor in `tokens/system.json` (`dataviz.minStatusCvdDifference`) is a no-regression guard set just under the smallest shipped value. That value is small for one increased-contrast light pair: a chart colour and the info role are close for some deficiencies. The palette has not been changed; the charts never put a status colour beside a series colour as the only cue.

## Comparison matrix

`UniformMatrix.draw(element, { title, records, rows })` (from `matrix.js`, an opt-in file separate from `charts.js`) draws two to four records against rows of attributes. Each row has one scale from zero (or `row.max`, to share a scale across rows), so bar lengths in a row compare. `better: "higher" | "lower"` marks the best cell with the word Best and states the direction in the row header; ties are all marked; a row where everything is equal marks none. An empty cell says Unknown, Not applicable or Withheld in words (from `UniformFormat.empty`, so load `format.js` before `matrix.js`), never an empty bar; a value is `null` or `{ state }`. The output is static markup: `UniformMatrix.render(spec)` can run at build time and the page then needs no script.

## Card and listing card

One link in the title covers the whole card; a button inside (`u-card__action`) stays above the cover and keeps its own press. The photo box has its ratio before the image loads or when it fails. The listing card reads price, facts line, name and neighbourhood, with a status tag beside the price and no caption on the photo (one "AI-generated sample" tag follows the details); the facts are words (3 bd · 2 ba · 1,400 sq ft), so they read the same with or without any icon. Selected is a heavier edge and the word Selected; saved is `aria-pressed` on a button whose words say Save or Saved.

## What is tested, and what is not

Every spec runs on Chromium, Chromium with a phone profile, WebKit desktop, iPhone WebKit and Firefox, with a no-script project for the script-free pages. They cover axe in both themes (and with more contrast), keyboard paths, 320px (a 400% zoom of a desktop window), right-to-left, forced colours, increased contrast, coarse-pointer target size and the state markup.

Not covered by a test, and recorded as such in each entry's status: VoiceOver and NVDA passes, a real iPhone and Android pass, arrow-key scrolling of a focused region in WebKit (the automation does not run the browser's default action), and 60fps on a mid-range phone.
