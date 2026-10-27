# Panel (panel)

> Group related content into a readable surface.

Component. Maturity: preview. Introduced: 1.0.0. Module: core.

## States

- default
- info
- success
- warning
- danger
- long-content

## Requirements

- Provide a heading for meaningful sections.
- Avoid nested cards when a divider would suffice.

## Customization

- Heading
- Content
- Meaning (info, success, warning, danger)

## Dependencies

- design.css

## Limitations

- A static surface: it does not collapse, drag or resize.
- Screen reader (VoiceOver, NVDA) and real-device passes are not recorded yet.

## Classes

- `u-panel`
- `u-heading`
- `u-panel--warning`

## Markup

```html
<div class="u-panel">
  <p class="u-heading">Closing checklist</p>
  <p>Four documents are tracked for The Northfield Brick Bungalow.</p>
</div>
<div class="u-panel u-panel--warning">
  <p class="u-heading">Inspection report needed</p>
  <p>Order it before the November 25 closing.</p>
</div>
```
