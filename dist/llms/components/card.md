# Card and listing card (card)

> Group one record on a surface, and show a property listing with its photo, price, facts and status.

Component. Maturity: preview. Introduced: 1.0.0. Module: app.

## Use when

You show one home or one record as a tile that people scan in a list and open with a single tap.

## Use instead

- `facts` when the home is already open and its details need a plain list, not a tile.
- `table` when people compare many records by column and sort them.
- `panel` when you group a few lines of text that are not a record, such as a note or a checklist.

## Where it lives

The search results, the saved homes list, the map's result list and the similar-homes strip on a listing page: anywhere a buyer scans many homes quickly.

## What it balances

- The photo sells the home, but the price and status must still read when the photo is missing.
- The whole tile is one target, yet save and menu buttons must keep their own taps.
- Every tile in a row should look alike, while listings differ in how much they have to say.

## Contains

`status`

## Used inside

`layout`, `map-list`, `property-detail`

## When not to use it

- For a home that is already open: use its detail page and a facts list.
- For comparing numbers across many homes: a table reads faster.
- As a button: a card with no link or action is just a panel.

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
- A card with no photo yet puts a u-card__placeholder in u-card__media instead of the img: an inline svg.u-card__placeholder-art (aria-hidden, drawn in currentColor, so it follows the theme) and a span with the label as real text, such as "Add listing photo". The box keeps its ratio, so adding the image later moves nothing; replace the placeholder with the img.
- A card that opens something puts one link, u-card__link, inside its title: its ::after covers the card, so the whole card is the target and the accessible name is the title. A button inside the card (u-card__action) sits above that cover and keeps its own press, focus ring and target size; do not nest a link or button inside the title link.
- Listing card: one card for a property wherever it appears (docs, catalog, Playground, map list). Top to bottom: u-card__media holds the photo (width and height attributes, alt text, loading="lazy") at --u-card-ratio 4 / 3 and, optionally, a u-card__tools row of u-icon-button u-icon-button--overlay buttons (save, a menu); then the body: a u-card__head with the u-card__price (the largest text, tabular figures) and the u-tag u-card__status (Active u-tag--ok, Pending u-tag--warn, Under contract u-tag--info, the other statuses a plain tag); the u-card__facts line (3 bd · 2 ba · 1,400 sq ft: one li each, the unit in an abbr with its word as title, the separator drawn by the card); the u-card__title with the one u-card__link; and a quiet u-card__meta neighborhood. The card has no button of its own: the whole card is the link. The photo carries no caption. The sample tag applies only to sample or AI-generated photos: then one u-tag u-card__sample ("AI-generated sample") after the details says so, or the page shows one footnote instead and leaves the tag out. A listing with real photographs of the property takes no tag and no footnote; leave u-card__sample out. Write the price formatted, or fill it with UniformFormat.put(element, value, { as: "currency" }) so an unknown price says so in words (set data-u-state to the returned kind when it is not "value").
- Facts are words, not icons: the row reads the same with no sprite. An icon used elsewhere in the card is the icon family's sprite markup, <svg class="u-icon" aria-hidden="true"><use href="…/icons.svg#u-icon-NAME"/></svg>.
- Selected is data-u-state="selected" on the card, with a u-card__selected element that reads Selected; saved is aria-pressed on a u-card__action button whose name stays Save (a pressed layer and a check mark show it; do not also change the label); unavailable is data-u-state="unavailable" with a status tag that says why; loading is aria-busy="true" on the card with Loading in the title.
- u-card--horizontal is the compact row for map and list results: the photo at the start, 32% of the card between 180px and 320px, 16:10, the details beside it. A card too narrow for both puts the details under the photo.

## Customization

