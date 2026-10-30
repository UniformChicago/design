# Switch (switch)

> Turn a setting on or off at once with a native checkbox exposed as a switch.

Component. Maturity: preview. Introduced: 1.0.0. Module: core.

## Use when

A setting turns on or off at once, with no save button.

## Use instead

- `choice` when the answer is submitted later with a form, or several options may apply.
- `segmented` when the person picks between two named modes.
- `button` when the press is an action, not a state.

## Where it lives

Alerts for new listings, show sold homes on the map, email me about price drops.

## What it balances

- Immediate effect is clear, but a mistaken tap changes something at once.
- The words stay the same, so the thumb must show the state.
- It must work as a checkbox without a script.

## When not to use it

- In a form sent later: use a checkbox.
- For an action such as Save: use a button.
- For choosing between two named modes: use a segmented control.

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
