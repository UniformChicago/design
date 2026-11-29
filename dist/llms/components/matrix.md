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

## Markup

```html
<div class="u-stack">
  <div
    class="u-table u-matrix u-table--sticky-col u-table--sticky-head"
    role="region"
    tabindex="0"
    aria-label="Sample homes compared"
  >
    <table>
      <caption class="u-sr">
        Sample homes compared
      </caption>
      <thead>
        <tr>
          <th scope="col">Attribute</th>
          <th scope="col">12 Example Street</th>
          <th scope="col">48 Sample Avenue</th>
          <th scope="col">7 Placeholder Court</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <th scope="row" data-u-better="lower">
            Price, dollars<span class="u-matrix__note">lower is better</span>
          </th>
          <td>
            <span class="u-matrix__value" data-u-states="425000">$425,000</span
            ><svg
              class="u-matrix__bar"
              viewBox="0 0 100 6"
              preserveAspectRatio="none"
              aria-hidden="true"
              data-u-value="425000"
              data-u-max="512000"
            >
              <rect class="u-matrix__track" width="100" height="6"></rect>
              <rect class="u-matrix__fill" width="83.01" height="6"></rect>
            </svg>
          </td>
          <td data-u-best="">
            <span class="u-matrix__value" data-u-states="389000">$389,000</span
            ><svg
              class="u-matrix__bar"
              viewBox="0 0 100 6"
              preserveAspectRatio="none"
              aria-hidden="true"
              data-u-value="389000"
              data-u-max="512000"
            >
              <rect class="u-matrix__track" width="100" height="6"></rect>
              <rect class="u-matrix__fill" width="75.98" height="6"></rect></svg
            ><span class="u-tag u-tag--ok">Best</span>
          </td>
          <td>
            <span class="u-matrix__value" data-u-states="512000">$512,000</span
            ><svg
              class="u-matrix__bar"
              viewBox="0 0 100 6"
              preserveAspectRatio="none"
              aria-hidden="true"
              data-u-value="512000"
              data-u-max="512000"
            >
              <rect class="u-matrix__track" width="100" height="6"></rect>
              <rect class="u-matrix__fill" width="100" height="6"></rect>
            </svg>
          </td>
        </tr>
        <tr>
          <th scope="row" data-u-better="higher">
            Living area, sq ft<span class="u-matrix__note">higher is better</span>
          </th>
          <td>
            <span class="u-matrix__value" data-u-states="1800">1,800</span
            ><svg
              class="u-matrix__bar"
              viewBox="0 0 100 6"
              preserveAspectRatio="none"
              aria-hidden="true"
              data-u-value="1800"
              data-u-max="2400"
            >
              <rect class="u-matrix__track" width="100" height="6"></rect>
              <rect class="u-matrix__fill" width="75" height="6"></rect>
            </svg>
          </td>
          <td>
            <span class="u-matrix__value" data-u-states="1650">1,650</span
            ><svg
              class="u-matrix__bar"
              viewBox="0 0 100 6"
              preserveAspectRatio="none"
              aria-hidden="true"
              data-u-value="1650"
              data-u-max="2400"
            >
              <rect class="u-matrix__track" width="100" height="6"></rect>
              <rect class="u-matrix__fill" width="68.75" height="6"></rect>
            </svg>
          </td>
          <td data-u-best="">
            <span class="u-matrix__value" data-u-states="2400">2,400</span
            ><svg
              class="u-matrix__bar"
              viewBox="0 0 100 6"
              preserveAspectRatio="none"
              aria-hidden="true"
              data-u-value="2400"
              data-u-max="2400"
            >
              <rect class="u-matrix__track" width="100" height="6"></rect>
              <rect class="u-matrix__fill" width="100" height="6"></rect></svg
            ><span class="u-tag u-tag--ok">Best</span>
          </td>
        </tr>
        <tr>
          <th scope="row">Bedrooms</th>
          <td>
            <span class="u-matrix__value" data-u-states="3">3</span
            ><svg
              class="u-matrix__bar"
              viewBox="0 0 100 6"
              preserveAspectRatio="none"
              aria-hidden="true"
              data-u-value="3"
              data-u-max="6"
            >
              <rect class="u-matrix__track" width="100" height="6"></rect>
              <rect class="u-matrix__fill" width="50" height="6"></rect>
            </svg>
          </td>
          <td>
            <span class="u-matrix__value" data-u-states="3">3</span
            ><svg
              class="u-matrix__bar"
              viewBox="0 0 100 6"
              preserveAspectRatio="none"
              aria-hidden="true"
              data-u-value="3"
              data-u-max="6"
            >
              <rect class="u-matrix__track" width="100" height="6"></rect>
              <rect class="u-matrix__fill" width="50" height="6"></rect>
            </svg>
          </td>
          <td>
            <span class="u-matrix__value" data-u-states="4">4</span
            ><svg
              class="u-matrix__bar"
              viewBox="0 0 100 6"
              preserveAspectRatio="none"
              aria-hidden="true"
              data-u-value="4"
              data-u-max="6"
            >
              <rect class="u-matrix__track" width="100" height="6"></rect>
              <rect class="u-matrix__fill" width="66.67" height="6"></rect>
            </svg>
          </td>
        </tr>
        <tr>
          <th scope="row" data-u-better="lower">
            Days on market<span class="u-matrix__note">lower is better</span>
          </th>
          <td>
            <span class="u-matrix__value" data-u-states="41">41</span
            ><svg
              class="u-matrix__bar"
              viewBox="0 0 100 6"
              preserveAspectRatio="none"
              aria-hidden="true"
              data-u-value="41"
              data-u-max="41"
            >
              <rect class="u-matrix__track" width="100" height="6"></rect>
              <rect class="u-matrix__fill" width="100" height="6"></rect>
            </svg>
          </td>
          <td data-u-best="">
            <span class="u-matrix__value" data-u-states="12">12</span
            ><svg
              class="u-matrix__bar"
              viewBox="0 0 100 6"
              preserveAspectRatio="none"
              aria-hidden="true"
              data-u-value="12"
              data-u-max="41"
            >
              <rect class="u-matrix__track" width="100" height="6"></rect>
              <rect class="u-matrix__fill" width="29.27" height="6"></rect></svg
            ><span class="u-tag u-tag--ok">Best</span>
          </td>
          <td data-u-state="unknown">Unknown</td>
        </tr>
        <tr>
          <th scope="row" data-u-better="lower">
            Annual taxes, dollars<span class="u-matrix__note">lower is better</span>
          </th>
          <td>
            <span class="u-matrix__value" data-u-states="5200">$5,200</span
            ><svg
              class="u-matrix__bar"
              viewBox="0 0 100 6"
              preserveAspectRatio="none"
              aria-hidden="true"
              data-u-value="5200"
              data-u-max="7300"
            >
              <rect class="u-matrix__track" width="100" height="6"></rect>
              <rect class="u-matrix__fill" width="71.23" height="6"></rect>
            </svg>
          </td>
          <td data-u-best="">
            <span class="u-matrix__value" data-u-states="4100">$4,100</span
            ><svg
              class="u-matrix__bar"
              viewBox="0 0 100 6"
              preserveAspectRatio="none"
              aria-hidden="true"
              data-u-value="4100"
              data-u-max="7300"
            >
              <rect class="u-matrix__track" width="100" height="6"></rect>
              <rect class="u-matrix__fill" width="56.16" height="6"></rect></svg
            ><span class="u-tag u-tag--ok">Best</span>
          </td>
          <td>
            <span class="u-matrix__value" data-u-states="7300">$7,300</span
            ><svg
              class="u-matrix__bar"
              viewBox="0 0 100 6"
              preserveAspectRatio="none"
              aria-hidden="true"
              data-u-value="7300"
              data-u-max="7300"
            >
              <rect class="u-matrix__track" width="100" height="6"></rect>
              <rect class="u-matrix__fill" width="100" height="6"></rect>
            </svg>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
  <p class="u-hint">
    Sample homes, each row on one scale from zero. Best is named in words; lower or higher is better is stated
    beside each row.
  </p>
</div>
```
