# Feedback (feedback)

> Explain an outcome or recovery action in a static message whose status never rests on color alone.

Component. Maturity: preview. Introduced: 1.0.0. Module: core.

## Use when

You tell the person what happened or what to do next in a message that stays on the page.

## Use instead

- `toast` when a short note after an action may fade away.
- `dialog` when the person must decide before going on.
- `empty` when a whole area has nothing to show.
- `status` when you label one record with a small word.

## Where it lives

A saved search confirmation, a warning that a listing changed, an error above a form.

## What it balances

- The message must be seen, yet it should not block the work.
- The kind of message must not rest on color alone.
- A message needs a next step, or it only worries people.

## Used inside

`component-states`

## When not to use it

- For a message that disappears by itself: use a toast.
- For a choice that must be made: use a dialog.
- For a label on one record: use status.

## States

- informational
- success
- warning
- error
- long-content
- narrow

## Requirements

- Describe what happened and what the user can do next.
- Pick the variant by meaning: u-callout (info), u-callout--success, u-callout--warning or u-callout--danger. Each draws its status marker (rounded square i, circle check, triangle !, octagon x), one shared line-icon marker and a stripe in its role color; the words carry the meaning and the marker is decorative.
- Use live announcements for dynamic events only: a callout added after an action goes in a role="status" (or, for a failure the user caused, role="alert") container; a toast is the transient alternative.

## Customization

- Message
- Recovery action (u-actions)
- Variant

## Dependencies

- design.css

## Limitations

- A callout is static: it cannot be dismissed and announces itself only if the application puts it in a live region.
- Screen reader (VoiceOver, NVDA) and real-device passes are not recorded yet.

## Classes

- `u-callout`
- `u-callout--success`
- `u-callout--warning`
- `u-callout__lead`
- `u-callout__action`
- `u-button`
- `u-button--quiet`
- `u-callout--danger`

## Markup

```html
<p class="u-callout">Showings start Saturday at 10:00 AM.</p>
<p class="u-callout u-callout--success">Offer saved for The Northfield Brick Bungalow.</p>
<div class="u-callout u-callout--warning">
  <strong class="u-callout__lead">Two documents expire this week.</strong>
  <p>Renew them before the closing date.</p>
  <div class="u-callout__action"><a class="u-button u-button--quiet" href="#">Review documents</a></div>
</div>
<p class="u-callout u-callout--danger">The inspection report could not be attached.</p>
```
