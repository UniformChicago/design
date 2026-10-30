# Panel (panel)

> Group related content into a readable surface.

Component. Maturity: preview. Introduced: 1.0.0. Module: core.

## Use when

You group a few related lines of content on one readable surface.

## Use instead

- `card` when the group is one record that people scan in a list and open.
- `table` when you show a repeated set of records.
- `facts` when the group is only labels and values.

## Where it lives

A saved-search summary, a note beside a listing, a notice about a deadline, a calculator's result box.

## What it balances

- A surface helps the eye group things, but too many boxes make a page noisy.
- A meaning color helps scanning, yet the words must still say it alone.

## Used inside

`calculator`

## When not to use it

- Inside another panel: a divider is enough.
- For one record in a list: use a card.
- To lay out the page: arrange panels with layout classes instead.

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
