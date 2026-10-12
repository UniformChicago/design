# Labeled facts (facts)

> Display stable details including financial and property information.

Component. Maturity: preview. Introduced: 1.0.0. Module: core.

## States

- known
- unknown
- not-applicable

## Requirements

- Unknown and missing are not zero.
- Keep units and estimated values explicit.

## Customization

- Labels
- Values
- Units

## Dependencies

- design.css

## Limitations

- Values are shown as written; the kit does not convert units or currencies.
- Mark unknown and not-applicable values in the markup (UniformFormat supplies their text); an empty cell reads as missing, not zero.

## Classes

- `u-facts`
- `u-facts--stacked`

## Markup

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
