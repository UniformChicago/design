# Toast (toast)

> Confirm an action in a short polite notice near where it happened, with a real Undo button.

Component. Maturity: preview. Introduced: 1.0.0. Module: app.

## Use when

A short notice confirms an action that just happened, often with Undo.

## Use instead

- `feedback` when the message must stay on the page, or the server writes it.
- `dialog` when people must answer before going on.
- `review` when someone must approve or reject work before it takes effect.

## Where it lives

Home saved, search saved, message sent, listing removed with a chance to undo.

## What it balances

- It does not interrupt, yet it can vanish before it is read, so a toast with a button stays.
- Placed near the action, it is easy to link to what happened.
- Several at once become noise, so only three show.

## Contains

`button`

## When not to use it

- For an error people must fix: use feedback in the form.
- For anything they must not miss.
- Without a script: use a callout.

## States

- shown
- with-undo
- paused
- stacked
- dismissed
- long-content

## Requirements

- Call UniformInteractions.toast(message, { undo, action: { label, run }, near, timeout }). It writes into the page's one toast region (div.u-toaster role="status" aria-live="polite"; the script adds one if missing), so it is announced politely and never takes focus.
- undo adds an Undo button (a real button) that calls it and closes the toast. A toast with a button stays until it is dismissed (timeout 0), so a keyboard user can always reach Undo; a plain one leaves after 6 s (timeout sets it). The time stops while the pointer is over the region or focus is in it.
- At most three show; a fourth sends the oldest away. On a phone toasts sit at the bottom, by the thumb; from 40em the stack appears next to the element passed as near, below it or above it where it would not fit, always inside the viewport. While a modal dialog is open the region moves into it, so Undo is reachable.
- A toast floats above the page: a raised surface lifted one step, a visible edge, the elevation-3 shadow and a short rise-and-fade on enter (transform and opacity only; none under reduced motion), so it never reads as part of the layout beneath it.
- Message text is set with textContent. The button words come from the string catalog (toast.undo, toast.close).
- One placement rule: from 40em next to the element passed as near, never under a sticky header (the script keeps it below .u-shell-header and below the px length --u-overlay-offset-block-start set on .u-toaster); on a phone, or with no near, bottom-center above the safe area. The Undo button is a quiet button with primary text, a strong edge and weight 600, so it never reads as disabled.

## Customization

- Message
- Undo or one action
- near
- timeout
- Strings toast.undo and toast.close

## Dependencies

- design.css
- behaviors/core.js
- behaviors/toast.js

## Limitations

- Needs the script; a message the server renders is a callout.
- Screen reader (VoiceOver, NVDA) and real-device passes are not recorded yet.

## Classes

- `u-button`
- `u-toaster`

## Markup

```html
<button type="button" class="u-button" id="toast-archive">Archive example</button>
<div class="u-toaster" role="status" aria-live="polite"></div>
<!-- On click: UniformInteractions.toast("Example archived.", { undo: restore, near: button }) -->
```
