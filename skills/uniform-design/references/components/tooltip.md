# Tooltip (tooltip)

> Describe a control in a few words on hover and keyboard focus, without ever holding information a person needs.

Component. Maturity: preview. Introduced: 1.0.0. Module: app.

## Use when

A control needs a few words of description on hover and focus.

## States

- hidden
- hover
- focus
- dismissed
- long-content

## Requirements

- Write span.u-tooltip with an id, role="tooltip" and popover="manual", and point the control's aria-describedby at it: assistive technology reads the description whether or not it shows.
- UniformInteractions.mount() (popover part) shows it after a 300 ms hover or at once on keyboard focus, keeps it while the pointer is over it, and hides it on Escape (before any dialog around it), blur or leave. Touch never shows it.
- Placement: above the control with CSS anchor positioning where supported, else measured by the script; it flips below when there is no room.

## Customization

- Text

## Dependencies

- design.css
- behaviors/core.js
- behaviors/popover.js

## Limitations

- Never the only place for essential information: touch screens do not show it, and without a script it stays hidden.
- Plain text only; for links or controls use a popover.
- Screen reader (VoiceOver, NVDA) and real-device passes are not recorded yet.

## Classes

- `u-button`
- `u-button--quiet`
- `u-tooltip`

## Markup

```html
<button type="button" class="u-button u-button--quiet" aria-describedby="tooltip-save">Save search</button>
<span class="u-tooltip" id="tooltip-save" role="tooltip" popover="manual"
  >Saved searches are kept on this device.</span
>
```
