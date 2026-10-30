# Actions (button)

> Trigger an action or navigate using a correctly typed element: primary, quiet, danger, busy and icon-only.

Component. Maturity: preview. Introduced: 1.0.0. Module: core.

## Use when

Someone needs to do something now, such as save, send or confirm, or to follow a clear call to action.

## Use instead

- `switch` when it turns one setting on or off and stays that way.
- `segmented` when it picks one view out of a few.
- `navbar` when it only moves to another page: use a link, as the header navigation does.
- `context-menu` when there are several secondary actions for one item and no room for each.

## Where it lives

Save a search, request a showing, submit an offer, retry a failed load: every action a person takes in the product.

## What it balances

- One main action per view must stand out, yet every action must stay reachable.
- A busy or blocked button should say why, but stay focusable so people can find out.
- An icon alone saves space but hides the meaning from anyone who cannot guess it.

## Used inside

`component-states`, `dialog`, `empty`, `map-list`, `multi-step-intake`, `property-detail`, `review`, `search`, `searchable-collection`, `sheet`, `site-shell`, `table`, `toast`, `viewer`

## When not to use it

- For going to another page: use a link, not a button.
- For a setting that stays on or off: use a switch.
- For a destructive action with no confirmation: pair it with a dialog first.

## States

- default
- hover
- pressed
- focus
- quiet
- danger
- disabled
- busy
- long label

## Requirements

- Use a button for actions and an anchor for navigation.
- Set type=button outside submission actions.
- Keep a visible label or accessible name; an icon button (u-icon-button) takes aria-label and an aria-hidden icon. It is a 44px rounded square with a 20px icon; over a photo or map add u-icon-button--overlay for a solid fill and rim. Every close, previous, next and zoom button is this one component.
- Explain a disabled action next to it, or prefer aria-disabled with an explanation so the button stays focusable.
- Busy: keep the button focusable with aria-busy="true" and aria-disabled="true" (not the disabled attribute), ignore repeat activations while busy, and explain the state in a nearby role=status element.
- Use u-button--danger for destructive actions and say what is destroyed in the label.

## Customization

- Variants: u-button--quiet, u-button--danger, u-icon-button, u-icon-button--overlay
- Density: data-u-density="compact" on any container
- Labels and icons (u-icon)

## Dependencies

- design.css

## Limitations

- CSS styles the busy state but cannot stop repeat activations; ignore them in script, as UniformInteractions does for forms marked data-u-validate and for multi-step forms.
- No screen-reader (VoiceOver, NVDA) or real-device pass is recorded yet.

## Classes

- `u-cluster`
- `u-button`
- `u-button--quiet`
- `u-button--danger`
- `u-icon-button`
- `u-icon`
- `u-icon--20`
- `u-hint`

## Markup

```html
<div class="u-cluster">
  <a class="u-button" href="#buttons">Request a tour</a>
  <button class="u-button u-button--quiet" type="button">Share listing</button>
  <button class="u-button u-button--danger" type="button">Delete draft</button>
  <button class="u-icon-button" type="button" aria-label="Save to favorites">
    <svg class="u-icon u-icon--20" aria-hidden="true"><use href="dist/icons.svg#u-icon-heart" /></svg>
  </button>
</div>
<div class="u-cluster">
  <button
    class="u-button"
    type="button"
    aria-busy="true"
    aria-disabled="true"
    aria-describedby="buttons-status"
  >
    Saving…
  </button>
  <span class="u-hint" id="buttons-status" role="status">Saving your changes.</span>
  <button class="u-button" type="button" disabled>Submit</button>
  <span class="u-hint">Submit is available once every section is complete.</span>
</div>
```
