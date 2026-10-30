# Icon (icon)

> Draw a Lucide or custom real estate glyph from the icon sprite in the current text color, at 16, 20 or 24.

Component. Maturity: preview. Introduced: 1.0.0. Module: core.

## Use when

A small picture supports a word or stands for a well-known action.

## Use instead

- `status` when the icon would report a state, which needs a word and a shape.
- `button` when the icon starts an action and needs a name and a tap target.

## Where it lives

Beside nav items and facts, inside buttons, and as the marker for a status.

## What it balances

- An icon is quick to read, but its meaning is not the same for everyone.
- The same icon must look right at 16, 20 and 24.
- A picture can imply a fact it does not prove.

## Used inside

`application-shell`, `empty`, `media-object`, `property-detail`, `search`, `viewer`

## When not to use it

- On its own, if the meaning is not obvious: add a visible label.
- To carry the only meaning of a status: pair it with words.
- As a decoration: if it adds nothing, leave it out.

## States

- decorative
- labeled
- status

## Requirements

- Use an svg with <use href> to a symbol in icons.svg, served from your own origin. The ids are u-icon-<name>; a custom glyph also has u-icon-<name>-20 and u-icon-<name>-16, drawn for those sizes.
- An icon beside words is decorative: aria-hidden="true". An icon that stands alone, or whose catalog entry is abstract: true, needs a visible label or role="img" with an aria-label; the design lint flags an abstract icon without one.
- Status pictograms (status-success, status-warning, status-danger, status-info, status-neutral, review-needed, review-approved, review-rejected) pair a shape with a glyph, and the words beside them carry the meaning.

## Customization

- Size (u-icon--16, u-icon--20, u-icon--24, or --u-icon-size)
- Stroke width of Lucide and status symbols (--u-icon-stroke, in 24-grid units)
- Color (the text color; data-u-status colors a status pictogram)

## Dependencies

- design.css
- icons.svg

## Limitations

- Custom glyphs ship at 16, 20 and 24; Lucide and status symbols ship at 24 and are scaled with an adjusted stroke at 16 and 20.
- The sprite is fetched as a same-origin file; an svg <use> cannot reference a cross-origin sprite, so a CDN page copies icons.svg next to its own pages.
- An icon never proves anything: a check mark or the status-approved pictogram records a state someone set, not a verification or an authorization.

## Classes

- `u-cluster`
- `u-icon`
- `u-icon--16`
- `u-icon--20`
- `u-icon--24`

## Markup

```html
<p class="u-cluster">
  <span class="u-cluster">
    <svg class="u-icon u-icon--16" aria-hidden="true"><use href="/design/icons.svg#u-icon-house" /></svg>
    <svg class="u-icon u-icon--20" aria-hidden="true"><use href="/design/icons.svg#u-icon-house" /></svg>
    <svg class="u-icon u-icon--24" aria-hidden="true"><use href="/design/icons.svg#u-icon-house" /></svg>
    Home
  </span>
  <span class="u-cluster">
    <svg class="u-icon u-icon--16" aria-hidden="true">
      <use href="/design/icons.svg#u-icon-listing-sold-16" />
    </svg>
    <svg class="u-icon u-icon--20" aria-hidden="true">
      <use href="/design/icons.svg#u-icon-listing-sold-20" />
    </svg>
    <svg class="u-icon u-icon--24" aria-hidden="true">
      <use href="/design/icons.svg#u-icon-listing-sold" />
    </svg>
    Sold
  </span>
</p>
<p class="u-cluster">
  <svg class="u-icon" role="img" aria-label="Homeowners association">
    <use href="/design/icons.svg#u-icon-hoa" />
  </svg>
  <span>
    <svg class="u-icon u-icon--20" data-u-status="danger" aria-hidden="true">
      <use href="/design/icons.svg#u-icon-status-danger" /></svg
    >Payment failed
  </span>
</p>
```
