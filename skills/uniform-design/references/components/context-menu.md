# Context menu (context-menu)

> Offer contextual actions through a native popover.

Component. Maturity: preview. Introduced: 1.0.0. Module: widgets.

## Use when

Actions apply to one item and you want them one press away without crowding the row.

## Use instead

- `popover` when you show information or a small form, not a list of actions.
- `button` when there are one or two actions that deserve to be always visible.
- `dialog` when the action needs a decision, explanation or confirmation.
- `select` when the person picks a value for a field, not an action.

## Where it lives

A saved home or a document row: share, save to a list, hide, report.

## What it balances

- Hiding actions keeps rows clean, but hidden actions are harder to find.
- Press and hold and right-click are quick for some, unknown to others, so a visible opener must always exist.
- Menu items must be large enough to hit on touch.

## Used inside

`map-list`

## When not to use it

- For the main action of a row: show a button.
- For actions that exist only in the menu: add a visible opener and an ordinary way to do each.
- For a long or nested set of choices: use a page or a sheet.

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
