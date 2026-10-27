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

- Overlay family (dialog.css): a titled overlay uses the shared header (header.u-overlay__header holding h2.u-overlay__title, one type role, and an optional .u-icon-button.u-overlay__close at the inline end) and the shared footer (footer.u-overlay__footer: a quiet secondary, then the primary at the inline end; sticky above the safe area, full width on a phone). Surface, elevation, radius, enter motion and gap come from the --u-overlay-* custom properties.
- Use showModal through the optional interaction controller.
- Provide aria-labelledby and an explicit cancel button.
- Initialize focus on the least destructive action.
- Focus is trapped by the native modal (showModal), Escape cancels, and focus returns to the opener on close. On a narrow screen (below 30em) the footer's buttons stack at full width in source order. u-dialog--wide allows 720px for longer content.
- Modal kit dialogs lock page scroll while open and the page reserves its scrollbar gutter so locking never shifts layout. Menus, popovers and tooltips never lock. Mark another modal dialog with data-u-scroll-lock to opt it in.
- Destructive: add u-dialog--danger and role="alertdialog", put the shared danger marker (.u-status, data-u-status="danger") in the title, label the primary with the verb and the object it acts on ("Delete sample") as a u-button--danger, and keep the quiet cancel as the autofocus action.

## Customization

- Title
- Description
- Action labels
- u-dialog--wide
- u-dialog--danger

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
- `u-actions`
- `u-button`
- `u-button--danger`
- `u-dialog`
- `u-overlay__header`
- `u-overlay__title`
- `u-icon-button`
- `u-overlay__close`
- `u-overlay__footer`
- `u-button--quiet`
- `u-dialog--danger`
- `u-status`

## Markup

```html
<div class="u-stack">
  <div>
    <h3 class="u-section-heading">Review a sample action</h3>
    <p class="u-hint">
      Open a confirmation dialog. Cancel returns you to the preview; confirm updates its status.
    </p>
  </div>
  <div class="u-actions">
    <button type="button" class="u-button" data-u-dialog-open="example-dialog">Review action</button>
    <button type="button" class="u-button u-button--danger" data-u-dialog-open="example-dialog-danger">
      Delete sample
    </button>
  </div>
  <p class="u-hint" id="example-dialog-status" role="status">No action taken.</p>
  <noscript><p class="u-hint">Enable JavaScript to try the confirmation.</p></noscript>
</div>
<dialog
  id="example-dialog"
  class="u-dialog"
  aria-labelledby="example-dialog-title"
  aria-describedby="example-dialog-description"
>
  <header class="u-overlay__header">
    <h2 id="example-dialog-title" class="u-overlay__title">Confirm sample action</h2>
    <button type="button" class="u-icon-button u-overlay__close" data-u-dialog-close aria-label="Close">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
        <path d="M18 6L6 18M6 6l12 12" />
      </svg>
    </button>
  </header>
  <p id="example-dialog-description">This demonstrates a confirmation flow. No records will be changed.</p>
  <footer class="u-overlay__footer">
    <button type="button" class="u-button u-button--quiet" data-u-dialog-close autofocus>Cancel</button>
    <button type="button" class="u-button" data-u-dialog-close="confirmed">Confirm</button>
  </footer>
</dialog>
<dialog
  id="example-dialog-danger"
  class="u-dialog u-dialog--danger"
  role="alertdialog"
  aria-labelledby="example-dialog-danger-title"
  aria-describedby="example-dialog-danger-description"
>
  <header class="u-overlay__header">
    <h2 id="example-dialog-danger-title" class="u-overlay__title">
      <span class="u-status" data-u-status="danger" aria-hidden="true"></span>Delete this sample?
    </h2>
    <button type="button" class="u-icon-button u-overlay__close" data-u-dialog-close aria-label="Close">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
        <path d="M18 6L6 18M6 6l12 12" />
      </svg>
    </button>
  </header>
  <p id="example-dialog-danger-description">
    The sample listing and its notes are removed. This cannot be undone.
  </p>
  <footer class="u-overlay__footer">
    <button type="button" class="u-button u-button--quiet" data-u-dialog-close autofocus>Keep sample</button>
    <button type="button" class="u-button u-button--danger" data-u-dialog-close="deleted">
      Delete sample
    </button>
  </footer>
</dialog>
```
