# Comparison matrix (matrix)

> Compare two to four records across rows of attributes, with every row drawn on one shared scale and the best value named in words.

Component. Maturity: preview. Introduced: 1.0.0. Module: widgets.

## Use when

You compare two to four homes across the same rows, and the best value in each row should be easy to see.

## Use instead

- `table` when you have more records, or you need sorting and many columns.
- `charts` when you show one measure over time or by category.
- `facts` when you describe a single home.

## Where it lives

Compare shortlisted homes by price, size, taxes and years since built before deciding.

## What it balances

- Bars show size, but each row needs its own scale from zero.
- The best value depends on the row: lower can win.
- A missing value must not look like zero.

## When not to use it

- For more than four homes: use a table.
- For values that can be negative: bars cannot show them.
- For one home: use facts.

## States

- default
- best-marked
- partial
- unknown-cell
- long-content
- narrow

## Requirements

- Draw it from data: UniformMatrix.draw(element, { title, records: ["A", "B"], rows: [{ label, values: [..], better: "higher" | "lower", max, format }] }), or UniformMatrix.render(spec) for static markup. The output is plain markup with no script behind it, so a build step can render it once and the page needs neither matrix.js nor any other script. Two to four records; a value is a number from zero up, null for unknown, or { state: "unknown" | "not-applicable" | "withheld" | "zero" }; anything else throws a RangeError.
- Each row has one scale from zero to its largest value (or row.max, to share a scale with other rows) for all of its records, so bar lengths in a row compare. The bar is a rect inside an aria-hidden svg; the value is always written beside it, and the svg states its value and maximum in data-u-value and data-u-max.
- better: "higher" or "lower" marks the best cell with the word Best, a heavier edge and data-u-best, and states which direction wins in the row header ("lower is better"). Ties for best are all marked; a row where every value is equal, or with one known value, marks none.
- An empty cell is written in words from UniformFormat.empty (Unknown, Not applicable, Withheld, or the amount and "none" for zero), muted, with data-u-state set to the kind, never a zero or an empty bar; load format.js before matrix.js. Numbers use Intl with the nearest lang (format option) and are truncated to the digits shown, never rounded up.
- The table sits in a named scroll region (role="region", tabindex="0") with the attribute column and the header sticky, so on a narrow screen the first column stays and the records scroll; keep the record names short.

## Customization

- Data
- Number format
- Labels (strings option)
- --u-series-1

## Dependencies

- design.css
- widgets.css
- matrix.js (only to draw from data in the browser or at build time)
- format.js (the words of an empty cell)

## Limitations

- At most four records and no negative values; a bar is not drawn for a value above row.max (it throws).
- Dots on a shared axis and a diverging scale are not provided; bars start at zero.
- The best mark follows the direction you give; the kit does not decide what is better.

## Classes

- `u-stack`
- `u-table`
- `u-matrix`
- `u-table--sticky-col`
- `u-table--sticky-head`
- `u-sr`
- `u-matrix__note`
- `u-matrix__value`
- `u-matrix__bar`
- `u-matrix__track`
- `u-matrix__fill`
- `u-tag`
- `u-tag--ok`
- `u-hint`

## Example markup

Read `dist/catalog/matrix.markup.html` from the same installed kit, or request `get_component` with `{ id: "matrix", detail: "full" }`. Load the example only when implementing this entry.
