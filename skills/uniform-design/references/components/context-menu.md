# Context menu (context-menu)

> Offer contextual actions through a native popover.

Component. Maturity: preview. Introduced: 1.0.0. Module: widgets.

## Use when

An item has several secondary actions.

## Use instead

- `button` when the action is the main one.

## Used inside

`map-list`

## States

- closed
- open
- disabled
- held
- keyboard
- right-to-left

## Requirements

- Load widgets.css and context-menu.js; call UniformContextMenu.mount(root).
- Use named buttons with menuitem roles and data-u-context-action. Handle uniform:context-action on the trigger.
- Provide a visible opener and equivalent ordinary actions. Browser context menus remain available outside opted-in controls.
- A touch or pen press held for 500 ms opens the menu while the finger is still down; moving more than 10 px or lifting first cancels it. Right-click, the ContextMenu key, Shift+F10 and the visible opener keep working.
- Arrow keys, Home and End move between items; Escape closes and returns focus to the trigger; Tab closes the menu. Items are at least the coarse target tall on touch, and the focused item is outlined in forced colors.
- Shares the overlay family's surface, elevation and radius (--u-overlay-* in dialog.css). Choose a menu for actions on one item.

## Customization

- Actions
- Labels

## Dependencies

- design.css
- widgets.css
- context-menu.js

## Limitations

- Screen reader (VoiceOver, NVDA) and real-device passes are not recorded yet.

## Classes

- `u-button`
- `u-context-menu`
- `u-hint`

## Markup

```html
<button type="button" class="u-button" data-u-context-menu="example-context" data-u-context-open>
  Open actions
</button>
<div id="example-context" class="u-context-menu" popover="manual" role="menu" aria-label="Listing actions">
  <button type="button" role="menuitem" tabindex="-1" data-u-context-action="review">Review offer</button>
  <button type="button" role="menuitem" tabindex="-1" disabled>Withdraw listing</button>
</div>
<p class="u-hint">Right-click the button, use Shift+F10, or open its actions directly.</p>
<p class="u-hint" id="example-context-status" role="status">No action taken.</p>
```
