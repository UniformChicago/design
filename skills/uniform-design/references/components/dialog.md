# Confirmation dialog (dialog)

> Review a consequential action in a native modal dialog.

Component. Maturity: preview. Introduced: 1.0.0. Module: core.

## Use when

A person must confirm, cancel or answer one question before anything else on the page can go on.

## Use instead

- `sheet` when the task is longer than a question, such as filling a short form beside the page.
- `toast` when you only report a result, such as a saved search, and nothing is asked.
- `feedback` when the message belongs in the page and should stay while people read on.

## Where it lives

Confirming a tour request, removing a saved search, withdrawing an offer or discarding an unsent message: moments where a mistaken tap costs the buyer or agent something.

## What it balances

- Stopping people protects them from a costly mistake, but every stop slows the normal path.
- The question must make sense without reading the page behind it.
- Cancel has to be as easy to reach as the confirming button.

## Contains

`button`

## Used inside

`component-states`, `property-detail`

## When not to use it

- For routine, easily undone actions: do it and offer an undo in a toast.
- For long forms or browsing a list: use a sheet, which keeps the page in view.
- For a message that needs no answer: use a note in the page.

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
- Without a script the opener does nothing and the dialog stays closed. Mark the opener hidden (the script reveals it when it mounts) and give script-free readers a way to the same content: a <noscript> link, or an <a href="#section"> beside the button that points at an in-page section holding what the dialog would show.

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
    <h3 class="u-section-heading">Review an offer</h3>
    <p class="u-hint">Accepting an offer asks for confirmation first.</p>
  </div>
  <div class="u-actions">
    <button type="button" class="u-button" data-u-dialog-open="example-dialog">Review offer</button>
    <button type="button" class="u-button u-button--danger" data-u-dialog-open="example-dialog-danger">
      Delete draft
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
    <h2 id="example-dialog-title" class="u-overlay__title">Accept this offer?</h2>
    <button type="button" class="u-icon-button u-overlay__close" data-u-dialog-close aria-label="Close">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
        <path d="M18 6L6 18M6 6l12 12" />
      </svg>
    </button>
  </header>
  <p id="example-dialog-description">Accept the $638,000 counter offer on The Northfield Brick Bungalow.</p>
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
      <span class="u-status" data-u-status="danger" aria-hidden="true"></span>Delete this draft listing?
    </h2>
    <button type="button" class="u-icon-button u-overlay__close" data-u-dialog-close aria-label="Close">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
        <path d="M18 6L6 18M6 6l12 12" />
      </svg>
    </button>
  </header>
  <p id="example-dialog-danger-description">
    The draft listing and its notes are removed. This cannot be undone.
  </p>
  <footer class="u-overlay__footer">
    <button type="button" class="u-button u-button--quiet" data-u-dialog-close autofocus>Keep draft</button>
    <button type="button" class="u-button u-button--danger" data-u-dialog-close="deleted">
      Delete draft
    </button>
  </footer>
</dialog>
```

## Recipe: Opener with a script-free fallback

The button is hidden in the markup and shown by UniformInteractions.mount; without a script the visitor sees the link to the same details on the page.

```html
<section id="offer-details" class="u-panel">
  <h2 class="u-section-heading">Offer details</h2>
  <p>Accepting the counter offer asks for confirmation first.</p>
  <button type="button" class="u-button" data-u-dialog-open="offer-dialog" hidden>Review offer</button>
  <noscript><a class="u-button" href="#offer-details">Read the offer details</a></noscript>
</section>
<dialog id="offer-dialog" class="u-dialog" aria-labelledby="offer-dialog-title">
  <header class="u-overlay__header">
    <h2 id="offer-dialog-title" class="u-overlay__title">Accept this offer?</h2>
  </header>
  <p>The counter offer is final once you confirm.</p>
  <footer class="u-overlay__footer">
    <button type="button" class="u-button u-button--quiet" data-u-dialog-close autofocus>Cancel</button>
    <button type="button" class="u-button" data-u-dialog-close="confirmed">Confirm</button>
  </footer>
</dialog>
```
