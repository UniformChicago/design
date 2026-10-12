# Uniform Design agent contract

Package version: 0.3.3. Schema: 1.0.0.

Read catalog.json for machine-readable contracts and exact markup. These are preview contracts.

- Use semantic --u-* variables and documented u-* classes.
- Use the native element that supplies the required semantics.
- Use textContent for user-controlled values.
- Do not assume a preview component is certified or stable.
- Keep application policy and server authorization out of the design package.
- Pages follow the device's light or dark setting; set data-u-theme to force a mode for an element and everything inside it.
- Status uses a meaning role (success, warning, danger, info) with its u-status marker and words, never color alone.

## activity: Activity timeline

Display a sequence of labeled events.

Maturity: preview. States: populated, empty.

- Use real timestamps in applications and distinguish them from due dates.

Dependencies: design.css.

Customization: Event labels, Descriptions, Times.

Limitations: Events appear in the order the markup gives them; the kit does not sort, group or page them. Timestamps are text you supply; the kit does not format or localize them.

```html
<h3 class="u-section-heading">Timelines</h3>
<ol class="u-activity">
  <li>
    <strong>Event completed</strong>
    <p>Uploaded the necessary forms</p>
    <small>Today, 9:00 AM</small>
  </li>
  <li>
    <strong>Event started</strong>
    <p>Initial processing</p>
    <small>Yesterday</small>
  </li>
</ol>

<h3 class="u-section-heading">Task Lists</h3>
<ul class="u-task-list">
  <li>
    <div>
      <strong>Complete application</strong>
      <p class="u-hint">Required before next steps</p>
    </div>
    <span class="u-tag u-tag--ok">Done</span>
  </li>
  <li>
    <div>
      <strong>Sign agreements</strong>
      <p class="u-hint">Awaiting signature</p>
    </div>
    <span class="u-tag u-tag--warn">Pending</span>
  </li>
</ul>
```

## button: Actions

Trigger an action or navigate using a correctly typed element.

Maturity: preview. States: default, quiet, disabled, busy, danger.

- Use a button for actions and an anchor for navigation.
- Set type=button outside submission actions.
- Keep a visible label or accessible name; explain disabled actions.
- Busy: keep the button focusable with aria-busy="true" and aria-disabled="true" (not the disabled attribute), ignore repeat activations while busy, and explain the state in a nearby role=status element.

Dependencies: design.css.

Customization: Labels, Documented variants, Adjacent layout.

Limitations: CSS styles the busy state but cannot stop repeat activations; ignore them in script, as UniformInteractions does for multi-step forms.

```html
<a class="u-button" href="#buttons">Primary action</a>
<button class="u-button u-button--quiet" type="button">Quiet action</button>
```

## charts: Charts

Bar, stacked bar, line and sparkline charts drawn from data as SVG, with a legend and a text alternative.

Maturity: preview. States: default, empty.

