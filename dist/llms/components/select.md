# Select (select)

> Choose one option using native keyboard and form behavior, with a styled picker where the browser supports appearance: base-select.

Component. Maturity: preview. Introduced: 1.0.0. Module: core.

## Use when

A person picks one option from a longer list.

## Use instead

- `choice` when there are only a few options.

## Used inside

`calculator`, `map-list`, `searchable-collection`

## States

- default
- required
- invalid
- disabled
- long option
- customizable picker

## Requirements

- Wrap the select in u-select within u-field.
- Browser picker styling is progressive: inside @supports (appearance: base-select); other browsers keep the native menu, which is the fallback and fully usable.
- For search-as-you-type over many options use the combobox.

## Customization

- Label
- Options
- Required/disabled state

## Dependencies

- design.css

## Limitations

- The styled picker needs appearance: base-select; other browsers show the native menu.
- No search, multi-select or asynchronous options.
- No screen-reader (VoiceOver, NVDA) or real-device pass is recorded yet.

## Classes

- `u-field`
- `u-select`

## Markup

```html
<div class="u-field">
  <label for="example-status">Status</label>
  <span class="u-select"
    ><select id="example-status" name="status">
      <option>Coming soon</option>
      <option>Active</option>
      <option>Under contract</option>
      <option>Withdrawn after the inspection period and returned to the seller</option>
    </select></span
  >
</div>
<div class="u-field">
  <label for="example-county">County</label>
  <span class="u-select"
    ><select id="example-county" name="county" disabled>
      <option>Choose a state first</option>
    </select></span
  >
</div>
```
