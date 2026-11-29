# Charts (charts)

> Bar, stacked bar, line and sparkline charts drawn from data as SVG, with a legend and a text alternative.

Component. Maturity: preview. Introduced: 1.0.0. Module: widgets.

## Use when

You show how a few numbers compare or change over time, and people read the shape before the digits.

## Use instead

- `table` when exact values matter more than the shape.
- `stats` when one number and its change tell the whole story.
- `matrix` when you compare two to four homes across several attributes.
- `progress` when you show one task moving toward a finish.

## Where it lives

Price history of a home, median price by month for a neighborhood, a small trend beside a market number.

## What it balances

- A chart shows the shape at a glance, but cannot say each value as clearly as text.
- Color separates series, yet it can never be the only cue.
- A missing value must show as unknown, never as zero.
- Labels need room, so at a narrow width some must give way.

## When not to use it

- For one figure with its change: use stats.
- For exact lookup or sorting: use a table.
- For more than eight named series: split it into several charts to preserve individual names.

## States

- default
- empty
- thinned-labels
- data-table
- forced-colors
- long-labels

## Requirements

- Draw from data with charts.js: UniformCharts.draw(element, { type, title, labels, series }) for live data, or UniformCharts.render(spec) to write static SVG at build time. The rendered markup works without JavaScript.
- Types are bar, stacked and line; add spark: true to a line for a compact sparkline with its first, last, highest and lowest points labeled. Eight named series; additional series are summed into a neutral Other series (unknown inputs remain unknown); bars start at zero and take no negative values.
- A value of null is unknown, never zero: a line breaks with no vertex, a bar is not drawn, and a dash labeled Unknown (a title inside the text) stands where the mark would be; the aria-label and the data table say Unknown, and the scale comes from the known values. A stacked chart refuses null, since its total would be invented. With no known value at all the chart shows its No data state.
- The chart declares its scale in data-u-domain and data-u-range, and every value text carries data-u-states, the number it states. The lint (lintDesign, rule chart-honesty) checks these and nothing else: every rect and circle carries a numeric data-u-value inside the domain; each bar is as tall as its value, starts at zero and ends where its value puts it (a stacked bar on the sum of the segments below it); each point is at the y its value gives; every line vertex lies inside the plot and each point sits on a vertex of its own line; each value text states the value of the mark under it (a stack's total) and its digits read as that number to within one unit of the last digit; a mark may be missing only where a value text states data-u-states="unknown" (null). It does not check axis labels, colors, legends or the text alternative.
- Marks are scaled with the chart; text is drawn outside the scaled plot, so labels and values stay at the label type size at every width. Numbers are truncated to the digits shown, never rounded up, so a compact label reads 1.9K for 1,999.
- Labels never overlap. Each value or category text that would touch a more important one at a narrow width carries data-u-min, the chart's own width in rem (12 to 48, or 99 for never) below which the stylesheet does not draw it; the most important text (the largest value, the ends) is always drawn, and the rest thin out evenly as the chart narrows. The thinning is decided from the data when the chart is drawn, so it is the same in static markup and with scripts off. The aria-label states every value, and so does the data table.
- Add table: true to the spec for a data table in a native disclosure (details.u-chart__data) after the chart: the same numbers in a named, keyboard-reachable region, readable by table navigation. The summary is the control; it is focusable without scripts.
- Forced colors: series retain fill/outline or line-dash cues alongside the named legend and optional data table, and the legend carries the series name in text. Series colors are the chart roles, which the color engine keeps apart from each other and from the status roles under simulated color-vision deficiencies at the floors in tokens/system.json; a plot area never uses a status color.
- The svg is role img with an aria-label that states every value. Give each chart a visible caption that names the unit and the period.
- Label series with a legend; color is never the only cue. Series colors are tokens, never status colors; to change them set --u-series-1 to --u-series-8 and --u-series-other on the chart and on its legend.
- Format numbers with the spec format option (Intl.NumberFormat options); the locale comes from the nearest lang attribute. Override the built-in words with the strings option.

## Customization

- Data
- Labels
- Number format
- --u-series-1
- --u-series-2
- --u-series-3
- --u-series-4
- --u-series-5
- --u-series-6
- --u-series-7
- --u-series-8
- --u-series-other
- --u-chart-width

## Dependencies

- design.css
- widgets.css
- charts.js (only to draw from live data)

## Limitations

- Eight named series plus Other and about a dozen categories; stacked bars label the total, not each segment.
- Hover details and zoom are not provided; every value is in the aria-label and, with table: true, in the data table.
- Thinning hides text by the chart's width, not by what is beside it on the page; at 12rem or narrower a chart keeps only its most important labels.
- The status-versus-chart color distance under simulated color-vision deficiencies has a no-regression floor, not a comfortable margin: the minimum measured chart/status gap exceeds the declared floor but can still look close for some deficiencies. Charts therefore never draw status colors and never rely on color alone.
- Plots are drawn left to right in every writing direction, as time axes usually are; the surrounding text, the data table and the comparison matrix follow the page direction.

## Classes

- `u-stack`
- `u-bar-chart`
- `u-bar-chart__axis`
- `u-bar-chart__bar`
- `u-bar-chart__label`
- `u-bar-chart__value`
- `u-chart__data`
- `u-table`
- `u-sr`
- `u-table__num`
- `u-hint`
- `u-bar-chart--stacked`
- `u-legend`
- `u-legend__swatch`
- `u-sparkline`
- `u-sparkline--plot`
- `u-sparkline__axis`
- `u-sparkline__line`
- `u-sparkline__point`
- `u-sparkline__label`
- `u-sparkline__value`
- `u-meta`

## Example markup

Read `dist/catalog/charts.markup.html` from the same installed kit, or request `get_component` with `{ id: "charts", detail: "full" }`. Load the example only when implementing this entry.
