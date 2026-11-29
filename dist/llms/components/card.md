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

Search results, saved homes, map lists and similar listings: places where buyers scan homes.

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

- Use an article.u-card with optional u-card__media and a u-card__body. Pick the title heading level for the page outline; u-card__title keeps its type at any level.
- A listing reads photo, price and status, facts, linked title, then neighborhood. Put price and status in u-card__head and one written fact per u-card__facts li. Unknown prices are words, not zero; format.js is optional.
- Use one u-card__link inside the title. Its cover makes the whole card the link. Independent controls need u-card__action to sit above that cover; photo controls belong in u-card__tools. Never nest buttons or links inside the title link.
- The media ratio is --u-card-ratio, default 4 / 3. An img needs meaningful alt, width, height and loading="lazy". A missing or failed photo can use u-card__placeholder with an optional aria-hidden svg.u-card__placeholder-art and a real text label. Replacing the placeholder keeps the reserved box.
- Status is a u-tag.u-card__status below the photo: Active uses u-tag--ok, Pending u-tag--warn, Under contract u-tag--info, others a plain tag. u-card__sample applies only to sample or AI-generated photos: put its label outside the image or use a page footnote. With real photographs use no tag. Placeholders need no sample label.
- Selected is data-u-state="selected" plus visible u-card__selected text. Saved is aria-pressed="true" on a u-card__action whose accessible Save name stays unchanged. Unavailable is data-u-state="unavailable" plus a tag explaining why; its title link remains usable. Loading is aria-busy="true" with a Loading title.
- Your application owns state changes: update saved state after settlement, retain it on failure and announce the error. Selection is independent of saving. Replace loading content and clear aria-busy when ready; ignore late results for a replaced or removed record. The example shows static specimens, not persistence.
- u-card--horizontal targets a photo width of 32% between 180px and 320px. Beside details, its image fills the full row height; narrow containers wrap details below a 16:10 photo. Supply listing-photo.webp (your image); the docs sample is not bundled. Loading and failed-photo examples use placeholders.

## Customization

- Content
- --u-card-ratio (default 4 / 3)
- u-card--horizontal
- data-u-density on an ancestor (body padding)

## Dependencies

- design.css
- icons.svg (only for icon actions)
- format.js (only to format a price)

## Limitations

- The static card has no save service, image-error handler or mount/dispose lifecycle. Your application supplies persistence, async recovery and media replacement.
- A card has one primary destination. Independent actions remain controls above its link cover; unavailable is not disabled.

## Classes

- `u-card`
- `u-card__media`
- `u-card__tools`
- `u-icon-button`
- `u-icon-button--overlay`
- `u-card__action`
- `u-icon`
- `u-card__body`
- `u-card__head`
- `u-card__price`
- `u-tag`
- `u-card__status`
- `u-tag--ok`
- `u-card__facts`
- `u-card__title`
- `u-card__link`
- `u-card__meta`
- `u-card__sample`
- `u-card__selected`
- `u-card__placeholder`
- `u-card__placeholder-art`
- `u-card--horizontal`
- `u-sr`

## Markup

