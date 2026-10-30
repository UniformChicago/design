# Agent review (review)

> Review work an AI agent did on someone's behalf: approve, edit or reject with the effect stated first, see what changed, see who produced it, and undo an approval.

Component. Maturity: preview. Introduced: 1.0.0. Module: app.

## Use when

An AI agent did work for someone and they approve, edit or reject it, seeing what changed.

## Use instead

- `dialog` when there is no work to compare, only a question to answer.
- `feedback` when you only tell people something happened.
- `toast` when a small action is confirmed and needs only an Undo.

## Where it lives

A drafted email to a buyer, an updated listing description, a batch of data fixes an agent proposes.

## What it balances

- One tap should be enough, but people must read the effect before they tap.
- Undo makes approving safe, yet the real send waits until the window ends.
- Showing every change is honest, and a long diff is tiring.

## Contains

`button`, `status`

## Used inside

`status-dashboard`

## When not to use it

- For work a person did themselves: there is nothing to review.
- For a plain yes-or-no question: use a dialog.
- When the effect cannot be stated first or undone, and nothing is queued.

## States

- pending
- applying
- approved
- rejected
- needs-review
- inline
- split
- stacked
- long-content

## Requirements

- Review bar (u-review): Approve, Edit and Reject are real buttons marked data-u-review="approve|edit|reject"; each has a sentence under it (u-review__effect, from the adopter) that states its effect before the click, and the button names it with aria-describedby, for example "Approve: sends the email to 3 recipients". Without the script the buttons still submit nothing; the adopter wires them.
- The script raises a cancelable uniform:review event on the bar, detail { decision, key, waitUntil(promise) }; key is an idempotency key, replaced after each applied decision and kept after a failure. Approve and Reject apply at once (data-u-state="approved" or "rejected") and the toast shows Undo for data-u-undo milliseconds (default 10000); data-u-applied is the approve sentence (default "Approved."), and when the window closes the status line drops its Undo wording. Undo raises decision "undo" and the bar returns to pending. The window pauses while focus is in the bar or toast. A listener that must confirm first calls event.detail.waitUntil(promise), for approve, reject and undo alike: the bar is data-u-state="applying" until it settles, then applies, or on rejection returns to its earlier state (pending; after a failed Undo, the decided state with the review.undoFailed message and Undo offered again) with the same key. A press while applying is ignored, nothing a user does (Escape included) cancels it, dispose restores the earlier state at once and a late settle is ignored. Edit changes no state. Focus moves to the status line after a decision; the toast is the live announcement.
- Apply plus undo for email: apply the approval at once in the interface and hold the actual send in an outbox for at least the Undo window; Undo cancels the queued send. Say so in the effect or applied text, with the same number of seconds as data-u-undo.
- Diff (u-diff): insertions are <ins class="u-diff__ins"> and deletions <del class="u-diff__del">, each with a visible + or − glyph, an underline or strike-through and a wash, and a .u-sr "Added:" or "Removed:" label in the markup, so a change never rests on color. u-diff--split puts u-diff__side Before and After next to each other; inline puts them in one u-diff__text; a u-diff__field row is name, before, after. Both stack when the container is narrower than 36rem.
- Provenance (u-provenance): who or what produced a value (u-provenance__who, such as "Drafted by agent" or "Edited by you"), an optional u-provenance__source and a <time class="u-provenance__time" datetime>. The script rewrites the time with Intl.DateTimeFormat in the page's language; the markup's own text shows without it.
- Needs review is the attribute data-u-needs-review on a u-diff__field, a u-review__item, a u-card or a table row: an edge on the inline start, with a u-tag u-tag--warn u-review-mark inside that draws the warning glyph and says "Needs review". Status never rests on color alone.

## Customization

- Effect sentences and button labels
- data-u-undo (Undo window, ms) and data-u-applied (applied sentence)
- Provenance wording and time
- Strings review.applied, review.rejected, review.undone, review.applying and review.failed

## Dependencies

- design.css
- behaviors/core.js
- behaviors/toast.js
- behaviors/review.js

## Limitations

- The kit does not apply, send, queue or undo anything: the adopter's listener for uniform:review does, and its outbox must outlast the Undo window.
- A diff is marked up by the adopter; the kit does not compute differences.
- Needs the script for events, the toast and time formatting; the markup renders without it.
- Screen reader (VoiceOver, NVDA) and real-device passes are not recorded yet.

## Classes

