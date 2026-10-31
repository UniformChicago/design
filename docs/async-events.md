# Async events

Three kit events let your application make an action asynchronous. Two of them share one hook, and the third
hands back results instead.

| Event                     | Fired on  | Hook                  | The promise means          |
| ------------------------- | --------- | --------------------- | -------------------------- |
| `uniform:submit`          | the form  | `detail.waitUntil(p)` | the send is done           |
| `uniform:review`          | the bar   | `detail.waitUntil(p)` | the decision is confirmed  |
| `uniform:combobox-search` | the combo | `detail.respond(r)`   | the suggestions themselves |

`waitUntil(promise)` is the platform's name (from `ExtendableEvent`): the action finishes when the promise
settles. Call it more than once and every promise is waited for; one rejection fails the action. `wait(promise)`
on `uniform:submit` is the deprecated pre-1.0 name for the same hook and behaves identically; use `waitUntil`.

`respond(result)` keeps its own name on purpose. It does not report completion, it delivers a value: the list
(or a promise of the list) the popup shows. A hook named `waitUntil` would suggest the answer is thrown away.
If you give it nothing, the combobox falls back to its datalist.

## What each contract does

**Form submit** (`uniform:submit`)

- Cancelled by: nothing a user does (Escape does nothing). Only dispose.
- A rejection: releases the button, shows `validation.failed` in the form's own status (the `[role=status]` in `.u-form-footer`, else the first one no field or file row owns), keeps the key (a retry
  repeats it) and fires `uniform:submit-error`.
- A repeat press while pending: ignored. Nothing is dispatched and focus stays on the busy button.
- Dispose while pending: the button is released at once. The late result is ignored: no key rotation, no
  message, no error event.
- A late response: ignored after dispose.

**Review decision and Undo** (`uniform:review`)

- Cancelled by: nothing a user does (Escape does nothing). Only dispose.
- A rejection: Approve or Reject return to pending with `review.failed` in the status line and the same key.
  Undo returns to the decided state with `review.undoFailed` in a new toast that offers Undo again, with the
  same key.
- A repeat press while pending: ignored. The buttons are hidden while `data-u-state="applying"`, and a click
  that reaches the bar anyway does nothing.
- Dispose while pending: the bar returns to its earlier state at once (pending, or the decided state for
  Undo). The late result is ignored.
- A late response: ignored after dispose.

**Combobox search** (`uniform:combobox-search`)

- Cancelled by: a new input (the old request's `detail.signal` aborts), Escape (aborts and closes the popup)
  and dispose.
- A rejection: shows `combobox.error`, or `combobox.offline` when the browser is offline, in the popup and the
  status line. An `AbortError` is silent.
- A repeat press while pending: typing again is a new query. The old request is aborted and its reply dropped.
- Dispose while pending: the request is aborted and the popup removed.
- A late response: dropped. After a newer query, Escape or dispose, nothing is shown and the popup does not
  reopen.

## Undo

Undo goes through the same path as Approve and Reject. The listener sees `uniform:review` with
`decision: "undo"` and may call `waitUntil(promise)`. Until it settles the bar shows `data-u-state="applying"`
with the `review.undoing` string and the decision is kept. On success the bar returns to pending and says
`review.undone`. On failure the bar is back in the decided state with `review.undoFailed`, and the Undo toast is
offered again with the same key, so the retry is safe to repeat. A listener that cancels the event leaves the
decision standing.
