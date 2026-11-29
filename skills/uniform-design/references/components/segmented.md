# Segmented control (segmented)

> Pick one of two to five views or modes from a single track of segments, built from native radio buttons.

Component. Maturity: preview. Introduced: 1.0.0. Module: core.

## Use when

People switch between two to five views or modes of the same content, and the choice is the value.

## Use instead

- `tabs` when each choice shows its own panel of content.
- `select` when there are more than five options.
- `choice` when the options need descriptions, or several may be chosen.
- `button` when each press is an action, not a value.

## Where it lives

List or map on a results page, for sale or for rent, monthly or yearly on a calculator.

## What it balances

- All options show at once, so the track suits few, short labels.
- It looks like buttons but behaves as radio buttons: one is always on.
- Labels that do not fit wrap, which breaks the tidy track.

## Used inside

`map-list`, `multi-step-intake`

## When not to use it

- For actions: use buttons.
- For many or long options: use a select.
- For content sections: use tabs.

## States

- default
- selected
- hover
- pressed
- focus
- disabled
- long labels
- on glass

## Requirements

- Use a fieldset with a legend (visible or u-sr) and one native input type=radio per segment, sharing a name, each inside its u-segmented__option label.
- Keep exactly one radio checked in the markup so the group has a value without script.
- Arrow keys move and select within the group, Tab leaves it: the browser's radio behavior, unchanged.
- For actions rather than a choice of value, use buttons, not a segmented control.
- The track resolves `--u-radius-md` through `--u-corner-scale`; inner corners are 2px smaller than that effective radius, clamped at zero to match the border and padding.

## Customization

- u-segmented--block (equal full-width segments)
- Icons inside u-segmented__label
- Density: data-u-density="compact"

## Dependencies

- design.css

## Limitations

- Segments wrap onto a second line when their labels do not fit; keep labels short.
- No screen-reader (VoiceOver, NVDA) or real-device pass is recorded yet.

## Classes

- `u-segmented`
- `u-segmented__track`
- `u-segmented__option`
- `u-segmented__input`
- `u-segmented__label`
- `u-segmented--block`

## Example markup

Read `dist/catalog/segmented.markup.html` from the same installed kit, or request `get_component` with `{ id: "segmented", detail: "full" }`. Load the example only when implementing this entry.
