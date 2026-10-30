# Stats (stats)

> Show a few headline numbers with their change and the period it compares, including the four kinds of empty value.

Component. Maturity: preview. Introduced: 1.0.0. Module: app.

## Use when

You show a few headline numbers with their change and the period they compare.

## Use instead

- `facts` when the labels and values describe one record and nothing changes.
- `table` when people compare many records by column.
- `charts` when the trend over time is the point.
- `status-dashboard` when you want the full dashboard with its states.

## Where it lives

A listing agent's views and saves this week, a market summary with median price, days on market.

## What it balances

- A big number is easy to read, but it is empty without its period.
- An unknown, a zero and a withheld value are different and must read differently.
- Up is not always good, so the trend is said in words.

## Used inside

`status-dashboard`

## When not to use it

- For details of one home: use facts.
- For more than a handful of numbers: use a table.
- For a trend: use a chart.

## States

- known
- unknown
- not-applicable
- zero
- withheld
- loading
- trend-up
- trend-down
- trend-flat

## Requirements

- A dl.u-stats of div.u-stat, each a dt (what is counted) and a dd (the value).
- A change is a dd.u-stat__delta with data-u-trend of up, down or flat; write the signed number and the period in text (a falling number takes a real minus sign, U+2212, or Intl signDisplay), and put the word Up or Down in a u-sr span, because the arrow is a shape and the tone color is only support. data-u-tone of positive or negative adds a success or danger color to the text; omit it when the direction is not good or bad.
- Unknown, not applicable, withheld and zero are marked data-u-state on the value dd and say which in words (UniformFormat.put writes the words and returns the kind to set); a number never stands for an unknown.
- While a value loads, set aria-busy="true" on the u-stat and write Loading as its value; the word is shown quieter and pulsing, and read as it is, until the number arrives.
- A caption or note under the value is a dd.u-stat__note.

## Customization

- Terms
- Values
- --u-stat-min (smallest column, default 10rem)
- data-u-density on an ancestor

## Dependencies

- design.css
- format.js (only to format values)

## Limitations

- The kit computes no change or trend; the number and its period are yours to state.
- Columns come from the width the grid has (auto-fit); the order is the document order.

## Classes

- `u-stats`
- `u-stat`
- `u-stat__delta`
- `u-sr`
- `u-stat__note`

## Markup

```html
<dl class="u-stats">
  <div class="u-stat">
    <dt>Active listings</dt>
    <dd>128</dd>
    <dd class="u-stat__delta" data-u-trend="up" data-u-tone="positive">
      <span><span class="u-sr">Up </span>+4.2% since last month</span>
    </dd>
  </div>
  <div class="u-stat">
    <dt>Days on market</dt>
    <dd>41</dd>
    <dd class="u-stat__delta" data-u-trend="down">
      <span><span class="u-sr">Down </span>−3 days since last month</span>
    </dd>
  </div>
  <div class="u-stat">
    <dt>Closed this quarter</dt>
    <dd data-u-state="unknown">Unknown</dd>
    <dd class="u-stat__note">Counts arrive after month end</dd>
  </div>
  <div class="u-stat">
    <dt>Pending fees</dt>
    <dd data-u-state="zero"><span aria-hidden="true">$0</span><span class="u-sr">$0, none</span></dd>
  </div>
  <div class="u-stat">
    <dt>Referral volume</dt>
    <dd data-u-state="not-applicable">Not applicable</dd>
  </div>
  <div class="u-stat">
    <dt>Wire reference</dt>
    <dd data-u-state="withheld">Withheld</dd>
  </div>
  <div class="u-stat" aria-busy="true">
    <dt>Saved searches</dt>
    <dd>Loading</dd>
  </div>
</dl>
```
