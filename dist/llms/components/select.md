# Select (select)

> Choose one option using native keyboard and form behavior, with a styled picker where the browser supports appearance: base-select.

Component. Maturity: preview. Introduced: 1.0.0. Module: core.

## Use when

People pick one option from a known list, with the browser's own keyboard and form behavior.

## Use instead

- `combobox` when there are many options and people type to narrow them.
- `choice` when there are few options and seeing them all helps.
- `segmented` when two to five modes switch a view.

## Where it lives

State or county in an address form, sort order on a results list, property type in a filter.

## What it balances

- The native menu is dependable on every device, but it can be plain.
- A styled picker is nicer where supported and falls back where it is not.
- A long list is easy to scroll on a phone and hard to search.

## Used inside

`calculator`, `map-list`, `searchable-collection`

## When not to use it

- For picking several: use choice checkboxes.
- For search-as-you-type over many options: use a combobox.
- For two or three options: show them with radio buttons.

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