- Draw from data with charts.js: UniformCharts.draw(element, { type, title, labels, series }) for live data, or UniformCharts.render(spec) to write static SVG at build time. The rendered markup works without JavaScript.
- Types are bar, stacked and line; add spark: true to a line for a compact sparkline with its first, last, highest and lowest points labeled. Up to three series (a fourth throws a RangeError rather than reusing a color); bars start at zero and take no negative values.
- The chart declares its scale in data-u-domain and data-u-range, and every value text carries data-u-states, the number it states. The lint (lintDesign, rule chart-honesty) checks these and nothing else: every rect and circle carries a numeric data-u-value inside the domain; each bar is as tall as its value, starts at zero and ends where its value puts it (a stacked bar on the sum of the segments below it); each point is at the y its value gives; every line vertex lies inside the plot and each point sits on a vertex of its own line; each value text states the value of the mark under it (a stack's total) and its digits read as that number to within one unit of the last digit. It does not check axis labels, colors, legends or the text alternative.
- Marks are scaled with the chart; text is drawn outside the scaled plot, so labels and values stay at the label type size at every width. Numbers are truncated to the digits shown, never rounded up, so a compact label reads 1.9K for 1,999.
- The svg is role img with an aria-label that states every value. Give each chart a visible caption that names the unit and the period.
- Label series with a legend; color is never the only cue. Series colors are tokens, never status colors; to change them set --u-series-1 to --u-series-3 on the chart and on its legend.
- Format numbers with the spec format option (Intl.NumberFormat options); the locale comes from the nearest lang attribute. Override the built-in words with the strings option.

Dependencies: design.css, widgets.css, charts.js (only to draw from live data).

Customization: Data, Labels, Number format, --u-series-1, --u-series-2, --u-series-3, --u-chart-width.

Limitations: At most three series (more throws a RangeError) and about a dozen categories; stacked bars label the total, not each segment. Hover details and zoom are not provided; every value is in the aria-label.

```html
<div class="u-stack">
  <figure class="u-stack">
    <svg
      class="u-bar-chart"
      role="img"
      aria-label="Monthly sample revenue, thousands of dollars: Jan Revenue 40; Feb Revenue 75; Mar Revenue 55; Apr Revenue 90; May Revenue 60; Jun Revenue 50"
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
      <text class="u-bar-chart__label" x="26.25%" y="86.67%">Feb</text>
      <text class="u-bar-chart__label" x="42.08%" y="86.67%">Mar</text>
      <text class="u-bar-chart__label" x="57.92%" y="86.67%">Apr</text>
      <text class="u-bar-chart__label" x="73.75%" y="86.67%">May</text>
      <text class="u-bar-chart__label" x="89.58%" y="86.67%">Jun</text>
      <text class="u-bar-chart__value" x="10.42%" y="52.59%" data-u-states="40">40</text>
      <text class="u-bar-chart__value" x="26.25%" y="22.78%" data-u-states="75">75</text>
      <text class="u-bar-chart__value" x="42.08%" y="39.82%" data-u-states="55">55</text>
      <text class="u-bar-chart__value" x="57.92%" y="10%" data-u-states="90">90</text>
      <text class="u-bar-chart__value" x="73.75%" y="35.56%" data-u-states="60">60</text>
      <text class="u-bar-chart__value" x="89.58%" y="44.07%" data-u-states="50">50</text>
    </svg>
    <figcaption class="u-hint">Sample revenue by month, thousands of dollars. Bars start at zero.</figcaption>
  </figure>
  <figure class="u-stack">
    <svg
      class="u-bar-chart u-bar-chart--stacked"
      role="img"
      aria-label="Sample listings by quarter: Q1 Active 12, Pending 5, Closed 8; Q2 Active 15, Pending 7, Closed 9; Q3 Active 11, Pending 6, Closed 12; Q4 Active 18, Pending 9, Closed 10"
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
      Sample listings by quarter, stacked by status. Each stack is labeled with its total.
    </figcaption>
  </figure>
  <figure class="u-stack">
    <svg
      class="u-sparkline u-sparkline--plot"
      role="img"
      aria-label="Sample visits and inquiries by month: Jan Visits 120, Inquiries 30; Feb Visits 150, Inquiries 42; Mar Visits 135, Inquiries 38; Apr Visits 180, Inquiries 55; May Visits 210, Inquiries 61; Jun Visits 190, Inquiries 52"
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
      <text class="u-sparkline__label" x="21.5%" y="86.67%">Feb</text>
      <text class="u-sparkline__label" x="40.5%" y="86.67%">Mar</text>
      <text class="u-sparkline__label" x="59.5%" y="86.67%">Apr</text>
      <text class="u-sparkline__label" x="78.5%" y="86.67%">May</text>
      <text class="u-sparkline__label" x="97.5%" y="86.67%">Jun</text>
      <text class="u-sparkline__value" x="2.5%" y="42.86%" data-u-states="120">Low 120</text>
      <text class="u-sparkline__value" x="78.5%" y="10%" data-u-states="210">High 210</text>
      <text class="u-sparkline__value" x="97.5%" y="17.3%" data-u-states="190">190</text>
      <text class="u-sparkline__value" x="2.5%" y="75.72%" data-u-states="30">Low 30</text>
      <text class="u-sparkline__value" x="78.5%" y="64.39%" data-u-states="61">High 61</text>
      <text class="u-sparkline__value" x="97.5%" y="67.68%" data-u-states="52">52</text>
    </svg>
    <ul class="u-legend">
      <li><span class="u-legend__swatch" data-u-series="1"></span>Visits</li>
      <li><span class="u-legend__swatch" data-u-series="2"></span>Inquiries</li>
    </ul>
    <figcaption class="u-hint">
      Sample visits and inquiries by month. The vertical scale starts at zero.
    </figcaption>
  </figure>
  <figure class="u-stack">
    <p class="u-meta">52 views in week 11, up from 10 in week 1</p>
    <svg
      class="u-sparkline"
      role="img"
      aria-label="Sample weekly views: Week 1 Views 10; Week 2 Views 18; Week 3 Views 14; Week 4 Views 28; Week 5 Views 24; Week 6 Views 44; Week 7 Views 34; Week 8 Views 48; Week 9 Views 40; Week 10 Views 46; Week 11 Views 52"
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
      Sample weekly views. The first, last, highest and lowest points are labeled.
    </figcaption>
  </figure>
</div>
```

## context-menu: Context menu

Offer contextual actions through a native popover.

Maturity: preview. States: closed, open, disabled.

- Load widgets.css and context-menu.js; call UniformContextMenu.mount(root).
- Use named buttons with menuitem roles and data-u-context-action. Handle uniform:context-action on the trigger.
- Provide a visible opener and equivalent ordinary actions. Browser context menus remain available outside opted-in controls.
- A touch or pen press held for 500 ms opens the menu while the finger is still down; moving more than 10 px or lifting first cancels it. Right-click, the ContextMenu key, Shift+F10 and the visible opener keep working.

Dependencies: design.css, widgets.css, context-menu.js.

Customization: Actions, Labels.

Limitations: Browser and assistive-technology verification pending.

```html
<button type="button" class="u-button" data-u-context-menu="example-context" data-u-context-open>Open actions</button>
<div id="example-context" class="u-context-menu" popover="manual" role="menu" aria-label="Example actions">
  <button type="button" role="menuitem" tabindex="-1" data-u-context-action="review">Review sample</button>
  <button type="button" role="menuitem" tabindex="-1" disabled>Unavailable action</button>
</div>
<p class="u-hint">Right-click the button, use Shift+F10, or open its actions directly.</p>
<p class="u-hint" id="example-context-status" role="status">No action taken.</p>
```

## dialog: Confirmation dialog

Review a consequential action in a native modal dialog.

Maturity: preview. States: closed, open, cancelled, confirmed.

- Use showModal through the optional interaction controller.
- Provide aria-labelledby and an explicit cancel button.
- Initialize focus on the least destructive action.
- Modal kit dialogs lock page scroll while open and the page reserves its scrollbar gutter so locking never shifts layout. Menus, popovers and tooltips never lock. Mark another modal dialog with data-u-scroll-lock to opt it in.

Dependencies: design.css, interactions.js, UniformInteractions.mount(document).

Customization: Title, Description, Action labels.

Limitations: Opening a dialog calls showModal, so it needs UniformInteractions (or your own script); without scripts the dialog stays closed.

```html
<div class="u-stack">
  <div>
    <h3 class="u-section-heading">Review a sample action</h3>
    <p class="u-hint">Open a confirmation dialog. Cancel returns you to the preview; confirm updates its status.</p>
  </div>
  <div><button type="button" class="u-button" data-u-dialog-open="example-dialog">Review action</button></div>
  <p class="u-hint" id="example-dialog-status" role="status">No action taken.</p>
  <noscript><p class="u-hint">Enable JavaScript to try the confirmation.</p></noscript>
</div>
<dialog id="example-dialog" class="u-dialog" aria-labelledby="example-dialog-title" aria-describedby="example-dialog-description">
  <h3 id="example-dialog-title" class="u-section-heading">Confirm sample action</h3>
  <p id="example-dialog-description">This demonstrates a confirmation flow. No records will be changed.</p>
  <div class="u-actions">
    <button type="button" class="u-button u-button--quiet" data-u-dialog-close autofocus>Cancel</button>
    <button type="button" class="u-button" data-u-dialog-close="confirmed">Confirm</button>
  </div>
</dialog>
```

## empty: Empty state

Explain why a collection has no content and how to proceed.

Maturity: preview. States: initial, filtered-empty, error.

- Distinguish no data from no matching results and failed requests.
- For a failed request use u-empty--failure: say what failed and offer a retry action; the words carry the meaning, the danger color only supports them. Add role="alert" only when the failure appears after the user acted.

Dependencies: design.css.

Customization: Heading, Explanation, Action, Failure variant (u-empty--failure).

Limitations: The kit chooses no copy or action for you: the heading, explanation and action must say which situation applies (nothing yet, no matches, or a failed request). Retrying after a failed request is application code; the failure variant only presents the retry action.

```html
<div class="u-empty">
  <p class="u-heading">No records yet</p>
  <p>Upload a document to start.</p>
</div>

<div class="u-empty u-empty--failure">
  <p class="u-heading">Records could not be loaded</p>
  <p>The request did not finish. Check your connection and try again.</p>
  <button class="u-button" type="button">Try again</button>
</div>
```

## facts: Labeled facts

Display stable details including financial and property information.

Maturity: preview. States: known, unknown, not-applicable.

- Unknown and missing are not zero.
- Keep units and estimated values explicit.

Dependencies: design.css.

Customization: Labels, Values, Units.

Limitations: Values are shown as written; the kit does not convert units or currencies. Mark unknown and not-applicable values in the markup (UniformFormat supplies their text); an empty cell reads as missing, not zero.

```html
<dl class="u-facts">
  <dt>Category</dt>
  <dd>Agreement</dd>
  <dt>Size</dt>
  <dd>2.4 MB</dd>
</dl>
<dl class="u-facts u-facts--stacked">
  <dt>Name</dt>
  <dd>Jordan Rivera</dd>
  <dt>Service area</dt>
  <dd>Example City</dd>
</dl>
```

## feedback: Feedback

Explain an outcome or recovery action.

Maturity: preview. States: informational, error.

- Describe what happened and what the user can do next.
- Use live announcements for dynamic events only.

Dependencies: design.css.

Customization: Message, Recovery action.

Limitations: A callout is static: it cannot be dismissed and announces itself only if the application puts it in a live region.

```html
<p class="u-callout">Audit chain verified: 42 entries.</p>
<p class="u-callout u-callout--danger">Audit chain broken at entry 17.</p>
```

## field: Fields

Collect a labeled value with help and error feedback.

Maturity: preview. States: default, required, invalid, disabled, readonly.

- Associate a visible label with each control.
- Link help and error text through aria-describedby.
- Use aria-invalid=true only for an actual error.

Dependencies: design.css.

Customization: Label, Help text, Input type, Validation message.

Limitations: The kit styles invalid state and error text but does not validate values; validation is native or application code. Outside the multi-step form, focus is not moved to the first invalid field.

```html
<div class="u-field">
  <label for="ex-deal">Transaction</label>
  <input id="ex-deal" type="text" placeholder="e.g. 100 Example St" />
</div>
<div class="u-field">
  <label for="ex-category">Category</label>
  <span class="u-select">
    <select id="ex-category" aria-describedby="ex-category-hint">
      <option>agreement</option>
      <option>disclosure</option>
    </select>
  </span>
  <span class="u-hint" id="ex-category-hint">Uploads stay in your inbox until finalized.</span>
</div>
<div class="u-field">
  <label for="ex-file">File</label>
  <input id="ex-file" type="file" />
</div>
```

## file: Document selection

Inspect a locally selected document before application upload.

Maturity: preview. States: empty, selected, invalid.

- This controller validates metadata only, never file contents.
- Applications must validate and authorize files on the server.
- Announce selection and errors.

Dependencies: design.css, interactions.js, UniformInteractions.mount(document).

Customization: Label, Help.

Limitations: The controller checks only the first selected file, and accepts only PDF files of at most 5 MB; the browser-declared type is not proof of contents. It never uploads or reads file contents; the server must validate and authorize every file.

```html
<div class="u-field"><label for="example-file">Sample PDF</label><input id="example-file" type="file" accept="application/pdf,.pdf" data-u-file aria-describedby="example-file-status"><span id="example-file-status" role="status" class="u-hint">No file selected.</span></div>
```

## icon: Icon

Draw a Lucide or custom real estate glyph from the icon sprite in the current text color, at 16, 20 or 24.

Maturity: preview. States: decorative, labeled, status.

- Use an svg with <use href> to a symbol in icons.svg, served from your own origin. The ids are u-icon-<name>; a custom glyph also has u-icon-<name>-20 and u-icon-<name>-16, drawn for those sizes.
- An icon beside words is decorative: aria-hidden="true". An icon that stands alone, or whose catalog entry is abstract: true, needs a visible label or role="img" with an aria-label; the design lint flags an abstract icon without one.
- Status pictograms (status-success, status-warning, status-danger, status-info, status-neutral, review-needed, review-approved, review-rejected) pair a shape with a glyph, and the words beside them carry the meaning.

Dependencies: design.css, icons.svg.

Customization: Size (u-icon--16, u-icon--20, u-icon--24, or --u-icon-size), Stroke width of Lucide and status symbols (--u-icon-stroke, in 24-grid units), Color (the text color; data-u-status colors a status pictogram).

Limitations: Custom glyphs ship at 16, 20 and 24; Lucide and status symbols ship at 24 and are scaled with an adjusted stroke at 16 and 20. The sprite is fetched as a same-origin file; an svg <use> cannot reference a cross-origin sprite, so a CDN page copies icons.svg next to its own pages. An icon never proves anything: a check mark or the status-approved pictogram records a state someone set, not a verification or an authorization.

```html
<p class="u-cluster">
  <span class="u-cluster">
    <svg class="u-icon u-icon--16" aria-hidden="true"><use href="/design/icons.svg#u-icon-house" /></svg>
    <svg class="u-icon u-icon--20" aria-hidden="true"><use href="/design/icons.svg#u-icon-house" /></svg>
    <svg class="u-icon u-icon--24" aria-hidden="true"><use href="/design/icons.svg#u-icon-house" /></svg>
    Home
  </span>
  <span class="u-cluster">
    <svg class="u-icon u-icon--16" aria-hidden="true">
      <use href="/design/icons.svg#u-icon-listing-sold-16" />
    </svg>
    <svg class="u-icon u-icon--20" aria-hidden="true">
      <use href="/design/icons.svg#u-icon-listing-sold-20" />
    </svg>
    <svg class="u-icon u-icon--24" aria-hidden="true">
      <use href="/design/icons.svg#u-icon-listing-sold" />
    </svg>
    Sold
  </span>
</p>
<p class="u-cluster">
  <svg class="u-icon" role="img" aria-label="Homeowners association">
    <use href="/design/icons.svg#u-icon-hoa" />
  </svg>
  <span>
    <svg class="u-icon u-icon--20" data-u-status="danger" aria-hidden="true">
      <use href="/design/icons.svg#u-icon-status-danger" /></svg
    >Payment failed
  </span>
</p>
```

## identity: Person or firm

Summarize a person or organization and their relationship.

Maturity: preview. States: known, pending.

- Use placeholder identity data in fixtures.
- Show role and relationship explicitly.

Dependencies: design.css.

Customization: Name, Relationship, Avatar initials.

Limitations: Shows only the data it is given; it does not verify a person or organization or fetch photos.

```html
<div class="u-identity"><span class="u-avatar" aria-hidden="true">E</span><div><strong>Example contact</strong><p class="u-hint">Primary contact · Pending</p></div></div>
```

## navigation: Navigation

Locate the current view and expose destinations.

Maturity: preview. States: default, current.

- Use aria-current=page for the current route and aria-current=location for the current section.
- Use aria-pressed for buttons that select an in-page preview.

Dependencies: design.css.

Customization: Destinations, Labels.

Limitations: The current item is set in markup with aria-current; the kit does not read the URL. No dropdown or nested menu is included.

```html
<nav class="u-nav" aria-label="Example navigation">
  <a href="#navigation" aria-current="page"><span>Office</span></a>
  <a href="#navigation"><span>Records</span></a>
  <a href="#navigation"><span>Activity</span></a>
</nav>
```

## panel: Panel

Group related content into a readable surface.

Maturity: preview. States: default, accent.

- Provide a heading for meaningful sections.
- Avoid nested cards when a divider would suffice.

Dependencies: design.css.

Customization: Heading, Content, Accent variant.

Limitations: A static surface: it does not collapse, drag or resize.

```html
<div class="u-panel">
  <p class="u-heading">Panel</p>
  <p>A surface for grouped content.</p>
</div>
<div class="u-panel u-panel--accent">
  <p class="u-heading">Accent panel</p>
  <p>The accent edge marks the primary panel on a page.</p>
</div>
```

## progress: Progress

Show task completion without relying on color.

Maturity: preview. States: incomplete, complete, reduced-motion.

- Use accessible progress values and text.
- Respect reduced motion. For animated native progress, use optional UniformInteractions.setProgress(element, value); accessible values update immediately.
- Progress is not license approval.

Dependencies: design.css.

Customization: Label, Value, Maximum, Fill share of a custom bar (--u-progress, 0 to 1).

Limitations: Fill animation needs UniformInteractions.setProgress; without scripts the value changes without animation. Progress states the user's own task, never a decision or approval.

```html
<progress class="u-meter" aria-label="Example progress" value="40" max="100">40%</progress>
<div class="u-check" data-u-state="done">
  <span class="u-check__status" aria-hidden="true"></span>
  <span>
    <span class="u-check__title">Example document</span>
    <span class="u-check__detail">Done</span>
  </span>
</div>
<div class="u-check" data-u-state="progress">
  <span class="u-check__status" aria-hidden="true"></span>
  <span>
    <span class="u-check__title">Example step</span>
    <span class="u-check__detail">In progress</span>
  </span>
</div>
```

## property: Property facts

Present property information without assuming listing or map services.

Maturity: preview. States: known, partial.

- Use explicit units and missing-value labels.
- No geocoding or listing provider is included.
- Self-host dist/ at /design/ or change the sample image URL to your asset mount. Replace the illustrative photo for real listings.

Dependencies: design.css.

Customization: Facts, Address, Units.

Limitations: Shows the facts it is given; it does not look up, geocode or verify a listing. The sample photo URL assumes dist/ is served at /design/; point it at your own image mount.

```html
<article class="u-map-card">
  <figure class="u-carousel">
    <img
      src="/design/gallery/img/house_exterior.jpg"
      alt="Illustrative house exterior"
      loading="lazy"
      width="640"
      height="400"
    />
    <figcaption>AI-generated sample photo</figcaption>
  </figure>
  <div class="u-stack">
    <h3 class="u-section-heading">Courtyard house</h3>
    <strong>$425,000</strong>
    <p>3 beds · 2 baths · 1,800 sq ft</p>
    <p class="u-hint">Fictional property · Sample location</p>
  </div>
</article>
```

## select: Select

Choose one option using native keyboard and form behavior.

Maturity: preview. States: default, required, invalid, disabled.

- Wrap the select in u-select within u-field.
- Browser picker styling is progressive; unsupported browsers retain native menus.
- Searchable combobox behavior is not included.

Dependencies: design.css.

Customization: Label, Options, Required/disabled state.

Limitations: The styled picker needs appearance: base-select; other browsers show the native menu. No search, multi-select or asynchronous options.

```html
<div class="u-field"><label for="example-status">Status</label><span class="u-select"><select id="example-status"><option>Draft</option><option>Complete</option></select></span></div>
```

## slider: Slider

Choose a value in a range with a native range input.

Maturity: preview. States: default, focus, disabled.

- Use a native input type=range inside a labelled u-field.
- Show the chosen value as text next to the control when it matters.

Dependencies: design.css, widgets.css, interactions.js, UniformInteractions.mount(document).

Customization: Range limits, Step.

Limitations: The filled track needs interactions.js; without it the track shows a neutral fill.

```html
<div class="u-field">
  <label for="slider-demo">Estimated amount</label>
  <input type="range" id="slider-demo" class="u-slider" min="0" max="100" value="50" />
</div>
```

## status: Status

Communicate state with text, not color alone.

Maturity: preview. States: neutral, attention, complete.

- Do not infer verification or authorization from a status color.

Dependencies: design.css.

Customization: Text, Documented status variants.

Limitations: A static marker: it does not update itself, and its color or wording is not proof of verification or authorization.

```html
<span class="u-tag">Neutral</span>
<span class="u-tag u-tag--ok">Final</span>
<span class="u-tag u-tag--warn">Inbox</span>
```

## table: Data table

Display comparable records with column and row semantics.

Maturity: preview. States: populated, loading, empty, error, filtered-empty.

- Use headers with scope and a named keyboard-reachable scroll region.
- Optional collection controller supplies title search, status filtering and title sorting. Pagination remains application-owned.

Dependencies: design.css.

Customization: Columns, Cell content, Row actions.

Limitations: Pagination, column resizing and virtualization are not included; sorting and filtering by title need the optional collection controller. Large record sets should be paged by the application before they reach the table.

```html
<div class="u-table" tabindex="0" role="region" aria-label="Example registry">
  <table>
    <thead>
      <tr>
        <th scope="col">Name</th>
        <th scope="col">Role</th>
        <th scope="col">Status</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td>Jordan Rivera</td>
        <td>Example role</td>
        <td><span class="u-tag u-tag--ok">Active</span></td>
      </tr>
      <tr>
        <td>Sam Lee</td>
        <td>Example role</td>
        <td><span class="u-tag">Pending</span></td>
      </tr>
    </tbody>
  </table>
</div>
```

## viewer: Photo viewer

Full-screen photo viewer in a native modal dialog.

Maturity: preview. States: closed, open.

- Use a native dialog opened with data-u-dialog-open.
- Keep a visible close control and a caption for each photo.
- On phones the viewer is a sheet on CSS scroll snap with a visible grab handle and close control: the browser's own scroll physics drag, reverse and spring it back, and the script only opens, closes and places it. Photos keep the system long-press save and share menu.

Dependencies: design.css, widgets.css, interactions.js, UniformInteractions.mount(document).

Customization: Photos, Captions.

Limitations: Dismissing past the snap threshold closes the dialog with a short exit animation; real-device feel (momentum, rubber-banding) is verified by hand.

```html
<button type="button" class="u-button" data-u-dialog-open="photo-viewer" hidden>Open photos</button>
<dialog id="photo-viewer" class="u-viewer" aria-label="Photos">
  <div class="u-viewer__content">
    <button type="button" data-u-dialog-close class="u-viewer__close" aria-label="Close">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
        <path d="M18 6L6 18M6 6l12 12" />
      </svg>
    </button>
    <img
      src="/design/gallery/img/modern_interior.jpg"
      alt="Living room with large windows"
      width="640"
      height="400"
    />
    <div class="u-viewer__caption">Living room · AI-generated sample photo</div>
  </div>
</dialog>
```

## application-shell: Application Shell

Standard layout framework for Uniform web applications, including responsive navigation and workspace areas.

Maturity: preview. States: initial.

- Always use u-app as the top-level container.
- Mobile navigation uses a <details> element for the collapsible menu.
- Include both light and dark theme brand marks.

Dependencies: design.css.

Customization: Content, Navigation links.

Limitations: Theme toggle requires client-side JavaScript (e.g. theme.js) for logic.

```html
<div class="u-app">
  <aside class="u-app__nav" aria-label="Workflows">
    <a class="u-app__brand" href="#" aria-label="Uniform Design">
      <img
        class="u-app__brand-dark"
        src="../dist/svg/uniform-wordmark-on-dark.svg"
        width="136"
        height="30"
        alt="Uniform"
      />
      <img
        class="u-app__brand-light"
        src="../dist/svg/uniform-wordmark-color.svg"
        width="136"
        height="30"
        alt="Uniform"
      />
    </a>
    <nav class="u-nav u-app__desktop-nav" aria-label="Application navigation">
      <a href="#" aria-current="page"><span>Dashboard</span></a>
      <a href="#"><span>Listings</span></a>
    </nav>
    <details class="u-app__mobile-nav">
      <summary aria-label="Menu">
        <svg
          viewBox="0 0 24 24"
          width="20"
          height="20"
          fill="none"
          stroke="currentColor"
          stroke-width="1.5"
          aria-hidden="true"
        >
          <path d="M4 6h16M4 12h16M4 18h16" />
        </svg>
        <span class="u-sr">Menu</span>
      </summary>
      <nav class="u-nav" aria-label="Mobile navigation">
        <a href="#" aria-current="page"><span>Dashboard</span></a>
        <a href="#"><span>Listings</span></a>
      </nav>
    </details>
    <div class="u-app__utility">
      <span class="u-app__utility-label">Appearance</span>
      <button type="button" class="u-button u-button--quiet u-icon-button" aria-label="Switch theme">
        <svg
          viewBox="0 0 24 24"
          width="20"
          height="20"
          fill="none"
          stroke="currentColor"
          stroke-width="1.5"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" />
        </svg>
      </button>
    </div>
  </aside>
  <main class="u-workspace">
    <header class="u-page-header">
      <div>
        <h1 class="u-page-title">Dashboard<span class="u-dot" aria-hidden="true"></span></h1>
      </div>
    </header>
    <div class="u-stack">
      <p>Workspace content goes here.</p>
    </div>
  </main>
</div>
```

## calculator: Payment calculator

Estimate a monthly payment from price, down payment, rate and term, with a table of every part and the assumption behind it.

Maturity: preview. States: default, adjusted, invalid, incomplete.

- Label every assumption as an input and show its value next to the result.
- Use application-owned rates; the fixture values are examples the adopter replaces.
- Numeric fields are text inputs with inputmode; they are parsed with the page locale and never reformatted while invalid.
- Show an error beside its field with aria-invalid and a described-by message, never as a live region.
- A part that does not apply (property tax and insurance switched off, no mortgage insurance at 20% down or more) reads Not applicable, with the reason in the assumption column; it is never shown as $0.
- An invalid field leaves the parts that do not depend on it as they are. The parts that do, and the total, read Unknown (a dash with the word for assistive technology) until the field is fixed; the assumption of every field that parsed stays.
- Load format.js, then calculator.js. Elements with data-u-calculator connect themselves; UniformCalculator.connect(root, { locale, strings }) connects one by hand. Override script text with window.UniformCalculatorStrings or the strings option.

Dependencies: design.css, widgets.css, format.js, calculator.js, strings.js (only to add languages).

Customization: Inputs, Assumptions, Currency (data-u-currency), Strings.

Limitations: Fixture values for tax, insurance and mortgage insurance are examples, not quotes. Mortgage insurance applies below a 20% down payment; real programs differ.

```html
<div class="u-page-header">
  <div>
    <span class="u-tag">Pattern · components</span>
    <h1 class="u-page-title">Financial calculator<span class="u-dot" aria-hidden="true"></span></h1>
    <p class="u-lede">Interactive estimation for monthly costs, with every assumption shown.</p>
  </div>
</div>
<section data-u-calculator data-u-currency="USD" aria-label="Sample calculator">
  <div class="u-columns">
    <div class="u-stack">
      <section class="u-panel u-panel--accent">
        <h2 class="u-section-heading">Estimate your payments</h2>
        <p class="u-hint">
          Adjust the variables to explore an illustrative monthly payment. Estimate only, not an offer of
          credit.
        </p>

        <div class="u-field">
          <label for="calc-price">Home price</label>
          <div class="u-calculator__input">
            <span class="u-calculator__prefix" data-u-currency-symbol aria-hidden="true">$</span>
            <input
              type="text"
              inputmode="numeric"
              autocomplete="off"
              spellcheck="false"
              id="calc-price"
              value="450,000"
              data-u-value="450000"
              aria-describedby="calc-price-error"
              class="u-calculator__control"
            />
          </div>
          <span class="u-field__error" id="calc-price-error" hidden></span>
        </div>

        <div class="u-field">
          <div class="u-calculator__label-row">
            <label for="calc-down">Down payment</label>
            <span class="u-hint" id="calc-down-percent">20% ($90,000)</span>
          </div>
          <input type="range" class="u-slider" id="calc-down" min="0" max="100" value="20" step="1" />
        </div>

        <div class="u-form-grid">
          <div class="u-field">
            <label for="calc-term">Loan program</label>
            <span class="u-select">
              <select id="calc-term">
                <option value="30">30-year fixed</option>
                <option value="15">15-year fixed</option>
                <option value="5">5 years</option>
              </select>
            </span>
          </div>
          <div class="u-field">
            <label for="calc-rate">Interest rate (% per year)</label>
            <input
              type="text"
              inputmode="decimal"
              autocomplete="off"
              spellcheck="false"
              id="calc-rate"
              value="6.5"
              data-u-value="6.5"
              aria-describedby="calc-rate-error"
            />
            <span class="u-field__error" id="calc-rate-error" hidden></span>
          </div>
        </div>

        <div class="u-field">
          <label for="calc-hoa-input">Monthly HOA fees</label>
          <input
            type="text"
            inputmode="numeric"
            autocomplete="off"
            spellcheck="false"
            id="calc-hoa-input"
            value="250"
            data-u-value="250"
            aria-describedby="calc-hoa-input-error"
          />
          <span class="u-field__error" id="calc-hoa-input-error" hidden></span>
        </div>
      </section>

      <section class="u-panel">
        <h3 class="u-section-heading">Assumptions</h3>
        <p class="u-hint">
          These are example values for demonstration, not quotes. Replace them with figures from your own
          sources.
        </p>
        <div class="u-form-grid">
          <div class="u-field">
            <label for="calc-tax-rate">Property tax rate (% of price per year)</label>
            <input
              type="text"
              inputmode="decimal"
              autocomplete="off"
              spellcheck="false"
              id="calc-tax-rate"
              value="1.2"
              data-u-value="1.2"
              aria-describedby="calc-tax-rate-error"
            />
            <span class="u-field__error" id="calc-tax-rate-error" hidden></span>
          </div>
          <div class="u-field">
            <label for="calc-insurance">Home insurance per year</label>
            <input
              type="text"
              inputmode="numeric"
              autocomplete="off"
              spellcheck="false"
              id="calc-insurance"
              value="1,000"
              data-u-value="1000"
              aria-describedby="calc-insurance-error"
            />
            <span class="u-field__error" id="calc-insurance-error" hidden></span>
          </div>
        </div>
        <div class="u-field">
          <label for="calc-pmi-rate">Mortgage insurance rate (% of loan per year)</label>
          <input
            type="text"
            inputmode="decimal"
            autocomplete="off"
            spellcheck="false"
            id="calc-pmi-rate"
            value="0.5"
            data-u-value="0.5"
            aria-describedby="calc-pmi-rate-hint calc-pmi-rate-error"
          />
          <span class="u-hint" id="calc-pmi-rate-hint">Applied only when the down payment is under 20%.</span>
          <span class="u-field__error" id="calc-pmi-rate-error" hidden></span>
        </div>
        <label class="u-choice u-calculator__choice">
          <input type="checkbox" id="calc-taxes" checked />
          Include property tax and home insurance
        </label>
      </section>
    </div>

    <div class="u-stack">
      <section class="u-panel">
        <h3 class="u-section-heading">Payment breakdown</h3>
        <p class="u-hint">
          Estimated monthly total: <strong id="calc-payment" class="u-calculator__total">$3,058</strong>
        </p>

        <div class="u-calculator__breakdown">
          <div class="u-table" tabindex="0" role="region" aria-label="Monthly payment breakdown">
            <table>
              <thead>
                <tr>
                  <th scope="col">Part</th>
                  <th scope="col" class="u-calculator__amount">Per month</th>
                  <th scope="col">Assumption (example values)</th>
                </tr>
              </thead>
              <tbody>
                <tr data-u-part="pi">
                  <th scope="row">Principal &amp; interest</th>
                  <td class="u-calculator__amount" data-u-cell="amount" id="calc-principal">$2,275</td>
                  <td data-u-cell="assumption">6.5% over 30 years, $360,000 borrowed</td>
                </tr>
                <tr data-u-part="tax">
                  <th scope="row">Property tax</th>
                  <td class="u-calculator__amount" data-u-cell="amount" id="calc-taxes-val">$450</td>
                  <td data-u-cell="assumption">1.2% of the home price per year</td>
                </tr>
                <tr data-u-part="insurance">
                  <th scope="row">Home insurance</th>
                  <td class="u-calculator__amount" data-u-cell="amount">$83</td>
                  <td data-u-cell="assumption">$1,000 per year</td>
                </tr>
                <tr data-u-part="pmi" data-u-state="excluded">
                  <th scope="row">Mortgage insurance</th>
                  <td class="u-calculator__amount" data-u-cell="amount">Not applicable</td>
                  <td data-u-cell="assumption">Not applied, because the down payment is 20% or more</td>
                </tr>
                <tr data-u-part="hoa">
                  <th scope="row">HOA fees</th>
                  <td class="u-calculator__amount" data-u-cell="amount" id="calc-hoa">$250</td>
                  <td data-u-cell="assumption">$250 per month, as entered</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  </div>
</section>
```

## component-states: Component state fixtures

State examples are fixtures; only labeled interactions perform local actions.

Maturity: preview. States: invalid, disabled, readonly, busy, empty, error, confirmation.

- State examples are fixtures; only labeled interactions perform local actions.
- Replace fixture copy and persistence with application-owned data and policy.
- The busy button uses aria-busy and aria-disabled so it keeps focus; a nearby status explains the wait.

Dependencies: design.css.

Customization: Content, Data bindings, Composition using documented components.

Limitations: Fixture controllers are examples; application backend, authorization and regulatory rules are not supplied.

```html
<div class="u-page-header">
  <div>
    <span class="u-tag">Preview · state fixtures</span>
    <h1 class="u-page-title">Small details, complete states<span class="u-dot" aria-hidden="true"></span></h1>
    <p class="u-lede">Reference implementations for forms, feedback, collections and review.</p>
  </div>
</div>
<div class="u-stack">
  <section class="u-panel">
    <h2 class="u-section-heading">Actions</h2>
    <div class="u-actions">
      <button type="button" class="u-button">Primary action</button
      ><button type="button" class="u-button u-button--quiet">Secondary action</button
      ><button type="button" class="u-button u-button--danger" data-u-dialog-open="confirm-example">
        Remove sample</button
      ><button type="button" class="u-button" disabled>Unavailable</button
      ><button
        type="button"
        class="u-button"
        aria-disabled="true"
        aria-busy="true"
        aria-describedby="saving-status"
      >
        Saving…
      </button>
    </div>
    <p class="u-hint" id="saving-status" role="status">
      Saving your changes. The busy button keeps focus and ignores repeat presses until the save finishes.
    </p>
    <p class="u-hint">Disabled controls need a nearby explanation.</p>
  </section>
  <section class="u-panel">
    <h2 class="u-section-heading">Fields &amp; selection</h2>
    <div class="u-form-grid">
      <div class="u-field">
        <label for="state-name">Record title</label
        ><input id="state-name" placeholder="Enter a title" aria-describedby="state-help" /><span
          id="state-help"
          class="u-hint"
          >Use a short, descriptive title.</span
        >
      </div>
      <div class="u-field">
        <label for="state-invalid">Required category</label
        ><input id="state-invalid" required aria-invalid="true" aria-describedby="state-error" /><span
          class="u-field__error"
          id="state-error"
          >Choose a category before continuing.</span
        >
      </div>
      <div class="u-field">
        <label for="state-readonly">Reference (read only)</label
        ><input id="state-readonly" value="Sample reference" readonly />
      </div>
      <div class="u-field">
        <label for="state-disabled">Assignment (unavailable)</label
        ><input
          id="state-disabled"
          disabled
          value="Not available in this example"
          aria-describedby="state-disabled-help"
        /><span id="state-disabled-help" class="u-hint">Choose a firm before assigning this record.</span>
      </div>
      <div class="u-field">
        <label for="state-select">Record status</label
        ><span class="u-select"
          ><select id="state-select">
            <option>Draft</option>
            <option>In review</option>
            <option>Complete</option>
          </select></span
        >
      </div>
      <div class="u-field">
        <label for="state-date">Personal check-in</label
        ><input id="state-date" type="date" aria-describedby="date-help" /><span id="date-help" class="u-hint"
          >A personal reminder, not an official deadline.</span
        >
      </div>
    </div>
    <fieldset class="u-choice-group">
      <legend>Preferred view</legend>
      <label><input type="radio" name="view" checked /> Comfortable</label
      ><label><input type="radio" name="view" /> Compact</label>
    </fieldset>
    <label class="u-choice"><input type="checkbox" /> Include archived records</label>
  </section>
  <section class="u-panel">
    <h2 class="u-section-heading">Local document selection</h2>
    <div class="u-field">
      <label for="sample-file">Choose a sample PDF</label
      ><input
        id="sample-file"
        type="file"
        accept="application/pdf,.pdf"
        data-u-file
        aria-describedby="file-help file-status"
      /><span class="u-hint" id="file-help"
        >PDF only, up to 5 MiB. This example inspects metadata locally; it never uploads the file.</span
      ><span id="file-status" class="u-hint" role="status">No file selected.</span>
    </div>
  </section>
  <div class="u-columns">
    <section class="u-panel">
      <h2 class="u-section-heading">Collection states</h2>
      <div class="u-empty">
        <h3 class="u-section-heading">Nothing here yet</h3>
        <p>Add the first record when you are ready.</p>
      </div>
      <p class="u-hint" role="status" aria-busy="true">Loading records…</p>
      <div class="u-callout u-callout--danger">
        <strong>Records could not be loaded</strong>
        <p>Your existing records have not changed. Retry when your connection returns.</p>
      </div>
    </section>
    <section class="u-panel">
      <h2 class="u-section-heading">Status &amp; provenance</h2>
      <div class="u-actions">
        <span class="u-tag">Draft</span><span class="u-tag u-tag--warn">Needs review</span
        ><span class="u-tag u-tag--ok">Complete</span>
      </div>
      <dl class="u-facts u-facts--stacked">
        <dt>Source</dt>
        <dd>User-provided sample</dd>
        <dt>Verification</dt>
        <dd>Not independently verified</dd>
        <dt>Last checked</dt>
        <dd>Not checked</dd>
      </dl>
      <p class="u-hint">Use text labels as well as color. Unknown values are not zero.</p>
    </section>
  </div>
  <section class="u-panel">
    <h2 class="u-section-heading">Review summary</h2>
    <dl class="u-facts">
      <dt>Record</dt>
      <dd>Sample document</dd>
      <dt>Requested change</dt>
      <dd>Confirm its category</dd>
      <dt>Outcome</dt>
      <dd>Pending review</dd>
    </dl>
    <p class="u-hint" id="dialog-result" role="status">No action taken.</p>
  </section>
</div>
<dialog
  class="u-dialog"
  id="confirm-example"
  aria-labelledby="dialog-heading"
  aria-describedby="dialog-description"
>
  <h2 class="u-section-heading" id="dialog-heading">Remove this sample?</h2>
  <p id="dialog-description">This is a local confirmation example. No record will be deleted.</p>
  <div class="u-actions">
    <button class="u-button u-button--quiet" type="button" data-u-dialog-close autofocus>Keep sample</button
    ><button class="u-button u-button--danger" type="button" data-u-dialog-close="confirmed">
      Confirm example
    </button>
  </div>
</dialog>
```

## map-list: Map and list

Keep property selection and filtering consistent between an accessible list and a map.

Maturity: preview. States: populated, selected, filtered, empty, location-unavailable, map-loading, map-unavailable, retry, clustered, cluster-members, shortlisted, both, list-only, map-only, gallery, compact-gallery.

- Keep records without coordinates in the list.
- The optional sample shortlist is held only for the mounted page lifetime. Expose its toggle with aria-pressed and announce changes; never imply saved server data.
- Clear selection when a filter removes the selected result.
- Provide keyboard access and a list alternative to map markers.
- Label fictional data and preserve provider attribution in any live integration.
- Hover and focus preview the counterpart without changing selection.
- Keep structured selection details available in both mobile views. Escape and Clear selection dismiss and restore focus to the visible initiating control.
- Loading and renderer failure must preserve the list, filters and selected record. Announce renderer status separately from result counts.
- Retry changes renderer state only; restore focus when the retry control is removed.
- Call UniformMapList.connect(root, options) once per root; destroy the returned connection before removing its DOM.
- Provide unique record ids matching data-u-record attributes; nullable [latitude, longitude] locations; text-only title and label.
- Omit provider to use OpenFreeMap. Override provider.style or provider.lightStyle/darkStyle and optionally provider.transformRequest for another service.
- Keep source attribution visible. Allow the chosen provider origins in CSP; never put secret server credentials in frontend configuration.
- Group overlapping markers by default; counts include only visible located records. Activation zooms into a group; identical coordinates or maximum zoom open keyboard-accessible member choices.
- Cluster selection indicators include a selected member; filtering recomputes groups and dismisses stale member choices.
- On phones the selection details are a sheet on CSS scroll snap with a visible grab handle and a visible Clear selection control. The browser's own scroll physics drag, reverse and spring it back; the script only places it and clears the selection once it settles dismissed. Mark the details data-u-scroll-lock so the expanded sheet locks page scroll.
- The phone sheet opens at a peek position and expands when dragged up; the script reports the position as data-u-state="peek" or "expanded" on .u-map__selection. Tapping the dimmed backdrop above the sheet, dragging it down, Escape or Clear selection dismisses it.
- While the phone sheet is open, everything outside it and its ancestors is made inert so Tab and taps stay in the sheet; elements that were already inert, and dialogs such as the photo viewer, are left as they were, and the page is restored exactly when the sheet closes. Put any live region that must keep announcing inside the sheet.
- Share and shortlist results appear beside the card the user acted on and are also announced through the status line.

Dependencies: design.css, maplibre-gl.css, map.css, maplibre.js, map-list.js, vendor/maplibre/maplibre-gl.mjs, vendor/maplibre/maplibre-gl-worker.mjs, widgets.css, context-menu.js.

Customization: Application-owned records, Renderer and tile service.

Limitations: Default OpenFreeMap basemap requests go to tiles.openfreemap.org; network access and WebGL are required. No backend, geocoder or live listings service is included. Only MapLibre-compatible styles work with the default adapter. Other renderer SDKs need an adapter; an explicit Leaflet option remains available. Screen-space clustering is intended for modest frontend collections; server-scale indexing and viewport queries are outside scope. Browser/CSP and actual provider rendering verification remain pending.

Integration:

```json
{
  "styles": [
    "design.css",
    "maplibre-gl.css",
    "map.css",
    "widgets.css"
  ],
  "scripts": [
    "maplibre.js",
    "map-list.js",
    "context-menu.js"
  ],
  "modules": [
    "vendor/maplibre/maplibre-gl.mjs"
  ],
  "workers": [
    "vendor/maplibre/maplibre-gl-worker.mjs"
  ],
  "global": "UniformMapList.connect",
  "options": {
    "maplibre": "import * as maplibre from the packaged vendor/maplibre/maplibre-gl.mjs module",
    "records": "Array<{id:string,title:string,label:string,location:[latitude,longitude]|null}>",
    "provider": "Optional {style: URL|StyleSpecification} or {lightStyle,darkStyle}; optional transformRequest for browser-safe request configuration. Default: OpenFreeMap.",
    "renderer": "Optional adapter implementing mount(root, options); default UniformMapLibre. Use UniformMap explicitly for the separately loaded Leaflet adapter.",
    "clustering": "Optional boolean, defaults to true. Screen-space overlap grouping; false shows individual markers."
  },
  "initialization": "maplibre.setWorkerUrl(new URL(\"./vendor/maplibre/maplibre-gl-worker.mjs\", import.meta.url).href); const connection = UniformMapList.connect(root, {maplibre, records});",
  "lifecycle": "connection.reload(); connection.destroy();",
  "csp": "script-src 'self'; style-src 'self'; worker-src 'self'; connect-src 'self' https://tiles.openfreemap.org; img-src 'self' blob: https://tiles.openfreemap.org",
  "notes": [
    "Serve over HTTP(S). Network map requests are enabled by the default provider.",
    "Leaflet alternative: load vendor/leaflet.js, leaflet.css and map.js, then pass renderer: UniformMap, leaflet: L and an abortable GeoJSON source function.",
    "Use unique HTML ids when composing multiple roots.",
    "Provider styles are trusted application configuration. Custom providers may require public API keys, attribution and additional CSP origins.",
    "Map libraries remain optional assets, separate from core design.css.",
    "Call UniformContextMenu.mount(root) for optional card actions. Gallery controls preserve selection and filters; settings change columns and card density."
  ]
}
```

```html
<div class="u-page-header">
  <div>
    <span class="u-tag">Pattern · property explorer</span>
    <h1 class="u-page-title">Map and list<span class="u-dot" aria-hidden="true"></span></h1>
    <p class="u-lede">Explore properties with linked map, results and details.</p>
  </div>
</div>
<section data-u-map-list aria-label="Sample property explorer">
  <div class="u-toolbar u-map__toolbar">
    <div class="u-field">
      <label for="property-kind">Property type</label
      ><span class="u-select"
        ><select id="property-kind" data-u-map-filter>
          <option value="all">All properties</option>
          <option>House</option>
          <option>Apartment</option>
          <option>Land</option>
        </select></span
      >
    </div>
    <button type="button" class="u-button u-button--quiet" data-u-map-clear>Clear filter</button>
    <div class="u-map__views" role="group" aria-label="View">
      <button type="button" class="u-button u-button--quiet" data-u-map-view="both" aria-pressed="true">
        Map and list
      </button>
      <button type="button" class="u-button u-button--quiet" data-u-map-view="list" aria-pressed="false">
        List only
      </button>
      <button type="button" class="u-button u-button--quiet" data-u-map-view="map" aria-pressed="false">
        Map only
      </button>
      <button type="button" class="u-button u-button--quiet" data-u-map-view="gallery" aria-pressed="false">
        Gallery
      </button>
    </div>
    <p class="u-hint" data-u-map-count role="status">5 properties · 4 on map</p>
  </div>
  <p class="u-sr" data-u-map-announcement role="status"></p>
  <details data-u-map-gallery-controls hidden>
    <summary>Gallery settings</summary>
    <div class="u-toolbar">
      <div class="u-field">
        <label for="gallery-columns">Columns</label
        ><span class="u-select"
          ><select id="gallery-columns" data-u-map-columns>
            <option value="auto">Automatic</option>
            <option value="2">Two</option>
            <option value="3">Three</option>
          </select></span
        >
      </div>
      <div class="u-field">
        <label for="gallery-density">Card style</label
        ><span class="u-select"
          ><select id="gallery-density" data-u-map-card-size>
            <option value="roomy">Photo cards</option>
            <option value="compact">Compact cards</option>
          </select></span
        >
      </div>
    </div>
  </details>
  <div class="u-map__layout" data-u-view="both">
    <div class="u-map__results" aria-label="Property results" data-u-columns="auto" data-u-card-size="roomy">
      <article
        class="u-map-card"
        data-u-record="courtyard"
        data-area="1,840 sq ft"
        data-description="Private courtyard, a flexible main-floor workspace and a detached two-car garage."
        data-review="Confirm roof age, garage condition and recent maintenance."
        data-lat="41.94"
        data-lng="-87.67"
        data-kind="House"
      >
        <figure class="u-carousel">
          <img src="/design/gallery/img/house_exterior.jpg" alt="" loading="lazy" />
          <figcaption>Exterior · AI-generated sample</figcaption>
        </figure>
        <span class="u-eyebrow">House</span>
        <h2 class="u-section-heading">Courtyard house</h2>
        <p>3 beds · 2 baths</p>
        <strong>$425,000</strong>
        <p class="u-hint">Sample location</p>
        <button
          type="button"
          class="u-map-card__select"
          data-u-select="courtyard"
          data-u-context-menu="property-context"
          aria-pressed="false"
        >
          <span class="u-sr">Select Courtyard house</span>
        </button>
        <button
          type="button"
          class="u-context-trigger"
          data-u-context-menu="property-context"
          data-u-context-open
          aria-label="Actions for Courtyard house"
        >
          <span aria-hidden="true">⋯</span>
        </button>
      </article>
      <article
        class="u-map-card"
        data-u-record="terrace"
        data-area="1,260 sq ft"
        data-description="A corner apartment with an open living area, a covered terrace and dedicated parking."
        data-review="Review association documents, monthly dues and rental restrictions."
        data-lat="41.9"
        data-lng="-87.64"
        data-kind="Apartment"
      >
        <figure class="u-carousel">
          <img src="/design/gallery/img/apartment_exterior.jpg" alt="" loading="lazy" />
          <figcaption>Exterior · AI-generated sample</figcaption>
        </figure>
        <span class="u-eyebrow">Apartment</span>
        <h2 class="u-section-heading">Terrace apartment</h2>
        <p>2 beds · 2 baths</p>
        <strong>$310,000</strong>
        <p class="u-hint">Sample location</p>
        <button
          type="button"
          class="u-map-card__select"
          data-u-select="terrace"
          data-u-context-menu="property-context"
          aria-pressed="false"
        >
          <span class="u-sr">Select Terrace apartment</span>
        </button>
        <button
          type="button"
          class="u-context-trigger"
          data-u-context-menu="property-context"
          data-u-context-open
          aria-label="Actions for Terrace apartment"
        >
          <span aria-hidden="true">⋯</span>
        </button>
      </article>
      <article
        class="u-map-card"
        data-u-record="garden"
        data-area="2,420 sq ft"
        data-description="Four bedrooms, a generous backyard and a separate lower-level living area."
        data-review="Confirm lower-level permits, drainage and mechanical service history."
        data-lat="41.86"
        data-lng="-87.68"
        data-kind="House"
      >
        <figure class="u-carousel">
          <img src="/design/gallery/img/house_exterior.jpg" alt="" loading="lazy" />
          <figcaption>Exterior · AI-generated sample</figcaption>
        </figure>
        <span class="u-eyebrow">House</span>
        <h2 class="u-section-heading">Garden house</h2>
        <p>4 beds · 3 baths</p>
        <strong>$560,000</strong>
        <p class="u-hint">Sample location</p>
        <button
          type="button"
          class="u-map-card__select"
          data-u-select="garden"
          data-u-context-menu="property-context"
          aria-pressed="false"
        >
          <span class="u-sr">Select Garden house</span>
        </button>
        <button
          type="button"
          class="u-context-trigger"
          data-u-context-menu="property-context"
          data-u-context-open
          aria-label="Actions for Garden house"
        >
          <span aria-hidden="true">⋯</span>
        </button>
      </article>
      <article
        class="u-map-card"
        data-u-record="courtyard-flat"
        data-area="980 sq ft"
        data-description="A compact two-bedroom layout near the courtyard house, with shared outdoor space."
        data-review="Review reserves, shared-space rules and recent building improvements."
        data-lat="41.9412"
        data-lng="-87.6685"
        data-kind="Apartment"
      >
        <figure class="u-carousel">
          <img src="/design/gallery/img/apartment_exterior.jpg" alt="" loading="lazy" />
          <figcaption>Exterior · AI-generated sample</figcaption>
        </figure>
        <span class="u-eyebrow">Apartment</span>
        <h2 class="u-section-heading">Courtyard flat</h2>
        <p>2 beds · 1 bath</p>
        <strong>$285,000</strong>
        <p class="u-hint">Nearby sample location · About 180 m from Courtyard house</p>
        <button
          type="button"
          class="u-map-card__select"
          data-u-select="courtyard-flat"
          data-u-context-menu="property-context"
          aria-pressed="false"
        >
          <span class="u-sr">Select Courtyard flat</span>
        </button>
        <button
          type="button"
          class="u-context-trigger"
          data-u-context-menu="property-context"
          data-u-context-open
          aria-label="Actions for Courtyard flat"
        >
          <span aria-hidden="true">⋯</span>
        </button>
      </article>
      <article
        class="u-map-card"
        data-u-record="studio"
        data-area="540 sq ft"
        data-description="An efficient studio with an independent kitchen and built-in storage."
        data-review="Request the location before planning a visit; review building documents."
        data-kind="Apartment"
      >
        <figure class="u-carousel">
          <img src="/design/gallery/img/apartment_exterior.jpg" alt="" loading="lazy" />
          <figcaption>Exterior · AI-generated sample</figcaption>
        </figure>
        <span class="u-eyebrow">Apartment</span>
        <h2 class="u-section-heading">Corner studio</h2>
        <p>Studio · 1 bath</p>
        <strong>$195,000</strong>
        <p class="u-hint" id="studio-location"><span class="u-tag u-tag--warn">Location unknown</span></p>
        <button
          type="button"
          class="u-map-card__select"
          data-u-select="studio"
          aria-pressed="false"
          aria-describedby="studio-location"
        >
          <span class="u-sr">Select Corner studio</span>
        </button>
        <button
          type="button"
          class="u-context-trigger"
          data-u-context-menu="property-context"
          data-u-context-open
          aria-label="Actions for Corner studio"
        >
          <span aria-hidden="true">⋯</span>
        </button>
      </article>
      <div class="u-empty" data-u-map-empty hidden>
        <h2 class="u-section-heading">No matching properties</h2>
        <p>Choose another property type or clear the filter.</p>
      </div>
    </div>
    <div class="u-map__surface" aria-busy="false">
      <div class="u-map-state" data-u-map-notice hidden>
        <div class="u-map-state__art" aria-hidden="true">
          <svg viewBox="0 0 640 520" preserveAspectRatio="xMidYMid slice">
            <path
              class="u-map-state__block"
              d="M40 35h130v115H40zM200 35h150v115H200zM40 180h130v130H40zM200 180h150v130H200zM380 35h90v275h-90zM40 340h310v140H40z"
            />
            <path class="u-map-state__river" d="M570-20Q450 150 560 280T570 550" />
            <g class="u-map-state__markers">
              <rect x="120" y="120" width="90" height="34" rx="17" />
              <rect x="320" y="220" width="90" height="34" rx="17" />
              <rect x="200" y="360" width="90" height="34" rx="17" />
            </g>
          </svg>
        </div>
        <div class="u-map-state__card">
          <span class="u-map-state__icon" aria-hidden="true"
            ><svg
              viewBox="0 0 24 24"
              width="24"
              height="24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.5"
            >
              <path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3V6Z M9 3v15 M15 6v15" /></svg
          ></span>
          <div class="u-map-state__message">
            <span class="u-eyebrow" data-u-map-notice-label>Map view</span>
            <h3 class="u-section-heading" data-u-map-notice-title></h3>
            <p data-u-map-notice-copy></p>
          </div>
          <div class="u-map-state__actions">
            <button type="button" class="u-button" data-u-map-retry hidden>
              <svg
                aria-hidden="true"
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.75"
              >
                <path d="M20 7v5h-5M20 12a8 8 0 1 0-2 5" /></svg
              >Retry map</button
            ><button type="button" class="u-button u-button--quiet" data-u-map-show-list>
              View results <span class="u-map__arrow" aria-hidden="true">→</span>
            </button>
          </div>
          <span class="u-map-state__track" aria-hidden="true"></span>
        </div>
      </div>
      <div
        class="u-map-state"
        data-u-map-location-status
        role="region"
        aria-labelledby="unknown-location-title"
        hidden
      >
        <div class="u-map-state__card">
          <span class="u-map-state__icon" aria-hidden="true"
            ><svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.5"
            >
              <path d="M9 3a7 7 0 0 1 10 6c0 5-7 12-7 12l-4-5M5 6a7 7 0 0 0 0 7 M3 3l18 18" /></svg
          ></span>
          <div class="u-map-state__message">
            <span class="u-eyebrow" data-u-map-location-name></span>
            <h3 class="u-section-heading" id="unknown-location-title">Location unknown</h3>
            <p>This property has no address or coordinates yet. There is no map pin to show.</p>
          </div>
          <div class="u-map-state__actions">
            <a class="u-button" href="#map-selection">View property details</a>
          </div>
        </div>
      </div>
      <div
        class="u-map__canvas u-geo-map"
        tabindex="0"
        role="region"
        aria-label="Property map. Use arrow keys to pan, plus and minus to zoom."
      ></div>
    </div>
  </div>
  <section
    class="u-map__selection"
    id="map-selection"
    tabindex="-1"
    aria-label="Selected property details"
    data-u-scroll-lock
  >
    <div class="u-map__sheet">
      <button
        type="button"
        class="u-button u-button--quiet u-button--icon u-map__dismiss"
        data-u-map-dismiss
        aria-label="Clear selection"
        title="Clear selection"
        hidden
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.75"
          aria-hidden="true"
        >
          <path d="M6 6L18 18M18 6L6 18" />
        </svg>
      </button>
      <p class="u-sr" data-u-map-selection role="status">Select a marker or result to inspect it.</p>
      <p class="u-hint" data-u-selection-empty>
        Select a property to explore its photos, features and review notes.
      </p>
      <div data-u-selection-facts hidden>
        <div class="u-gallery" aria-label="Sample property photo placeholders">
          <div
            class="u-gallery__photos"
            tabindex="0"
            role="group"
            aria-label="Property photos. Swipe or use arrow keys to browse three images."
          >
            <figure>
              <img data-u-selection-photo src="/design/gallery/img/house_exterior.jpg" alt="" loading="lazy" />
              <figcaption>Exterior · 1 of 3</figcaption>
            </figure>
            <figure>
              <img src="/design/gallery/img/modern_interior.jpg" alt="" loading="lazy" />
              <figcaption>Living space · 2 of 3</figcaption>
            </figure>
            <figure>
              <img src="/design/gallery/img/outdoor_space.jpg" alt="" loading="lazy" />
              <figcaption>Outdoor space · 3 of 3</figcaption>
            </figure>
          </div>
        </div>
        <div class="u-property">
          <div>
            <h2 class="u-section-heading" data-u-selection-title>Property details</h2>
            <span class="u-tag" data-u-selection-kind></span>
            <p class="u-property__price" data-u-selection-price></p>
            <dl class="u-property__facts">
              <div>
                <dt>Layout</dt>
                <dd data-u-selection-layout></dd>
              </div>
              <div>
                <dt>Interior</dt>
                <dd data-u-selection-area></dd>
              </div>
              <div>
                <dt>Location</dt>
                <dd data-u-selection-location></dd>
              </div>
            </dl>
          </div>
          <div class="u-property__overview">
            <h3 class="u-section-heading">Property snapshot</h3>
            <p data-u-selection-description></p>
            <div class="u-callout" data-u-selection-location-notice hidden>
              <strong>Address not provided</strong>
              <p class="u-hint">
                Request a confirmed location before planning a visit. Photos and property details are still
                available.
              </p>
            </div>
            <h3 class="u-section-heading">Before a tour</h3>
            <p class="u-hint" data-u-selection-review></p>
            <div class="u-actions">
              <button type="button" class="u-button" data-u-selection-save aria-pressed="false">
                Save property
              </button>
              <span class="u-hint">Sample shortlist · this page only.</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>
  <div
    id="property-context"
    class="u-context-menu"
    popover="manual"
    role="menu"
    aria-label="Property actions"
  >
    <button type="button" role="menuitem" tabindex="-1" data-u-context-action="view">View details</button>
    <button type="button" role="menuitem" tabindex="-1" data-u-context-action="save">Save property</button>
    <button type="button" role="menuitem" tabindex="-1" data-u-context-action="share">Share property</button>
  </div>
  <p class="u-hint">Fictional listings with illustrative state-of-the-art AI-generated placeholder images.</p>
  <details class="u-panel u-map__guide">
    <summary id="map-contract-title">Pattern reference</summary>
    <div class="u-columns">
      <section aria-labelledby="map-behavior-title">
        <h2 class="u-section-heading" id="map-behavior-title">Interaction behavior</h2>
        <dl class="u-facts">
          <dt>Preview</dt>
          <dd>Hover or focus to highlight the matching card or marker.</dd>
          <dt>Select</dt>
          <dd>Activate a card or marker to open its details. Selection carries between views.</dd>
          <dt>Dismiss</dt>
          <dd>Clear selection or press Escape to return focus to the initiating control.</dd>
          <dt>Filter</dt>
          <dd>Update the list and map together. Clear selection only if its result is excluded.</dd>
          <dt>Unknown location</dt>
          <dd>
            Keep the listing and its details available. Show an explicit location state instead of a map pin.
          </dd>
        </dl>
      </section>
      <section class="u-map__review" aria-labelledby="map-review-title">
        <h2 class="u-section-heading" id="map-review-title">State previews</h2>
        <div class="u-field">
          <label for="map-state">Simulated renderer state</label>
          <span class="u-select"
            ><select id="map-state" data-u-map-state>
              <option value="ready">Ready</option>
              <option value="loading">Loading</option>
              <option value="error">Unavailable</option>
            </select></span
          >
        </div>
        <p class="u-hint">Inspect loading and failure states while keeping filters and selection.</p>
        <h3 class="u-section-heading">Integration notes</h3>
        <p class="u-hint">
          OpenFreeMap is the default provider. Keep its attribution visible when using a live map.
        </p>
        <ul class="u-hint">
          <li>Retry reconnects to the configured provider.</li>
          <li>Viewport searches require an explicit action.</li>
          <li>Clusters expose counts and keyboard access.</li>
        </ul>
      </section>
    </div>
  </details>
</section>

<dialog id="gallery-modal" class="u-viewer" aria-label="Property photo gallery">
  <div class="u-viewer__content">
    <button type="button" class="u-viewer__close" aria-label="Close gallery">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M18 6L6 18M6 6l12 12" />
      </svg>
    </button>
    <button type="button" class="u-viewer__nav u-viewer__nav--prev" aria-label="Previous image">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M15 18l-6-6 6-6" />
      </svg>
    </button>
    <img id="gallery-image" src="" alt="" />
    <button type="button" class="u-viewer__nav u-viewer__nav--next" aria-label="Next image">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M9 18l6-6-6-6" />
      </svg>
    </button>
    <div id="gallery-caption" class="u-viewer__caption"></div>
  </div>
</dialog>
```

## map-preview: Map Preview

A simple, read-only map embed for displaying a single property location.

Maturity: preview. States: ready, loading, error.

- Provide data-lat and data-lng attributes on the canvas.
- Initialize with UniformMapLibre or Leaflet adapter.

Dependencies: design.css, map.css.

Customization: Coordinates, Provider styles.

Limitations: Does not include clustering or linked list filtering.

```html
<div class="u-map__surface" aria-busy="false" data-u-state="ready">
  <div
    class="u-map__canvas u-geo-map"
    tabindex="0"
    role="region"
    aria-label="Property location map"
    data-lat="41.94"
    data-lng="-87.67"
  ></div>
</div>
```

## multi-step-intake: Multi-step intake

Validate before advancing; retain values on Back; focus each new step heading; announce save failure.

Maturity: preview. States: initial, invalid, draft-saved, review.

- Validate before advancing; retain values on Back; focus each new step heading; announce save failure.
- Replace fixture copy and persistence with application-owned data and policy.
- Use data-u-stepper, data-u-step, data-u-next, data-u-back and data-u-step-count hooks. Listen to uniform:step-change to render a review and uniform:complete to submit through application code.
- Mount one stepper per root; keep its data-u-step-list in that root. Application owns draft persistence and completion side effects.
- Without JavaScript the form shows every step on one page and submits normally with native validation; the stepper hides inactive steps, adds novalidate and sets data-u-ready only once mounted. Server-side validation is the documented no-JavaScript path: validate again on the server and re-render with errors.
- Never put hidden or novalidate in the markup. Controls and steps that need the script (Back, Save draft, the review step) carry data-u-needs-js (on any element: a button, a step, a route item), and buttons are also disabled: the stylesheet keeps them out of the page until the stepper has mounted, which then enables them. Put the final action label in the submit button markup so the page without scripts names what it does.
- uniform:complete carries detail.wait(promise). Call it to keep the submit button busy (aria-busy and aria-disabled, focus kept, repeat submits ignored) until the promise settles, and set data-u-busy on the button to the status text shown in the form's role=status element. If the promise rejects the button leaves the busy state, the status line shows the stepper.error text and the form dispatches uniform:complete-error with detail.error.

Dependencies: design.css, interactions.js, UniformInteractions.mount(document).

Customization: Content, Data bindings, Composition using documented components.

Limitations: Fixture controllers are examples; application backend, authorization and regulatory rules are not supplied. Back, Save draft and the review step are unavailable, and not shown, without JavaScript.

```html
<div class="u-page-header">
  <div>
    <span class="u-tag">Preview · onboarding</span>
    <h1 class="u-page-title">Your next chapter starts here<span class="u-dot" aria-hidden="true"></span></h1>
    <p class="u-lede">Start with where you are. Build a plan you can come back to.</p>
  </div>
</div>
<div class="u-columns">
  <section class="u-panel">
    <form id="onboarding" data-u-stepper action="dashboard.html" method="get">
      <p class="u-meta" id="step-count" data-u-step-count>Two parts, shown on one page</p>
      <div data-u-step="0">
        <h2 class="u-section-heading" tabindex="-1">Your starting point</h2>
        <p class="u-hint">Choose a starting point for this sample plan.</p>
        <div class="u-field">
          <label for="stage">Where are you in your journey?</label
          ><span class="u-select"
            ><select id="stage" name="stage" required aria-describedby="stage-error">
              <option value="">Choose your current stage</option>
              <option>Exploring a first license</option>
              <option>Preparing an application</option>
              <option>Managing an existing license</option>
            </select></span
          ><span class="u-field__error" id="stage-error" hidden>Choose your current stage to continue.</span>
        </div>
        <div class="u-field">
          <label for="goal">Your next goal</label
          ><span class="u-select"
            ><select id="goal" name="goal">
              <option>Get organized</option>
              <option>Find a sponsoring firm</option>
              <option>Prepare for renewal</option>
            </select></span
          >
        </div>
      </div>
      <div data-u-step="1">
        <h2 class="u-section-heading" tabindex="-1">Make room for progress</h2>
        <p class="u-hint">Set a personal check-in. This is not a regulatory deadline.</p>
        <div class="u-field">
          <label for="checkin">Check-in date (optional)</label
          ><input id="checkin" name="checkin" type="date" />
        </div>
        <div class="u-field">
          <label for="notes">What would help you move forward? (optional)</label
          ><textarea
            id="notes"
            name="notes"
            rows="4"
            maxlength="500"
            placeholder="For example, gathering my education records"
          ></textarea>
        </div>
      </div>
      <div data-u-step="2" data-u-needs-js>
        <h2 class="u-section-heading" tabindex="-1">Your plan, at a glance</h2>
        <p class="u-hint">Review your choices before opening the sample dashboard.</p>
        <dl id="review" class="u-facts u-facts--stacked"></dl>
      </div>
      <div class="u-form-footer">
        <button type="button" class="u-button u-button--quiet" id="back" data-u-back data-u-needs-js disabled>
          Back
        </button>
        <div class="u-actions">
          <button type="button" class="u-button u-button--quiet" id="save" disabled data-u-needs-js>
            Save draft</button
          ><button
            type="submit"
            class="u-button"
            id="next"
            data-u-next
            data-u-final-label="Open dashboard"
            data-u-busy="Opening your dashboard…"
          >
            Open dashboard
          </button>
        </div>
      </div>
      <p id="form-status" class="u-hint" role="status"></p>
    </form>
    <noscript
      ><p class="u-hint">
        Without JavaScript the form is shown on one page and submits normally; required fields are checked by
        the browser. Back, Save draft and the review step need JavaScript, so they are not shown.
      </p></noscript
    >
  </section>
  <aside class="u-stack">
    <section class="u-panel">
      <h2 class="u-section-heading">Your route</h2>
      <ol class="u-step-list" data-u-step-list>
        <li>
          <span>Starting point<small>Your experience and next goal</small></span>
        </li>
        <li>
          <span>Personal check-in<small>A pace that works for you</small></span>
        </li>
        <li data-u-needs-js>
          <span>Review your plan<small>Everything in one place</small></span>
        </li>
      </ol>
    </section>
    <section class="u-panel">
      <h2 class="u-section-heading">One step at a time</h2>
      <p class="u-hint">
        A useful plan makes the next action clear, while keeping the bigger picture in view.
      </p>
      <p class="u-hint">Drafts stay in this browser session. Use only sample information.</p>
    </section>
  </aside>
</div>
```

## searchable-collection: Searchable collection

Combine search and status filters; announce result count; Clear restores all records and focuses search.

Maturity: preview. States: populated, filtered, filtered-empty.

- Combine search and status filters; announce result count; Clear restores all records and focuses search.
- Replace fixture copy and persistence with application-owned data and policy.
- Keep data-u-collection hooks and row headers for the optional controller. Remount after replacing the collection DOM.

Dependencies: design.css, widgets.css, interactions.js, UniformInteractions.mount(document).

Customization: Content, Data bindings, Composition using documented components.

Limitations: Fixture controllers are examples; application backend, authorization and regulatory rules are not supplied.

```html
<div class="u-page-header">
  <div>
    <span class="u-tag">Preview · workspace</span>
    <h1 class="u-page-title">Document collection<span class="u-dot" aria-hidden="true"></span></h1>
    <p class="u-lede">Find records, review their status and inspect supporting details.</p>
  </div>
</div>
<div class="u-stack">
  <section class="u-panel" data-u-collection>
    <h2 class="u-section-heading">Documents</h2>
    <p class="u-hint">Illustrative records; no files are attached or requests sent.</p>
    <div class="u-toolbar">
      <div class="u-field">
        <label for="document-search">Find a document</label
        ><input
          type="search"
          enterkeyhint="search"
          spellcheck="false"
          id="document-search"
          data-u-search
          placeholder="Search titles"
        />
      </div>
      <div class="u-field">
        <label for="document-status">Status</label
        ><span class="u-select"
          ><select id="document-status" data-u-filter>
            <option value="all">All statuses</option>
            <option value="ready">Ready</option>
            <option value="review">Needs review</option>
            <option value="requested">Requested</option>
          </select></span
        >
      </div>
      <button class="u-button u-button--quiet" id="clear-filters" data-u-clear type="button">
        Clear filters
      </button>
    </div>
    <p class="u-hint" id="document-count" data-u-count role="status">3 documents</p>
    <div class="u-table" data-u-results tabindex="0" role="region" aria-label="Sample documents">
      <table>
        <thead>
          <tr>
            <th scope="col" aria-sort="none">
              <button type="button" class="u-sort" data-u-sort>
                Document <span aria-hidden="true">↕</span>
              </button>
            </th>
            <th scope="col">Category</th>
            <th scope="col">Status</th>
            <th scope="col">Details</th>
          </tr>
        </thead>
        <tbody>
          <tr data-u-row data-u-state="ready">
            <th scope="row">
              <span data-document-title>Education certificate</span>
              <p class="u-hint">Sample PDF record • No file attached</p>
            </th>
            <td>
              Education
              <p class="u-hint">Pre-license requirement</p>
            </td>
            <td><span class="u-tag u-tag--ok">Ready</span></td>
            <td>
              <button
                type="button"
                class="u-button u-button--quiet u-table__detail"
                data-u-dialog-open="document-details-0"
                title="
                File information"
                hidden
              >
                <svg
                  viewBox="0 0 24 24"
                  width="20"
                  height="20"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.7"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 11v6m0-10v1" /></svg
                ><span class="u-sr"> File information: Education certificate </span>
              </button>
            </td>
          </tr>
          <tr data-u-row data-u-state="review">
            <th scope="row">
              <span data-document-title>Application checklist</span>
              <p class="u-hint">Sample internal form</p>
            </th>
            <td>
              Application
              <p class="u-hint">State documentation</p>
            </td>
            <td><span class="u-tag u-tag--warn">Needs review</span></td>
            <td>
              <button
                type="button"
                class="u-button u-button--quiet u-table__detail"
                data-u-dialog-open="document-details-1"
                title="
                Review items"
                hidden
              >
                <svg
                  viewBox="0 0 24 24"
                  width="20"
                  height="20"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.7"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path d="m4 6 2 2 4-4m-6 9 2 2 4-4m3-4h7m-7 7h7m-7 6h7" /></svg
                ><span class="u-sr"> Review items: Application checklist </span>
              </button>
            </td>
          </tr>
          <tr data-u-row data-u-state="requested">
            <th scope="row">
              <span data-document-title>Firm confirmation</span>
              <p class="u-hint">Sample request • Awaiting signature</p>
            </th>
            <td>
              Sponsorship
              <p class="u-hint">Brokerage verification</p>
            </td>
            <td><span class="u-tag">Requested</span></td>
            <td>
              <button
                type="button"
                class="u-button u-button--quiet u-table__detail"
                data-u-dialog-open="document-details-2"
                title="
                Request information"
                hidden
              >
                <svg
                  viewBox="0 0 24 24"
                  width="20"
                  height="20"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.7"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path d="M21 11a8 8 0 0 1-8 8H5l-3 3V11a8 8 0 0 1 8-8h3a8 8 0 0 1 8 8Z" />
                  <path d="M7 10h10m-10 4h6" /></svg
                ><span class="u-sr"> Request information: Firm confirmation </span>
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <div id="document-empty" data-u-empty class="u-empty" hidden>
      <h3 class="u-section-heading">No matching documents</h3>
      <p>Try a different title or clear the status filter.</p>
    </div>
  </section>
  <div class="u-columns">
    <div class="u-stack">
      <section class="u-panel">
        <h2 class="u-section-heading">People &amp; firms</h2>
        <ul class="u-task-list">
          <li>
            <div class="u-identity">
              <span class="u-avatar" aria-hidden="true">A</span>
              <div>
                <strong>Example agent</strong>
                <p class="u-hint">Primary contact · Invitation accepted</p>
              </div>
            </div>
            <span class="u-tag">Member</span>
          </li>
          <li>
            <div class="u-identity">
              <span class="u-avatar" aria-hidden="true">F</span>
              <div>
                <strong>Sample firm</strong>
                <p class="u-hint">Organization · Relationship pending</p>
              </div>
            </div>
            <span class="u-tag">Pending</span>
          </li>
        </ul>
      </section>
      <section class="u-panel">
        <span class="u-eyebrow">Property summary</span>
        <h2 class="u-section-heading">Example property</h2>
        <p class="u-hint">Address not supplied</p>
        <dl class="u-property__facts">
          <div>
            <dt>Property type</dt>
            <dd>Residential</dd>
          </div>
          <div>
            <dt>Bedrooms</dt>
            <dd>3</dd>
          </div>
          <div>
            <dt>Bathrooms</dt>
            <dd>2</dd>
          </div>
          <div>
            <dt>Area</dt>
            <dd>Not provided</dd>
          </div>
        </dl>
        <p class="u-hint">Illustrative property details · Not a listing</p>
      </section>
    </div>
    <div class="u-stack">
      <section class="u-panel">
        <h2 class="u-section-heading">Recent activity</h2>
        <ol class="u-activity">
          <li>
            <strong>Document added</strong>
            <p>Education certificate</p>
            <small>Sample event · Today</small>
          </li>
          <li>
            <strong>Review started</strong>
            <p>Application checklist</p>
            <small>Sample event · Yesterday</small>
          </li>
          <li>
            <strong>Workspace created</strong>
            <p>Example workspace</p>
            <small>Sample event · Earlier</small>
          </li>
        </ol>
      </section>
      <section class="u-panel">
        <h2 class="u-section-heading">Cost summary</h2>
        <p class="u-hint">Illustrative amounts, not actual fees.</p>
        <dl class="u-facts">
          <dt>Sample service</dt>
          <dd>$120.00</dd>
          <dt>Sample processing</dt>
          <dd>$30.00</dd>
          <dt>Estimated total</dt>
          <dd><strong>$150.00</strong></dd>
        </dl>
      </section>
    </div>
  </div>
</div>

<dialog id="document-details-0" class="u-dialog" aria-labelledby="document-details-0-title">
  <h2 id="document-details-0-title" class="u-section-heading">File information — Education certificate</h2>
  <dl class="u-facts u-facts--stacked">
    <dt>Format</dt>
    <dd>PDF</dd>
    <dt>Version</dt>
    <dd>1</dd>
    <dt>Attachment</dt>
    <dd>Not supplied</dd>
  </dl>
  <div class="u-actions">
    <button type="button" class="u-button" data-u-dialog-close autofocus>Close</button>
  </div>
</dialog>
<dialog id="document-details-1" class="u-dialog" aria-labelledby="document-details-1-title">
  <h2 id="document-details-1-title" class="u-section-heading">Review items — Application checklist</h2>
  <ul class="u-hint">
    <li>Confirm the document category.</li>
    <li>Check that every required item is complete.</li>
  </ul>
  <div class="u-actions">
    <button type="button" class="u-button" data-u-dialog-close autofocus>Close</button>
  </div>
</dialog>
<dialog id="document-details-2" class="u-dialog" aria-labelledby="document-details-2-title">
  <h2 id="document-details-2-title" class="u-section-heading">Request information — Firm confirmation</h2>
  <dl class="u-facts u-facts--stacked">
    <dt>Contact</dt>
    <dd>Sample firm</dd>
    <dt>Next update</dt>
    <dd>Written confirmation</dd>
  </dl>
  <div class="u-actions">
    <button type="button" class="u-button" data-u-dialog-close autofocus>Close</button>
  </div>
</dialog>
```

## status-dashboard: Status dashboard

Update task counts and progress together; do not treat personal reminders as official deadlines.

Maturity: preview. States: in-progress, complete, documents-empty, deadlines-unknown.

- Update task counts and progress together; do not treat personal reminders as official deadlines.
- Replace fixture copy and persistence with application-owned data and policy.

Dependencies: design.css.

Customization: Content, Data bindings, Composition using documented components.

Limitations: Fixture controllers are examples; application backend, authorization and regulatory rules are not supplied.

```html
<div class="u-page-header">
  <div>
    <span class="u-tag">Preview · management</span>
    <h1 class="u-page-title">Your license, in focus<span class="u-dot" aria-hidden="true"></span></h1>
    <p class="u-lede">Your next steps, documents and milestones in one place.</p>
  </div>
  <a href="index.html" class="u-button u-button--quiet">Edit sample plan</a>
</div>
<div class="u-stack">
  <section class="u-panel u-stats" aria-label="At a glance">
    <dl class="u-stat">
      <dt>Plan status</dt>
      <dd>In progress</dd>
    </dl>
    <dl class="u-stat">
      <dt>Sample tasks</dt>
      <dd id="task-count">1 of 3</dd>
    </dl>
    <dl class="u-stat">
      <dt>Personal check-in</dt>
      <dd id="checkin-display">Not set</dd>
    </dl>
    <dl class="u-stat">
      <dt>Next milestone</dt>
      <dd>Oct 24</dd>
    </dl>
  </section>
  <div class="u-columns">
    <div class="u-stack">
      <section class="u-panel u-panel--accent">
        <span class="u-eyebrow">Next action</span>
        <h2 class="u-section-heading">Bring your records together</h2>
        <p class="u-hint">
          Make a list of the documents you already have, and identify anything you still need to request.
        </p>
        <a class="u-button" href="#tasks">Review your checklist</a>
      </section>
      <section class="u-panel" id="tasks">
        <h2 class="u-section-heading">Your working checklist</h2>
        <p class="u-hint">Sample tasks for exploring the interface.</p>
        <progress class="u-meter" value="1" max="3" aria-label="Sample checklist progress"></progress>
        <ul class="u-task-list">
          <li>
            <label><input type="checkbox" data-task checked /> Set your starting point</label
            ><span class="u-tag">Planning</span>
          </li>
          <li>
            <label><input type="checkbox" data-task /> Gather education records</label
            ><span class="u-tag">Documents</span>
          </li>
          <li>
            <label><input type="checkbox" data-task /> Review questions with your firm</label
            ><span class="u-tag">Follow-up</span>
          </li>
        </ul>
        <p class="u-hint" id="task-status" role="status">Changes are for this preview only.</p>
      </section>
      <section class="u-panel">
        <h2 class="u-section-heading">Documents</h2>
        <p class="u-hint">No documents added yet. Your supporting records will appear here.</p>
        <p class="u-hint">Keep education certificates and application receipts together.</p>
        <a class="u-button u-button--quiet" href="workspace.html">Browse document examples</a>
      </section>
    </div>
    <aside class="u-stack">
      <section class="u-panel">
        <h2 class="u-section-heading">Plan details</h2>
        <dl class="u-facts u-facts--stacked">
          <dt>Starting point</dt>
          <dd id="stage-display">Exploring a first license</dd>
          <dt>Next goal</dt>
          <dd id="goal-display">Get organized</dd>
          <dt>Verification</dt>
          <dd>Sample information · not verified</dd>
        </dl>
      </section>
      <section class="u-panel">
        <p class="u-eyebrow">Property context</p>
        <h2 class="u-section-heading">Courtyard house</h2>
        <dl class="u-facts u-facts--stacked">
          <dt>Layout</dt>
          <dd>3 bedrooms · 2 bathrooms</dd>
          <dt>Workspace stage</dt>
          <dd>Document review</dd>
          <dt>Reference</dt>
          <dd>Fictional purchase workspace</dd>
        </dl>
      </section>
      <section class="u-panel">
        <h2 class="u-section-heading">Recent activity</h2>
        <ul class="u-activity">
          <li>
            <strong>Review started</strong>
            <p>Supporting records organized</p>
            <small>Sample event · Today</small>
          </li>
          <li>
            <strong>Contact added</strong>
            <p>Sample coordinator joined the workspace</p>
            <small>Sample event · Yesterday</small>
          </li>
          <li>
            <strong>Plan created</strong>
            <p>Starting point and next goal recorded</p>
            <small>Sample event · Earlier</small>
          </li>
        </ul>
      </section>
    </aside>
  </div>
</div>
```
