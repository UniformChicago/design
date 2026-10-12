# Feedback (feedback)

> Explain an outcome or recovery action.

Component. Maturity: preview. Introduced: 1.0.0. Module: core.

## States

- informational
- error

## Requirements

- Describe what happened and what the user can do next.
- Use live announcements for dynamic events only.

## Customization

- Message
- Recovery action

## Dependencies

- design.css

## Limitations

- A callout is static: it cannot be dismissed and announces itself only if the application puts it in a live region.

## Classes

- `u-callout`
- `u-callout--danger`

## Markup

```html
<p class="u-callout">Audit chain verified: 42 entries.</p>
<p class="u-callout u-callout--danger">Audit chain broken at entry 17.</p>
```
