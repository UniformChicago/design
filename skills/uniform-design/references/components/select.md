# Select (select)

> Choose one option using native keyboard and form behavior.

Component. Maturity: preview. Introduced: 1.0.0. Module: core.

## States

- default
- required
- invalid
- disabled

## Requirements

- Wrap the select in u-select within u-field.
- Browser picker styling is progressive; unsupported browsers retain native menus.
- Searchable combobox behavior is not included.

## Customization

- Label
- Options
- Required/disabled state

## Dependencies

- design.css

## Limitations

- The styled picker needs appearance: base-select; other browsers show the native menu.
- No search, multi-select or asynchronous options.

## Classes

- `u-field`
- `u-select`

## Markup

```html
<div class="u-field">
  <label for="example-status">Status</label
  ><span class="u-select"
    ><select id="example-status">
      <option>Draft</option>
      <option>Complete</option>
    </select></span
  >
</div>
```