- Content
- --u-card-ratio (default 4 / 3)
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
- `u-card__tools`
- `u-icon-button`
- `u-icon-button--overlay`
- `u-icon`
- `u-card__head`
- `u-card__price`
- `u-tag`
- `u-card__status`
- `u-tag--ok`
- `u-card__facts`
- `u-card__sample`
- `u-tag--warn`
- `u-card__selected`
- `u-card--horizontal`
- `u-tag--info`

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
    <article class="u-card">
      <div class="u-card__media">
        <img
          src="/design/media/townhouse/exterior-960.jpg"
          alt="Architectural blueprint of a new-build 3-story townhouse in brick and charcoal fiber-cement with rooftop deck"
          width="960"
          height="720"
          loading="lazy"
        />
        <div class="u-card__tools">
          <button
            type="button"
            class="u-icon-button u-icon-button--overlay"
            aria-pressed="false"
            aria-label="Save The Charcoal &amp; Brick Rowhouse"
          >
            <svg class="u-icon" aria-hidden="true" focusable="false">
              <use href="/design/icons.svg#u-icon-bookmark"></use>
            </svg>
          </button>
        </div>
      </div>
      <div class="u-card__body">
        <div class="u-card__head">
          <p class="u-card__price">$765,000</p>
          <span class="u-tag u-card__status u-tag--ok">Active</span>
        </div>
        <ul class="u-card__facts">
          <li>3 <abbr title="bedrooms">bd</abbr></li>
          <li>2.5 <abbr title="bathrooms">ba</abbr></li>
          <li>2,100 sq ft</li>
        </ul>
        <h3 class="u-card__title">
          <a class="u-card__link" href="#example-listing">The Charcoal &amp; Brick Rowhouse</a>
        </h3>
        <p class="u-card__meta">Canal District</p>
        <span class="u-tag u-card__sample">AI-generated sample</span>
      </div>
    </article>
    <article class="u-card" data-u-state="selected">
      <div class="u-card__media">
        <img
          src="/design/media/bungalow/exterior-front-960.jpg"
          alt="Architectural blueprint elevation of a 1920s brick bungalow with limestone trim, front porch, and bay window"
          width="960"
          height="720"
          loading="lazy"
        />
        <div class="u-card__tools">
          <button
            type="button"
            class="u-icon-button u-icon-button--overlay"
            aria-pressed="false"
            aria-label="Save The Northfield Brick Bungalow"
          >
            <svg class="u-icon" aria-hidden="true" focusable="false">
              <use href="/design/icons.svg#u-icon-bookmark"></use>
            </svg>
          </button>
        </div>
      </div>
      <div class="u-card__body">
        <div class="u-card__head">
          <p class="u-card__price">$645,000</p>
          <span class="u-tag u-card__status u-tag--warn">Pending</span>
        </div>
        <ul class="u-card__facts">
          <li>3 <abbr title="bedrooms">bd</abbr></li>
          <li>2 <abbr title="bathrooms">ba</abbr></li>
          <li>1,400 sq ft</li>
        </ul>
        <h3 class="u-card__title">
          <a class="u-card__link" href="#example-listing-2">The Northfield Brick Bungalow</a>
        </h3>
        <p class="u-card__meta">Maple Grove Park</p>
        <span class="u-tag u-card__sample">AI-generated sample</span>
        <span class="u-card__selected">Selected</span>
      </div>
    </article>
  </div>
  <div class="u-stack">
    <article class="u-card u-card--horizontal">
      <div class="u-card__media">
        <img
          src="/design/media/condo/exterior-960.jpg"
          alt="Architectural blueprint elevation of a 1990s mid-rise residential condominium building"
          width="960"
          height="720"
          loading="lazy"
        />
        <div class="u-card__tools">
          <button
            type="button"
            class="u-icon-button u-icon-button--overlay"
            aria-pressed="false"
            aria-label="Save The Lakeshore Mid-Rise Residence"
          >
            <svg class="u-icon" aria-hidden="true" focusable="false">
              <use href="/design/icons.svg#u-icon-bookmark"></use>
            </svg>
          </button>
        </div>
      </div>
      <div class="u-card__body">
        <div class="u-card__head">
          <p class="u-card__price">$515,000</p>
          <span class="u-tag u-card__status u-tag--info">Under contract</span>
        </div>
        <ul class="u-card__facts">
          <li>2 <abbr title="bedrooms">bd</abbr></li>
          <li>2 <abbr title="bathrooms">ba</abbr></li>
          <li>1,280 sq ft</li>
        </ul>
        <h3 class="u-card__title">
          <a class="u-card__link" href="#example-listing-3">The Lakeshore Mid-Rise Residence</a>
        </h3>
        <p class="u-card__meta">Harbor Commons</p>
        <span class="u-tag u-card__sample">AI-generated sample</span>
      </div>
    </article>
  </div>
</div>
```
