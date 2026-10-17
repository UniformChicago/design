# Panel (panel)

> Group related content into a readable surface.

Component. Maturity: preview. Introduced: 1.0.0. Module: core.

## States

- default
- accent
- long-content

## Requirements

- Provide a heading for meaningful sections.
- Avoid nested cards when a divider would suffice.

## Customization

- Heading
- Content
- Accent variant

## Dependencies

- design.css

## Limitations

- A static surface: it does not collapse, drag or resize.
- Screen reader (VoiceOver, NVDA) and real-device passes are not recorded yet.

## Classes

- `u-panel`
- `u-heading`
- `u-panel--accent`

## Markup

```html
<div class="u-panel">
  <p class="u-heading">Panel</p>
  <p>A surface for grouped content.</p>
</div>
<div class="u-panel u-panel--accent">
  <p class="u-heading">Accent panel</p>
  <p>The accent edge marks the primary panel on a page.</p>
</div>
```
