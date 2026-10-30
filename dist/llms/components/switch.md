# Switch (switch)

> Turn a setting on or off at once with a native checkbox exposed as a switch.

Component. Maturity: preview. Introduced: 1.0.0. Module: core.

## Use when

A setting takes effect the moment it is flipped.

## Use instead

- `choice` when the choice is saved with a form.

## States

- off
- on
- hover
- pressed
- focus
- disabled
- long label

## Requirements

- Use input type=checkbox role="switch" (u-switch__input) followed by an aria-hidden u-switch__track, inside a u-switch label with the words.
- Use a switch only for a setting that applies immediately; inside a form that is submitted later, use a checkbox.
- It toggles and submits without script: the browser's checkbox does the work.

## Customization

- Label text
- Density: data-u-density="compact"

## Dependencies

- design.css

## Limitations

- The words do not change with the state; the thumb's position and fill show it, and assistive technology announces on or off.
- No screen-reader (VoiceOver, NVDA) or real-device pass is recorded yet.

## Classes

- `u-stack`
- `u-switch`
- `u-switch__input`
- `u-switch__track`

## Markup

```html
<div class="u-stack">
  <label class="u-switch"
    ><input class="u-switch__input" type="checkbox" role="switch" name="alerts" checked /><span
      class="u-switch__track"
      aria-hidden="true"
    ></span>
    Email me new listings</label
  >
  <label class="u-switch"
    ><input class="u-switch__input" type="checkbox" role="switch" name="sms" /><span
      class="u-switch__track"
      aria-hidden="true"
    ></span>
    Text me about showings</label
  >
  <label class="u-switch"
    ><input class="u-switch__input" type="checkbox" role="switch" name="calls" disabled /><span
      class="u-switch__track"
      aria-hidden="true"
    ></span>
    Phone calls (unavailable)</label
  >
</div>
```
