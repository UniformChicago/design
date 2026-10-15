# Card and listing card (card)

> Group one record on a surface, and show a property listing with its photo, price, facts and status.

Component. Maturity: preview. Introduced: 1.0.0. Module: app.

## States

- default
- selected
- saved
- unavailable
- loading
- image-failed
- long-content
- horizontal

## Requirements

- A card is an article with an optional u-card__media, then a u-card__body holding the u-card__title, u-card__meta, u-card__price, u-card__facts and u-card__actions that the record has.
- A card that opens something puts one link, u-card__link, inside its title: its ::after covers the card, so the whole card is the target and the accessible name is the title. A button inside the card (u-card__action) sits above that cover and keeps its own press, focus ring and target size; do not nest a link or button inside the title link.
- Listing card: u-card__media holds the photo (width and height attributes, alt text, loading="lazy") and an optional u-tag u-card__status; set the photo's ratio with --u-card-ratio (default 3 / 2) and the box keeps it before the image loads or when it fails. The price is a u-card__price: write the formatted price, or fill it with UniformFormat.put(element, value, { as: "currency" }) so an unknown price says so in words (set data-u-state to the returned kind when it is not "value"). The facts row is a u-card__facts list: an svg icon (aria-hidden) and the number with its word written out (3 beds), so the row reads the same with the icons missing.
- Icons are the icon family's sprite markup, <svg class="u-icon u-icon--16" aria-hidden="true"><use href="…/icons.svg#u-icon-NAME"/></svg>, sized by the row; the facts row lays out the same with the sprite missing, and the number and the word carry the meaning.
- Selected is data-u-state="selected" on the card, with a u-card__selected element that reads Selected; saved is aria-pressed on a u-card__action button whose name stays Save (a pressed layer and a check mark show it; do not also change the label); unavailable is data-u-state="unavailable" with a status tag that says why; loading is aria-busy="true" on the card with Loading in the title.
- u-card--horizontal puts the photo beside the text when the card is wide enough for two columns of 15rem.

## Customization

- Content
- --u-card-ratio
- u-card--horizontal
- data-u-density on an ancestor (body padding)

## Dependencies

- design.css
- format.js (only to format a price)

## Limitations

- The kit does not save, select or load anything: the state attributes are set by your code, and a saved or selected card needs your own persistence.
- A card holds one primary link; a second destination belongs in a button or in the page the card opens.

## Classes

- `u-stack`
- `u-grid`
- `u-card`
- `u-card__body`
- `u-card__title`
- `u-card__link`
- `u-card__meta`
- `u-card__actions`
- `u-button`
- `u-button--quiet`
- `u-card__action`
- `u-card__media`
- `u-tag`
- `u-card__status`
- `u-card__price`
- `u-card__facts`
- `u-icon`
- `u-icon--16`
- `u-card__selected`

## Markup

```html
<div class="u-stack">
  <div class="u-grid">
    <article class="u-card">
      <div class="u-card__body">
        <h3 class="u-card__title"><a class="u-card__link" href="#example-card">Example record</a></h3>
        <p class="u-card__meta">Updated 12 Oct 2026 · 3 documents</p>
        <div class="u-card__actions">
          <button type="button" class="u-button u-button--quiet u-card__action">Share</button>
        </div>
      </div>
    </article>
  </div>
  <div class="u-grid">
    <article class="u-card" data-u-state="selected">
      <div class="u-card__media">
        <img
          src="/design/gallery/img/house_exterior.jpg"
          alt="Illustrative house exterior"
          width="640"
          height="427"
          loading="lazy"
        />
        <span class="u-tag u-card__status">Pending</span>
      </div>
      <div class="u-card__body">
        <p class="u-card__price">$425,000</p>
        <h3 class="u-card__title"><a class="u-card__link" href="#example-listing">12 Example Street</a></h3>
        <p class="u-card__meta">Example City · Fictional property</p>
        <ul class="u-card__facts" aria-label="Facts">
          <li>
            <svg class="u-icon u-icon--16" aria-hidden="true" focusable="false">
              <use href="/design/icons.svg#u-icon-bed"></use>
            </svg>
            <span>3 beds</span>
          </li>
          <li>
            <svg class="u-icon u-icon--16" aria-hidden="true" focusable="false">
              <use href="/design/icons.svg#u-icon-bath"></use>
            </svg>
            <span>2 baths</span>
          </li>
          <li>
            <svg class="u-icon u-icon--16" aria-hidden="true" focusable="false">
              <use href="/design/icons.svg#u-icon-area"></use>
            </svg>
            <span>1,800 sq ft</span>
          </li>
        </ul>
        <div class="u-card__actions">
          <span class="u-card__selected">Selected</span>
          <button type="button" class="u-button u-button--quiet u-card__action" aria-pressed="true">
            Save
          </button>
        </div>
      </div>
    </article>
  </div>
</div>
```
