# Confirmation dialog (dialog)

> Review a consequential action in a native modal dialog.

Component. Maturity: preview. Introduced: 1.0.0. Module: core.

## States

- closed
- open
- cancelled
- confirmed
- long-content
- narrow

## Requirements

- Use showModal through the optional interaction controller.
- Provide aria-labelledby and an explicit cancel button.
- Initialize focus on the least destructive action.
- Focus is trapped by the native modal (showModal), Escape cancels, and focus returns to the opener on close. On a narrow screen (below 30em) the actions stack at full width in source order. u-dialog--wide allows 720px for longer content.
- Modal kit dialogs lock page scroll while open and the page reserves its scrollbar gutter so locking never shifts layout. Menus, popovers and tooltips never lock. Mark another modal dialog with data-u-scroll-lock to opt it in.

## Customization

- Title
- Description
- Action labels
- u-dialog--wide

## Dependencies

- design.css
- behaviors/core.js
- behaviors/dialog.js
- UniformInteractions.mount(document)

## Limitations

- Opening a dialog calls showModal, so it needs UniformInteractions (or your own script); without scripts the dialog stays closed and its opener stays hidden.
- Screen reader (VoiceOver, NVDA) and real-device passes are not recorded yet.

## Classes

- `u-stack`
- `u-section-heading`
- `u-hint`
- `u-button`
- `u-dialog`
- `u-actions`
- `u-button--quiet`

## Markup

```html
<div class="u-stack">
  <div>
    <h3 class="u-section-heading">Review a sample action</h3>
    <p class="u-hint">
      Open a confirmation dialog. Cancel returns you to the preview; confirm updates its status.
    </p>
  </div>
  <div><button type="button" class="u-button" data-u-dialog-open="example-dialog">Review action</button></div>
  <p class="u-hint" id="example-dialog-status" role="status">No action taken.</p>
  <noscript><p class="u-hint">Enable JavaScript to try the confirmation.</p></noscript>
</div>
<dialog
  id="example-dialog"
  class="u-dialog"
  aria-labelledby="example-dialog-title"
  aria-describedby="example-dialog-description"
>
  <h3 id="example-dialog-title" class="u-section-heading">Confirm sample action</h3>
  <p id="example-dialog-description">This demonstrates a confirmation flow. No records will be changed.</p>
  <div class="u-actions">
    <button type="button" class="u-button u-button--quiet" data-u-dialog-close autofocus>Cancel</button>
    <button type="button" class="u-button" data-u-dialog-close="confirmed">Confirm</button>
  </div>
</dialog>
```
