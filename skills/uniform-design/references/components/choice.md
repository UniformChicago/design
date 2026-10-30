# Checkbox and radio (choice)

> Choose any or one of a few options with native checkboxes and radio buttons, each inside its label.

Component. Maturity: preview. Introduced: 1.0.0. Module: core.

## Use when

A person picks from a few options or turns a setting on or off.

## Use instead

- `select` when the list is long.

## Used inside

`calculator`, `multi-step-intake`

## States

- default
- checked
- indeterminate
- focus
- disabled
- invalid
- long labels

## Requirements

- Wrap each native input in a label (u-choice) so the words are part of the hit area.
- Group related choices in a fieldset (u-choice-group) with a legend.
- Put a group's error text in the fieldset and name it in the fieldset's aria-describedby while it shows.

## Customization

- u-choice-group--stack (one per line)
- u-choice__hint (a line under one choice)
- Density: data-u-density="compact"

## Dependencies

- design.css

## Limitations

- The box and circle are the browser's own, tinted with accent-color; their exact drawing differs by browser.
- No screen-reader (VoiceOver, NVDA) or real-device pass is recorded yet.

## Classes

- `u-choice-group`
- `u-choice`
- `u-choice-group--stack`
- `u-choice__hint`

## Markup

```html
<fieldset class="u-choice-group">
  <legend>Property type</legend>
  <label class="u-choice"><input type="checkbox" name="choice-type" value="house" checked /> House</label>
  <label class="u-choice"><input type="checkbox" name="choice-type" value="condo" /> Condo</label>
  <label class="u-choice"><input type="checkbox" name="choice-type" value="townhouse" /> Townhouse</label>
  <label class="u-choice"><input type="checkbox" name="choice-type" value="land" disabled /> Land</label>
</fieldset>
<fieldset class="u-choice-group u-choice-group--stack">
  <legend>Financing</legend>
  <label class="u-choice"
    ><input type="radio" name="choice-financing" value="mortgage" checked /> Mortgage</label
  >
  <span class="u-choice__hint">Pre-approval letter attached.</span>
  <label class="u-choice"><input type="radio" name="choice-financing" value="cash" /> Cash</label>
  <label class="u-choice"><input type="radio" name="choice-financing" value="other" /> Something else</label>
</fieldset>
```
