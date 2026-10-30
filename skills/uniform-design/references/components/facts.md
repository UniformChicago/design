# Labeled facts (facts)

> Display stable details including financial and property information, with the four kinds of empty value kept apart.

Component. Maturity: preview. Introduced: 1.0.0. Module: core.

## Use when

You show a few details about one thing.

## Use instead

- `table` when you compare many records.

## Used inside

`multi-step-intake`, `property-detail`

## States

- known
- unknown
- not-applicable
- zero
- withheld
- estimated
- long-content
- stacked

## Requirements

- Unknown, not applicable, withheld and zero are four different things and none is a blank. Mark the dd data-u-state="unknown", "not-applicable", "withheld" or "zero" and write the words; UniformFormat.put(dd, value, { as }) writes the words of all four (a null value is unknown, { state } names the others, a currency 0 is zero) and pairs a dash with its words for assistive technology; it returns { kind }, so set dd.dataset.uState = kind when kind is not "value".
- Keep units and estimated values explicit: put the qualifier in a u-facts__note inside the dd.
- Data in: write the dl as markup, or fill each dd with UniformFormat.put so numbers, currency and dates follow the page language.
- The list is two columns when its own width is above 28rem and one column below it; u-facts--stacked is always one column.

## Customization

- Labels
- Values
- Units
- data-u-density on an ancestor (gap between pairs)

## Dependencies

- design.css
- format.js (only to format values)

## Limitations

- Values are shown as written; the kit does not convert units or currencies.
- A pair is one dt and one dd; several dd for one dt are not laid out as a group.

## Classes

- `u-facts`
- `u-facts__note`
- `u-sr`
- `u-facts--stacked`

## Markup

```html
<dl class="u-facts">
  <dt>Property type</dt>
  <dd>Brick bungalow</dd>
  <dt>Lot</dt>
  <dd>3,750 sq ft</dd>
  <dt>Estimated value</dt>
  <dd>$640,000<span class="u-facts__note">Estimated, not an appraisal</span></dd>
  <dt>Roof replaced</dt>
  <dd data-u-state="unknown"><span aria-hidden="true">—</span><span class="u-sr">Unknown</span></dd>
  <dt>HOA fee</dt>
  <dd data-u-state="not-applicable">Not applicable</dd>
  <dt>Back taxes</dt>
  <dd data-u-state="zero"><span aria-hidden="true">$0</span><span class="u-sr">$0, none</span></dd>
  <dt>Seller's reserve</dt>
  <dd data-u-state="withheld">Withheld</dd>
</dl>
<dl class="u-facts u-facts--stacked">
  <dt>Listing agent</dt>
  <dd>Imogen Tallowby</dd>
  <dt>Brokerage</dt>
  <dd>Draftline Realty</dd>
</dl>
```
