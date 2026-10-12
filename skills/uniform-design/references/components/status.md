# Status (status)

> Communicate state with text, not color alone.

Component. Maturity: preview. Introduced: 1.0.0. Module: core.

## States

- neutral
- attention
- complete

## Requirements

- Do not infer verification or authorization from a status color.

## Customization

- Text
- Documented status variants

## Dependencies

- design.css

## Limitations

- A static marker: it does not update itself, and its color or wording is not proof of verification or authorization.

## Classes

- `u-tag`
- `u-tag--ok`
- `u-tag--warn`

## Markup

```html
<span class="u-tag">Neutral</span>
<span class="u-tag u-tag--ok">Final</span>
<span class="u-tag u-tag--warn">Inbox</span>
```