```html
<!-- Supply your listing-photo.webp and property URL. The docs preview uses an AI-generated sample; no photo is bundled in the package. Your application owns saving/loading. -->
<div data-card-examples>
  <article class="u-card">
    <div class="u-card__media">
      <img
        src="listing-photo.webp"
        alt="AI-generated architectural illustration of a residential building"
        width="480"
        height="320"
        loading="lazy"
      />
      <div class="u-card__tools">
        <button
          type="button"
          class="u-icon-button u-icon-button--overlay u-card__action"
          aria-label="Save The Charcoal &amp; Brick Rowhouse"
          aria-pressed="false"
        >
          <svg class="u-icon" aria-hidden="true"><use href="dist/icons.svg#u-icon-bookmark" /></svg>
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
        <a class="u-card__link" href="#card-listing-destination">The Charcoal &amp; Brick Rowhouse</a>
      </h3>
      <p class="u-card__meta">Canal District</p>
      <span class="u-card__sample">AI-generated sample</span>
    </div>
  </article>
  <template data-card-case="selected">
    <article class="u-card" data-u-state="selected">
      <div class="u-card__media">
        <img
          src="listing-photo.webp"
          alt="AI-generated architectural illustration of a residential building"
          width="480"
          height="320"
          loading="lazy"
        />
        <div class="u-card__tools">
          <button
            type="button"
            class="u-icon-button u-icon-button--overlay u-card__action"
            aria-label="Save The Charcoal &amp; Brick Rowhouse"
            aria-pressed="false"
          >
            <svg class="u-icon" aria-hidden="true"><use href="dist/icons.svg#u-icon-bookmark" /></svg>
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
          <a class="u-card__link" href="#card-listing-destination">The Charcoal &amp; Brick Rowhouse</a>
        </h3>
        <p class="u-card__meta">Canal District <span class="u-card__selected">· Selected</span></p>
        <span class="u-card__sample">AI-generated sample</span>
      </div>
    </article>
  </template>
  <template data-card-case="saved">
    <article class="u-card">
      <div class="u-card__media">
        <img
          src="listing-photo.webp"
          alt="AI-generated architectural illustration of a residential building"
          width="480"
          height="320"
          loading="lazy"
        />
        <div class="u-card__tools">
          <button
            type="button"
            class="u-icon-button u-icon-button--overlay u-card__action"
            aria-label="Save The Charcoal &amp; Brick Rowhouse"
            aria-pressed="true"
          >
            <svg class="u-icon" aria-hidden="true"><use href="dist/icons.svg#u-icon-bookmark" /></svg>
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
          <a class="u-card__link" href="#card-listing-destination">The Charcoal &amp; Brick Rowhouse</a>
        </h3>
        <p class="u-card__meta">Canal District</p>
        <span class="u-card__sample">AI-generated sample</span>
      </div>
    </article>
  </template>
  <template data-card-case="unavailable">
    <article class="u-card" data-u-state="unavailable">
      <div class="u-card__media">
        <img
          src="listing-photo.webp"
          alt="AI-generated architectural illustration of a residential building"
          width="480"
          height="320"
          loading="lazy"
        />
        <div class="u-card__tools">
          <button
            type="button"
            class="u-icon-button u-icon-button--overlay u-card__action"
            aria-label="Save The Charcoal &amp; Brick Rowhouse"
            aria-pressed="false"
          >
            <svg class="u-icon" aria-hidden="true"><use href="dist/icons.svg#u-icon-bookmark" /></svg>
          </button>
        </div>
      </div>
      <div class="u-card__body">
        <div class="u-card__head">
          <p class="u-card__price">$765,000</p>
          <span class="u-tag u-card__status">Off market</span>
        </div>
        <ul class="u-card__facts">
          <li>3 <abbr title="bedrooms">bd</abbr></li>
          <li>2.5 <abbr title="bathrooms">ba</abbr></li>
          <li>2,100 sq ft</li>
        </ul>
        <h3 class="u-card__title">
          <a class="u-card__link" href="#card-listing-destination">The Charcoal &amp; Brick Rowhouse</a>
        </h3>
        <p class="u-card__meta">Canal District</p>
        <span class="u-card__sample">AI-generated sample</span>
      </div>
    </article>
  </template>
  <template data-card-case="loading">
    <article class="u-card" aria-busy="true">
      <div class="u-card__media">
        <div class="u-card__placeholder">
          <svg class="u-card__placeholder-art" viewBox="0 0 96 64" aria-hidden="true">
            <path d="M12 54V26L48 8l36 18v28H12Z M36 54V36h24v18 M22 30h10v10H22Z M64 30h10v10H64Z" /></svg
          ><span>Loading photo…</span>
        </div>
      </div>
      <div class="u-card__body">
        <h3 class="u-card__title">Loading listing…</h3>
        <p class="u-card__meta">Details will appear here.</p>
      </div>
    </article>
  </template>
  <template data-card-case="image-failed">
    <article class="u-card">
      <div class="u-card__media">
        <div class="u-card__placeholder">
          <svg class="u-card__placeholder-art" viewBox="0 0 96 64" aria-hidden="true">
            <path d="M12 54V26L48 8l36 18v28H12Z M36 54V36h24v18 M22 30h10v10H22Z M64 30h10v10H64Z" /></svg
          ><span>Photo unavailable</span>
        </div>
        <div class="u-card__tools">
          <button
            type="button"
            class="u-icon-button u-icon-button--overlay u-card__action"
            aria-label="Save The Charcoal &amp; Brick Rowhouse"
            aria-pressed="false"
          >
            <svg class="u-icon" aria-hidden="true"><use href="dist/icons.svg#u-icon-bookmark" /></svg>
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
          <a class="u-card__link" href="#card-listing-destination">The Charcoal &amp; Brick Rowhouse</a>
        </h3>
        <p class="u-card__meta">Canal District</p>
      </div>
    </article>
  </template>
  <template data-card-case="long-content">
    <article class="u-card">
      <div class="u-card__media">
        <img
          src="listing-photo.webp"
          alt="AI-generated architectural illustration of a residential building"
          width="480"
          height="320"
          loading="lazy"
        />
        <div class="u-card__tools">
          <button
            type="button"
            class="u-icon-button u-icon-button--overlay u-card__action"
            aria-label="Save The Charcoal &amp; Brick Rowhouse"
            aria-pressed="false"
          >
            <svg class="u-icon" aria-hidden="true"><use href="dist/icons.svg#u-icon-bookmark" /></svg>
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
          <a class="u-card__link" href="#card-listing-destination"
            >The Charcoal &amp; Brick Rowhouse — courtyard entrance beyond the north pedestrian walkway</a
          >
        </h3>
        <p class="u-card__meta">Canal District</p>
        <span class="u-card__sample">AI-generated sample</span>
      </div>
    </article>
  </template>
  <template data-card-case="horizontal">
    <article class="u-card u-card--horizontal">
      <div class="u-card__media">
        <img
          src="listing-photo.webp"
          alt="AI-generated architectural illustration of a residential building"
          width="480"
          height="320"
          loading="lazy"
        />
        <div class="u-card__tools">
          <button
            type="button"
            class="u-icon-button u-icon-button--overlay u-card__action"
            aria-label="Save The Charcoal &amp; Brick Rowhouse"
            aria-pressed="false"
          >
            <svg class="u-icon" aria-hidden="true"><use href="dist/icons.svg#u-icon-bookmark" /></svg>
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
          <a class="u-card__link" href="#card-listing-destination">The Charcoal &amp; Brick Rowhouse</a>
        </h3>
        <p class="u-card__meta">Canal District</p>
        <span class="u-card__sample">AI-generated sample</span>
      </div>
    </article>
  </template>
  <span id="card-listing-destination" class="u-sr"
    >Example listing destination. Use your property URL in a real site.</span
  >
</div>
```
