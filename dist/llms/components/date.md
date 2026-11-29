# Date and range (date)

> Enter a date, time or date range with the browser's native inputs, styled as fields.

Component. Maturity: preview. Introduced: 1.0.0. Module: app.

## Use when

People enter a date, a time, or a start and end date, and the browser's picker is enough.

## Use instead

- `slider` when people pick a number in a range, not a date.
- `select` when a few fixed dates are offered.
- `field` when the date is free text, such as a rough year.

## Where it lives

Move-in date, showing time, tour dates and the open-house window.

## What it balances

- The native picker is familiar and accessible, but looks different in each browser.
- A range must refuse an end before the start without nagging.
- A date has no time zone, so a time with a zone needs your own handling.

## Contains

`field`

## When not to use it

- For choosing from a few fixed times: use a select or choice.
- For an approximate or unknown date: use a text field and explain the format.
- For a calendar of availability: this is only a field, not a booking grid.

## States

- empty
- filled
- invalid
- disabled
- range out of order
- narrow container

## Requirements

- Use input type=date (or time, datetime-local, month) inside u-field; the browser supplies the picker and the locale's order.
- A range is a fieldset (u-date-range, data-u-date-range) with a legend and two date fields in u-date-range__fields; they sit side by side when the container is at least 26rem wide.
- With interactions.js mounted (UniformInteractions.mount(document)) the end date's min follows the start and the start's max follows the end, so impossible ranges are refused by the picker and by validation; these limits only ever tighten an authored min or max.

## Customization

- min and max
- Labels
- Container width decides one or two columns

## Dependencies

- design.css
- behaviors/core.js (date ranges)
- behaviors/date.js (date ranges)

## Limitations

- Values are calendar dates (yyyy-mm-dd) without a time zone; a time with a zone is application data (see UniformFormat).
- The picker's look is the browser's own.
- Safari on iOS shows today's date in an empty date input; that is the native control, and the value stays empty.
- No screen-reader (VoiceOver, NVDA) or real-device pass is recorded yet.

## Classes

- `u-field`
- `u-date-range`
- `u-date-range__fields`
- `u-hint`

## Markup

```html
<div class="u-field">
  <label for="date-closing">Closing date</label>
  <input id="date-closing" name="closing" type="date" min="2026-01-01" />
</div>
<fieldset class="u-date-range" data-u-date-range>
  <legend>Open house</legend>
  <div class="u-date-range__fields">
    <div class="u-field">
      <label for="date-from">From</label>
      <input id="date-from" name="from" type="date" />
    </div>
    <div class="u-field">
      <label for="date-to">To</label>
      <input id="date-to" name="to" type="date" />
    </div>
    <span class="u-hint">The end date cannot be before the start date.</span>
  </div>
</fieldset>
```
