# Tag and status (status)

> Label a record with a short tag; a status tag carries its status marker as well as its color.

Component. Maturity: preview. Introduced: 1.0.0. Module: core.

## States

- neutral
- success
- warning
- danger
- info
- long-content

## Requirements

- Do not infer verification or authorization from a status color.
- A plain u-tag is a neutral label with no marker. u-tag--ok, u-tag--warn, u-tag--danger and u-tag--info take their meaning role's color and always draw that role's status marker (circle check, triangle !, octagon x, square i), so status never rests on color alone; the words carry the meaning.
- No tag has an outline. A plain u-tag sits on a soft neutral fill (--u-color-neutral-container); a status tag sits on a soft wash of its role (--u-color-success-container, warning-, danger-, info-), in a table cell, a list row, a card or alone. The system solves each status color's text and glyph against its wash to WCAG AA in every brand, mode and contrast. In forced colors the fill is gone, so the tag draws a border in the text color.
- A tag never breaks inside a word: a long label wraps only between words, and a one-word tag keeps its width in a narrow table cell.
- Any other element colored by a status role needs a .u-status marker, a status icon or a trend shape beside its words; the design lint (rule status-glyph) flags one that has none.

## Customization

- Text
- Status variants (ok, warn, danger, info)

## Dependencies

- design.css

## Limitations

- A static marker: it does not update itself, and its color or wording is not proof of verification or authorization.
- A tag wider than its container wraps onto more lines; keep tags to a word or two.
- Screen reader (VoiceOver, NVDA) and real-device passes are not recorded yet.

## Classes

- `u-tag`
- `u-tag--ok`
- `u-tag--warn`
- `u-tag--danger`
- `u-tag--info`

## Markup

```html
<span class="u-tag">Neutral</span>
<span class="u-tag u-tag--ok">Final</span>
<span class="u-tag u-tag--warn">Inbox</span>
<span class="u-tag u-tag--danger">Expired</span>
<span class="u-tag u-tag--info">Draft</span>
```