- `u-review`
- `u-review__title`
- `u-provenance`
- `u-provenance__who`
- `u-provenance__source`
- `u-provenance__time`
- `u-review__actions`
- `u-review__action`
- `u-button`
- `u-review__effect`
- `u-button--quiet`
- `u-button--danger`
- `u-review__status`
- `u-review__item`
- `u-tag`
- `u-tag--warn`
- `u-review-mark`
- `u-diff`
- `u-diff__text`
- `u-diff__del`
- `u-sr`
- `u-diff__ins`
- `u-diff--split`
- `u-diff__side`
- `u-diff__label`
- `u-diff__field`
- `u-diff__name`
- `u-diff__before`
- `u-diff__after`

## Markup

```html
<!-- Review bar. The effect sentences are the adopter's own text. data-u-undo is the Undo window in milliseconds
     (10000 is 10 seconds) and the applied sentence must say the same time. Sending email: the server queues the
     message in an outbox and waits at least the Undo window so undo works; the event fires at once, the send
     does not. A listener that must confirm first calls event.detail.waitUntil(promise). -->
<section
  class="u-review"
  aria-labelledby="review-title"
  data-u-undo="10000"
  data-u-applied="Approved. The email waits 10 seconds before it sends, so you can undo it."
>
  <h2 class="u-review__title" id="review-title">Reply drafted by the agent</h2>
  <p class="u-provenance" data-u-source="agent">
    <span class="u-provenance__who">Drafted by agent</span>
    <span class="u-provenance__source">Inbox thread</span>
    <time class="u-provenance__time" datetime="2026-10-26T14:05:00Z">Oct 26, 2026, 14:05 UTC</time>
  </p>
  <div class="u-review__actions" role="group" aria-label="Review actions">
    <div class="u-review__action">
      <button type="button" class="u-button" data-u-review="approve" aria-describedby="review-approve">
        Approve
      </button>
      <p class="u-review__effect" id="review-approve">Approve: sends the email to 3 recipients</p>
    </div>
    <div class="u-review__action">
      <button
        type="button"
        class="u-button u-button--quiet"
        data-u-review="edit"
        aria-describedby="review-edit"
      >
        Edit
      </button>
      <p class="u-review__effect" id="review-edit">Edit: opens the draft; nothing is sent</p>
    </div>
    <div class="u-review__action">
      <button
        type="button"
        class="u-button u-button--danger"
        data-u-review="reject"
        aria-describedby="review-reject"
      >
        Reject
      </button>
      <p class="u-review__effect" id="review-reject">Reject: discards the draft; nothing is sent</p>
    </div>
  </div>
  <p class="u-review__status" role="status"></p>
</section>

<!-- Needs review on a row and a field: the opt-in attribute is data-u-needs-review, the marker carries the glyph and the words. -->
<ul>
  <li class="u-review__item" data-u-needs-review>
    <span class="u-tag u-tag--warn u-review-mark">Needs review</span>
    Price changed on 12 Elm Street
    <span class="u-provenance" data-u-source="you">
      <span class="u-provenance__who">Edited by you</span>
      <time class="u-provenance__time" datetime="2026-10-26T09:30:00Z">Oct 26, 2026, 09:30 UTC</time>
    </span>
  </li>
</ul>

<!-- Inline diff of text, then side by side, then field changes. -->
<div class="u-diff" role="group" aria-label="Changes to the subject line">
  <p class="u-diff__text">
    Offer for
    <del class="u-diff__del"><span class="u-sr">Removed: </span>14 Oak Avenue</del>
    <ins class="u-diff__ins"><span class="u-sr">Added: </span>12 Elm Street</ins>
    is attached
  </p>
</div>

<div class="u-diff u-diff--split" role="group" aria-label="Changes to the listing description">
  <div class="u-diff__side">
    <p class="u-diff__label">Before</p>
    <p class="u-diff__text">
      Bright two-bedroom with
      <del class="u-diff__del"><span class="u-sr">Removed: </span>a small yard</del>.
    </p>
  </div>
  <div class="u-diff__side">
    <p class="u-diff__label">After</p>
    <p class="u-diff__text">
      Bright two-bedroom with
      <ins class="u-diff__ins"><span class="u-sr">Added: </span>a fenced yard</ins>.
    </p>
  </div>
</div>

<div class="u-diff" role="group" aria-label="Changes to listing fields">
  <div class="u-diff__field" data-u-needs-review>
    <p class="u-diff__name">List price <span class="u-tag u-tag--warn u-review-mark">Needs review</span></p>
    <p class="u-diff__before">
      <del class="u-diff__del"><span class="u-sr">Removed: </span>$425,000</del>
    </p>
    <p class="u-diff__after">
      <ins class="u-diff__ins"><span class="u-sr">Added: </span>$415,000</ins>
    </p>
  </div>
</div>
```
