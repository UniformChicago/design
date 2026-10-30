# Popover (popover)

> Open a small non-modal panel from a button with the native popover attribute, placed next to its button.

Component. Maturity: preview. Introduced: 1.0.0. Module: app.

## Use when

A button opens a small extra panel that people read or use and then dismiss without leaving the page.

## Use instead

- `tooltip` when you only name or describe a control in a few plain words.
- `dialog` when people must decide or finish something before going on.
- `sheet` when the content is long or needs the whole phone screen.
- `context-menu` when the panel is a list of actions.

## Where it lives

A "how is this estimated?" note beside a price, a short filter group on a results bar, a quick share panel.

## What it balances

- It stays near the button, so people keep their place, but it has little room.
- It never locks the page, so it cannot demand an answer.
- The browser does the opening and closing, so it still works without a script.

## When not to use it

- For a decision people must make: use a dialog.
- For a hint that touch screens must also see: write it on the page.
- For a long form: use a sheet or its own page.

## States

- closed
- open
- light-dismissed
- no-popover-support
- flipped

## Requirements

- Use <button popovertarget="id"> and div.u-popover with that id and popover. The browser opens, closes and light-dismisses it without a script; a browser without popover support shows the content inline.
- Placement: CSS anchor positioning under @supports (below the button, flipping when it would overflow); elsewhere UniformInteractions.mount() measures and places it and follows scroll and resize. With neither it opens in the middle of the screen.
- Light dismiss shim: where a tap outside does not close it (iOS before 18.3), the script closes it after a press that started and ended outside. It is detected by behavior, not browser name.
- Menus, popovers and tooltips never lock page scroll and never trap focus. UniformInteractions.place(floating, anchor) is the placement helper.
- An optional header.u-overlay__header with h2.u-overlay__title (and a .u-overlay__close if the content needs one) gives it the family title. The panel sits 8px (--u-overlay-gap) from its opener and is at most 22rem wide. There is no caret: the panel flips to the other side of its opener, and a caret would have to follow.

## Customization

- Content

## Dependencies

- design.css
- behaviors/core.js (for placement where anchor positioning is missing)
- behaviors/popover.js (for placement where anchor positioning is missing)

## Limitations

- Non-modal only; for a decision use the dialog.
- Screen reader (VoiceOver, NVDA) and real-device passes are not recorded yet.

## Classes

- `u-button`
- `u-button--quiet`
- `u-popover`
- `u-overlay__header`
- `u-overlay__title`

## Markup

```html
<button type="button" class="u-button u-button--quiet" popovertarget="popover-price">About this price</button>
<div class="u-popover" id="popover-price" popover>
  <header class="u-overlay__header">
    <h2 class="u-overlay__title">About this price</h2>
  </header>
  <p>The example asking price, before fees. It is not an offer.</p>
</div>
```
