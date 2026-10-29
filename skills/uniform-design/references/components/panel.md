# Panel (panel)

> Group related content into a readable surface.

Component. Maturity: preview. Introduced: 1.0.0. Module: core.

## Use when

you group a few related lines into a readable surface: a checklist, a note, a status message. For one record shown as a listing use the card; for a repeated set of records use a table or a grid of cards.

## States

- default
- info
- success
- warning
- danger
- long-content

## Requirements

- Provide a heading for meaningful sections: a p.u-heading for a small group, or a real h2 (u-section-heading) when the panel starts a section of the page.
- Avoid nested cards when a divider would suffice.
- A panel is a plain block that holds its children: it sets padding, border, radius and surface and nothing about layout. Arrange panels with u-stack, u-grid or u-sidebar, not by styling the panel.
- For meaning add one modifier (u-panel--info, --success, --warning or --danger); it draws the shared marker and an edge, and the message still says it in words.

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

## Recipe: A section panel with a meaning

```html
<section class="u-panel u-panel--warning" aria-labelledby="inspection-title">
  <h2 id="inspection-title" class="u-section-heading">Inspection report needed</h2>
  <p>Order it before the November 25 closing.</p>
</section>
```
