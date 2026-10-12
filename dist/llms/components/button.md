# Actions (button)

> Trigger an action or navigate using a correctly typed element.

Component. Maturity: preview. Introduced: 1.0.0. Module: core.

## States

- default
- quiet
- disabled
- busy
- danger

## Requirements

- Use a button for actions and an anchor for navigation.
- Set type=button outside submission actions.
- Keep a visible label or accessible name; explain disabled actions.
- Busy: keep the button focusable with aria-busy="true" and aria-disabled="true" (not the disabled attribute), ignore repeat activations while busy, and explain the state in a nearby role=status element.

## Customization

- Labels
- Documented variants
- Adjacent layout

## Dependencies

- design.css

## Limitations

- CSS styles the busy state but cannot stop repeat activations; ignore them in script, as UniformInteractions does for multi-step forms.

## Classes

- `u-button`
- `u-button--quiet`

## Markup

```html
<a class="u-button" href="#buttons">Primary action</a>
<button class="u-button u-button--quiet" type="button">Quiet action</button>
```
