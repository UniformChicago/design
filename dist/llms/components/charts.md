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

## Markup

```html
<div class="u-stack">
  <figure class="u-stack">
    <svg
      class="u-bar-chart"
      role="img"
      aria-label="Monthly commission revenue, thousands of dollars: Jan Revenue 40; Feb Revenue 75; Mar Revenue 55; Apr Revenue 90; May Revenue 60; Jun Revenue 50"
      data-u-domain="0 90"
      data-u-range="18 156"
    >
      <svg viewBox="0 0 320 180">
        <path class="u-bar-chart__axis" d="M8 156H312"></path>
        <rect
          class="u-bar-chart__bar"
          data-u-series="1"
          data-u-value="40"
          data-u-label="Revenue: Jan"
          x="15.6"
          y="94.67"
          width="35.47"
          height="61.33"
        ></rect>
        <rect
          class="u-bar-chart__bar"
          data-u-series="1"
          data-u-value="75"
          data-u-label="Revenue: Feb"
          x="66.27"
          y="41"
          width="35.47"
          height="115"
        ></rect>
        <rect
          class="u-bar-chart__bar"
          data-u-series="1"
          data-u-value="55"
          data-u-label="Revenue: Mar"
          x="116.93"
          y="71.67"
          width="35.47"
          height="84.33"
        ></rect>
        <rect
          class="u-bar-chart__bar"
          data-u-series="1"
          data-u-value="90"
          data-u-label="Revenue: Apr"
          x="167.6"
          y="18"
          width="35.47"
          height="138"
        ></rect>
        <rect
          class="u-bar-chart__bar"
          data-u-series="1"
          data-u-value="60"
          data-u-label="Revenue: May"
          x="218.27"
          y="64"
          width="35.47"
          height="92"
        ></rect>
        <rect
          class="u-bar-chart__bar"
          data-u-series="1"
          data-u-value="50"
          data-u-label="Revenue: Jun"
          x="268.93"
          y="79.33"
          width="35.47"
          height="76.67"
        ></rect>
      </svg>
      <text class="u-bar-chart__label" x="10.42%" y="86.67%">Jan</text>
      <text class="u-bar-chart__label" x="26.25%" y="86.67%" data-u-min="16">Feb</text>
      <text class="u-bar-chart__label" x="42.08%" y="86.67%">Mar</text>
      <text class="u-bar-chart__label" x="57.92%" y="86.67%" data-u-min="16">Apr</text>
      <text class="u-bar-chart__label" x="73.75%" y="86.67%" data-u-min="16">May</text>
      <text class="u-bar-chart__label" x="89.58%" y="86.67%">Jun</text>
      <text class="u-bar-chart__value" x="10.42%" y="52.59%" data-u-states="40">40</text>
      <text class="u-bar-chart__value" x="26.25%" y="22.78%" data-u-states="75">75</text>
      <text class="u-bar-chart__value" x="42.08%" y="39.82%" data-u-states="55">55</text>
      <text class="u-bar-chart__value" x="57.92%" y="10%" data-u-states="90">90</text>
      <text class="u-bar-chart__value" x="73.75%" y="35.56%" data-u-states="60">60</text>
      <text class="u-bar-chart__value" x="89.58%" y="44.07%" data-u-states="50">50</text>
    </svg>
    <details class="u-chart__data">
      <summary>Data table</summary>
      <div
        class="u-table"
        role="region"
        tabindex="0"
        aria-label="Monthly commission revenue, thousands of dollars"
      >
        <table>
          <caption class="u-sr">
            Monthly commission revenue, thousands of dollars
          </caption>
          <thead>
            <tr>
              <th scope="col">Category</th>
              <th scope="col" class="u-table__num">Revenue</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Jan</th>
              <td class="u-table__num">40</td>
            </tr>
            <tr>
              <th scope="row">Feb</th>
              <td class="u-table__num">75</td>
            </tr>
            <tr>
              <th scope="row">Mar</th>
              <td class="u-table__num">55</td>
            </tr>
            <tr>
              <th scope="row">Apr</th>
              <td class="u-table__num">90</td>
            </tr>
            <tr>
              <th scope="row">May</th>
              <td class="u-table__num">60</td>
            </tr>
            <tr>
              <th scope="row">Jun</th>
              <td class="u-table__num">50</td>
            </tr>
          </tbody>
        </table>
      </div>
    </details>
    <figcaption class="u-hint">
      Commission revenue by month, thousands of dollars. Bars start at zero.
    </figcaption>
  </figure>
  <figure class="u-stack">
    <svg
      class="u-bar-chart u-bar-chart--stacked"
      role="img"
      aria-label="Listings by quarter: Q1 Active 12, Pending 5, Closed 8; Q2 Active 15, Pending 7, Closed 9; Q3 Active 11, Pending 6, Closed 12; Q4 Active 18, Pending 9, Closed 10"
      data-u-domain="0 37"
      data-u-range="18 156"
      data-u-stack=""
    >
      <svg viewBox="0 0 320 180">
        <path class="u-bar-chart__axis" d="M8 156H312"></path>
        <rect
          class="u-bar-chart__bar"
          data-u-series="1"
          data-u-value="12"
          data-u-label="Active: Q1"
          x="19.4"
          y="111.24"
          width="53.2"
          height="44.76"
        ></rect>
        <rect
          class="u-bar-chart__bar"
          data-u-series="1"
          data-u-value="15"
          data-u-label="Active: Q2"
          x="95.4"
          y="100.05"
          width="53.2"
          height="55.95"
        ></rect>
        <rect
          class="u-bar-chart__bar"
          data-u-series="1"
          data-u-value="11"
          data-u-label="Active: Q3"
          x="171.4"
          y="114.97"
          width="53.2"
          height="41.03"
        ></rect>
        <rect
          class="u-bar-chart__bar"
          data-u-series="1"
          data-u-value="18"
          data-u-label="Active: Q4"
          x="247.4"
          y="88.86"
          width="53.2"
          height="67.14"
        ></rect>
        <rect
          class="u-bar-chart__bar"
          data-u-series="2"
          data-u-value="5"
          data-u-label="Pending: Q1"
          x="19.4"
          y="92.59"
          width="53.2"
          height="18.65"
        ></rect>
        <rect
          class="u-bar-chart__bar"
          data-u-series="2"
          data-u-value="7"
          data-u-label="Pending: Q2"
          x="95.4"
          y="73.95"
          width="53.2"
          height="26.11"
        ></rect>
        <rect
          class="u-bar-chart__bar"
          data-u-series="2"
          data-u-value="6"
          data-u-label="Pending: Q3"
          x="171.4"
          y="92.59"
          width="53.2"
          height="22.38"
        ></rect>
        <rect
          class="u-bar-chart__bar"
          data-u-series="2"
          data-u-value="9"
          data-u-label="Pending: Q4"
          x="247.4"
          y="55.3"
          width="53.2"
          height="33.57"
        ></rect>
        <rect
          class="u-bar-chart__bar"
          data-u-series="3"
          data-u-value="8"
          data-u-label="Closed: Q1"
          x="19.4"
          y="62.76"
          width="53.2"
          height="29.84"
        ></rect>
        <rect
          class="u-bar-chart__bar"
          data-u-series="3"
          data-u-value="9"
          data-u-label="Closed: Q2"
          x="95.4"
          y="40.38"
          width="53.2"
          height="33.57"
        ></rect>
        <rect
          class="u-bar-chart__bar"
          data-u-series="3"
          data-u-value="12"
          data-u-label="Closed: Q3"
          x="171.4"
          y="47.84"
          width="53.2"
          height="44.76"
        ></rect>
        <rect
          class="u-bar-chart__bar"
          data-u-series="3"
          data-u-value="10"
          data-u-label="Closed: Q4"
          x="247.4"
          y="18"
          width="53.2"
          height="37.3"
        ></rect>
      </svg>
      <text class="u-bar-chart__label" x="14.37%" y="86.67%">Q1</text>
      <text class="u-bar-chart__label" x="38.13%" y="86.67%">Q2</text>
      <text class="u-bar-chart__label" x="61.88%" y="86.67%">Q3</text>
      <text class="u-bar-chart__label" x="85.63%" y="86.67%">Q4</text>
      <text class="u-bar-chart__value" x="14.37%" y="34.87%" data-u-states="25">25</text>
      <text class="u-bar-chart__value" x="38.13%" y="22.43%" data-u-states="31">31</text>
      <text class="u-bar-chart__value" x="61.88%" y="26.58%" data-u-states="29">29</text>
      <text class="u-bar-chart__value" x="85.63%" y="10%" data-u-states="37">37</text>
    </svg>
    <ul class="u-legend">
      <li><span class="u-legend__swatch" data-u-series="1"></span>Active</li>
      <li><span class="u-legend__swatch" data-u-series="2"></span>Pending</li>
      <li><span class="u-legend__swatch" data-u-series="3"></span>Closed</li>
    </ul>
    <figcaption class="u-hint">
      Listings by quarter, stacked by status. Each stack is labeled with its total.
    </figcaption>
  </figure>
  <figure class="u-stack">
    <svg
      class="u-sparkline u-sparkline--plot"
      role="img"
      aria-label="Visits and inquiries by month: Jan Visits 120, Inquiries 30; Feb Visits 150, Inquiries 42; Mar Visits 135, Inquiries 38; Apr Visits 180, Inquiries 55; May Visits 210, Inquiries 61; Jun Visits 190, Inquiries 52"
      data-u-domain="0 210"
      data-u-range="18 156"
    >
      <svg viewBox="0 0 320 180">
        <path class="u-sparkline__axis" d="M8 156H312"></path>
        <path
          class="u-sparkline__line"
          data-u-series="1"
          d="M8 77.14L68.8 57.43L129.6 67.29L190.4 37.71L251.2 18L312 31.14"
        ></path>
        <circle
          class="u-sparkline__point"
          data-u-series="1"
          data-u-value="120"
          data-u-label="Visits: Jan"
          cx="8"
          cy="77.14"
          r="3"
        ></circle>
        <circle
          class="u-sparkline__point"
          data-u-series="1"
          data-u-value="150"
          data-u-label="Visits: Feb"
          cx="68.8"
          cy="57.43"
          r="3"
        ></circle>
        <circle
          class="u-sparkline__point"
          data-u-series="1"
          data-u-value="135"
          data-u-label="Visits: Mar"
          cx="129.6"
          cy="67.29"
          r="3"
        ></circle>
        <circle
          class="u-sparkline__point"
          data-u-series="1"
          data-u-value="180"
          data-u-label="Visits: Apr"
          cx="190.4"
          cy="37.71"
          r="3"
        ></circle>
        <circle
          class="u-sparkline__point"
          data-u-series="1"
          data-u-value="210"
          data-u-label="Visits: May"
          cx="251.2"
          cy="18"
          r="3"
        ></circle>
        <circle
          class="u-sparkline__point"
          data-u-series="1"
          data-u-value="190"
          data-u-label="Visits: Jun"
          cx="312"
          cy="31.14"
          r="3"
        ></circle>
        <path
          class="u-sparkline__line"
          data-u-series="2"
          d="M8 136.29L68.8 128.4L129.6 131.03L190.4 119.86L251.2 115.91L312 121.83"
        ></path>
        <circle
          class="u-sparkline__point"
          data-u-series="2"
          data-u-value="30"
          data-u-label="Inquiries: Jan"
          cx="8"
          cy="136.29"
          r="3"
        ></circle>
        <circle
          class="u-sparkline__point"
          data-u-series="2"
          data-u-value="42"
          data-u-label="Inquiries: Feb"
          cx="68.8"
          cy="128.4"
          r="3"
        ></circle>
        <circle
          class="u-sparkline__point"
          data-u-series="2"
          data-u-value="38"
          data-u-label="Inquiries: Mar"
          cx="129.6"
          cy="131.03"
          r="3"
        ></circle>
        <circle
          class="u-sparkline__point"
          data-u-series="2"
          data-u-value="55"
          data-u-label="Inquiries: Apr"
          cx="190.4"
          cy="119.86"
          r="3"
        ></circle>
        <circle
          class="u-sparkline__point"
          data-u-series="2"
          data-u-value="61"
          data-u-label="Inquiries: May"
          cx="251.2"
          cy="115.91"
          r="3"
        ></circle>
        <circle
          class="u-sparkline__point"
          data-u-series="2"
          data-u-value="52"
          data-u-label="Inquiries: Jun"
          cx="312"
          cy="121.83"
          r="3"
        ></circle>
      </svg>
      <text class="u-sparkline__label" x="2.5%" y="86.67%">Jan</text>
      <text class="u-sparkline__label" x="21.5%" y="86.67%" data-u-min="12">Feb</text>
      <text class="u-sparkline__label" x="40.5%" y="86.67%">Mar</text>
      <text class="u-sparkline__label" x="59.5%" y="86.67%" data-u-min="12">Apr</text>
      <text class="u-sparkline__label" x="78.5%" y="86.67%" data-u-min="12">May</text>
      <text class="u-sparkline__label" x="97.5%" y="86.67%">Jun</text>
      <text class="u-sparkline__value" x="2.5%" y="42.86%" data-u-states="120">Low 120</text>
      <text class="u-sparkline__value" x="78.5%" y="10%" data-u-states="210">High 210</text>
      <text class="u-sparkline__value" x="97.5%" y="17.3%" data-u-states="190" data-u-min="20">190</text>
      <text class="u-sparkline__value" x="2.5%" y="75.72%" data-u-states="30">Low 30</text>
      <text class="u-sparkline__value" x="78.5%" y="64.39%" data-u-states="61">High 61</text>
      <text class="u-sparkline__value" x="97.5%" y="67.68%" data-u-states="52" data-u-min="16">52</text>
    </svg>
    <ul class="u-legend">
      <li><span class="u-legend__swatch" data-u-series="1"></span>Visits</li>
      <li><span class="u-legend__swatch" data-u-series="2"></span>Inquiries</li>
    </ul>
    <figcaption class="u-hint">Visits and inquiries by month. The vertical scale starts at zero.</figcaption>
  </figure>
  <figure class="u-stack">
    <p class="u-meta">52 views in week 11, up from 10 in week 1</p>
    <svg
      class="u-sparkline"
      role="img"
      aria-label="Weekly views: Week 1 Views 10; Week 2 Views 18; Week 3 Views 14; Week 4 Views 28; Week 5 Views 24; Week 6 Views 44; Week 7 Views 34; Week 8 Views 48; Week 9 Views 40; Week 10 Views 46; Week 11 Views 52"
      data-u-domain="10 52"
      data-u-range="22 46"
    >
      <svg viewBox="0 0 240 56">
        <path
          class="u-sparkline__line"
          data-u-series="1"
          d="M20 46L40 41.43L60 43.71L80 35.71L100 38L120 26.57L140 32.29L160 24.29L180 28.86L200 25.43L220 22"
        ></path>
        <circle
          class="u-sparkline__point"
          data-u-series="1"
          data-u-value="10"
          data-u-label="Views: Week 1"
          cx="20"
          cy="46"
          r="3"
        ></circle>
        <circle
          class="u-sparkline__point"
          data-u-series="1"
          data-u-value="52"
          data-u-label="Views: Week 11"
          cx="220"
          cy="22"
          r="3"
        ></circle>
      </svg>
      <text class="u-sparkline__value" x="8.33%" y="82.14%" data-u-states="10">Low 10</text>
      <text class="u-sparkline__value" x="91.67%" y="39.29%" data-u-states="52">High 52</text>
    </svg>
    <figcaption class="u-hint">
      Weekly views. The first, last, highest and lowest points are labeled.
    </figcaption>
  </figure>
</div>
```
