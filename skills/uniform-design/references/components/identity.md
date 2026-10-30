# Person or firm (identity)

> Summarize a person or organization and their relationship.

Component. Maturity: preview. Introduced: 1.0.0. Module: app.

## Use when

You show who an item belongs to.

## Used inside

`property-detail`, `searchable-collection`, `status-dashboard`

## States

- known
- pending
- long-content

## Requirements

- Use placeholder identity data in fixtures.
- Show role and relationship explicitly.

## Customization

- Name
- Relationship
- Avatar initials

## Dependencies

- design.css

## Limitations

- Shows only the data it is given; it does not verify a person or organization or fetch photos.
- Screen reader (VoiceOver, NVDA) and real-device passes are not recorded yet.

## Classes

- `u-identity`
- `u-avatar`
- `u-hint`

## Markup

```html
<div class="u-identity">
  <span class="u-avatar" aria-hidden="true">RA</span>
  <div>
    <strong>Rowan Ashgrove</strong>
    <p class="u-hint">Managing broker · Draftline Realty</p>
  </div>
</div>
```
