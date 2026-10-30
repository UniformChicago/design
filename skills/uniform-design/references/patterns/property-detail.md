# Property detail (property-detail)

> One home on one page: photos, price and facts, the actions a buyer takes, and every section a decision needs, each reachable from an in-page navigation.

Pattern. Maturity: preview. Introduced: 1.0.0. Module: map.

## Use when

One home gets its own page, with photos, price, facts, actions and every section a buyer needs to decide.

## Use instead

- `card` when the home is one of many in a results list.
- `map-preview` when you only need the location, not the whole page.

## Where it lives

A broker site's listing page, opened from a card or a map: photos first, then price and status, the buttons to request a showing, then facts, floor plan, location, costs, listing agent and similar homes.

## What it balances

- Buyers scan for photos and price first, yet the page must hold deep detail for the few who want it.
- A long page needs an in-page menu so no section is lost.
- The data is a listing, so facts and costs must be labeled with what is sample and what is real.

## Contains

`gallery`, `viewer`, `facts`, `dialog`, `field`, `card`, `status`, `tour`, `identity`, `button`, `table`, `icon`

## When not to use it

- For a list of homes: show cards and open this page from one.
- For a quick look on a map: use the card on the map.
- Without real photos and facts: a thin page misleads more than it helps.

## Components

- `card`
- `gallery`
- `viewer`
- `facts`
- `table`
- `tour`
- `dialog`
- `field`
- `identity`

## States

- default
- saved
- request-confirmed
- no-floor-plan
- no-tour
- sold
- coming-soon

## Requirements

- The h1 is the property's name. A link, Back to results, returns to the results with the filters the person had (the map page remembers them for the session).
- Order: way back and name, the photo mosaic, the header strip (price at display size, a ledger status tag, "3 bd · 2 ba · 1,400 sq ft", the neighborhood), then the anchored sections. Price comes before facts in the DOM.
- Every mosaic photo is a link to its full-size file inside a .u-gallery marked data-u-viewer="<dialog id>", so the shared viewer opens on it and, without script, the link opens the file. One "AI-generated sample" tag is visible with the mosaic. With more photos than the mosaic shows, a closed details lists all of them by room (u-gallery--rooms).
- Actions: Request a showing (primary, opens a dialog with the sample form), Contact agent, Save (aria-pressed) and Share (the system share sheet, else the link is copied). Below 80em they are a bar pinned to the bottom of the screen, above the safe area; from 80em a rail beside the page that stays in view. The sample form confirms in place, in words: nothing is sent.
- The in-page navigation lists Photos, Facts, Floor plan and Tour (only when the home has them), Location, Costs, Listed by and Similar homes; the section being read is aria-current="location".
- The floor plan is the home's SVG drawn inline in the page's colors with one link per room that has photos (the same links are listed beneath it, which is the keyboard path). A room opens the shared viewer on that room's first photo, chosen by the photo's planRoom.
- The tour is one u-tour per clip: nothing loads until it is started. Location is a drawing of the fictional neighborhood, labelled as not a map. Costs lists dues and taxes marked illustrative and a price-history table from the deal.
- Listed by is the agent card from the dataset, labelled fictional; Similar homes are listing cards (u-card) for the other homes.
- Structured data: one application/ld+json block, a schema.org RealEstateListing with an Offer and a Place, marked as fictional sample data and carrying no address.
- build/property-pages.mjs fills this pattern once for each record of the shared example dataset; the pages are workflows/property-<id>.html.

## Customization

- Records (the shared example dataset)
- u-plan: the floor-plan SVG and its room ids
- Sections the record lacks are left out with their navigation entry

## Dependencies

- design.css
- map.css
- behaviors/core.js (listing, viewer, tour, dialog, toast and validation parts)
- behaviors/toast.js (listing, viewer, tour, dialog, toast and validation parts)
- behaviors/listing.js (listing, viewer, tour, dialog, toast and validation parts)

## Limitations

- The forms send nothing: the page confirms locally and says so.
- Costs and the price history are sample figures for the example dataset; a real listing supplies its own.
- The location is a drawing, not a map: no address or coordinates are published.

## Classes

- `u-listing`
- `u-listing__top`
- `u-button`
- `u-button--quiet`
- `u-listing__back`
- `u-page-title`
- `u-listing__title`
- `u-listing__layout`
- `u-listing__actions`
- `u-listing__rail-summary`
- `u-listing__price`
- `u-hint`
- `u-listing__buttons`
- `u-listing__primary`
- `u-icon-button`
- `u-listing__rail-note`
- `u-listing__main`
- `u-listing__photos`
- `u-sr`
- `u-gallery`
- `u-listing__mosaic`
- `u-listing__caption`
- `u-tag`
- `u-listing__summary`
- `u-listing__headline`
- `u-listing__status`
- `u-listing__facts`
- `u-listing__place`
- `u-listing__nav`
- `u-listing__section`
- `u-section-heading`
- `u-facts`
- `u-listing__map`
- `u-listing__subheading`
- `u-table`
- `u-table__num`
- `u-identity`
- `u-avatar`
- `u-grid`
- `u-dialog`
- `u-overlay__header`
- `u-overlay__title`
- `u-field`
- `u-field__error`
- `u-select`
- `u-overlay__footer`
- `u-listing__done`
- `u-viewer`
- `u-viewer__content`
- `u-icon-button--overlay`
- `u-viewer__close`
- `u-viewer__nav`
- `u-viewer__nav--prev`
- `u-viewer__nav--next`
- `u-viewer__caption`

## Markup

```html
<article class="u-listing" data-u-listing="{{id}}" aria-labelledby="listing-title">
  <div class="u-listing__top">
    <a class="u-button u-button--quiet u-listing__back" href="map.html">
      <svg
        aria-hidden="true"
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
      >
        <path d="M15 18l-6-6 6-6" /></svg
      >Back to results
    </a>
    <h1 class="u-page-title u-listing__title" id="listing-title">{{name}}</h1>
  </div>

  <div class="u-listing__layout">
    <aside class="u-listing__actions" aria-label="Actions for this home">
      <div class="u-listing__rail-summary">
        <p class="u-listing__price">{{price}}</p>
        <p class="u-hint">{{status}} · {{neighborhood}}</p>
      </div>
      <div class="u-listing__buttons">
        <a class="u-button u-listing__primary" href="#listed-by" data-u-dialog-open="showing-dialog"
          >Request a showing</a
        >
        <a class="u-button u-button--quiet" href="#listed-by" data-u-dialog-open="contact-dialog"
          >Contact agent</a
        >
        <button
          type="button"
          class="u-icon-button"
          data-u-listing-save
          aria-pressed="false"
          aria-label="Save {{name}}"
        >
          <svg
            aria-hidden="true"
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
          >
            <path d="M6 4h12v17l-6-4-6 4z" />
          </svg>
        </button>
        <button type="button" class="u-icon-button" data-u-listing-share aria-label="Share {{name}}">
          <svg
            aria-hidden="true"
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
          >
            <path d="M12 3v12M8 7l4-4 4 4M5 12v8h14v-8" />
          </svg>
        </button>
      </div>
      <p class="u-hint u-listing__rail-note">Sample listing: requests are not sent anywhere.</p>
    </aside>
    <div class="u-listing__main">
      <section class="u-listing__photos" id="photos" aria-labelledby="photos-title">
        <h2 class="u-sr" id="photos-title">Photos</h2>
        <div class="u-gallery u-listing__mosaic" data-u-viewer="photo-viewer" data-u-count="{{photoCount}}">
          <!--slot:mosaic-->
        </div>
        <p class="u-listing__caption">
          <span class="u-tag">AI-generated sample</span> Select a photo to see it larger.
        </p>
        <!--slot:rooms-->
      </section>

      <header class="u-listing__summary">
        <div class="u-listing__headline">
          <p class="u-listing__price">{{price}}</p>
          <span class="u-tag u-listing__status {{statusClass}}">{{status}}</span>
        </div>
        <p class="u-listing__facts">
          {{beds}} <abbr title="bedrooms">bd</abbr> · {{baths}} <abbr title="bathrooms">ba</abbr> · {{sqft}}
          sq ft
        </p>
        <p class="u-listing__place">{{neighborhoodLabel}}</p>
      </header>

      <nav class="u-listing__nav" aria-label="On this page">
        <ul>
          <li><a href="#photos">Photos</a></li>
          <li><a href="#facts">Facts</a></li>
          <!--slot:nav-plan-->
          <!--slot:nav-tour-->
          <!--slot:nav-panorama-->
          <li><a href="#location">Location</a></li>
          <li><a href="#costs">Costs</a></li>
          <li><a href="#listed-by">Listed by</a></li>
          <li><a href="#similar">Similar homes</a></li>
        </ul>
      </nav>

      <section class="u-listing__section" id="facts" aria-labelledby="facts-title">
        <h2 class="u-section-heading" id="facts-title">Facts</h2>
        <dl class="u-facts">
          <!--slot:facts-->
        </dl>
      </section>

      <!--slot:plan-->
      <!--slot:tour-->
      <!--slot:panorama-->

      <section class="u-listing__section" id="location" aria-labelledby="location-title">
        <h2 class="u-section-heading" id="location-title">Location</h2>
        <figure class="u-listing__map">
          <!--slot:map-->
          <figcaption class="u-hint">
            {{neighborhoodLabel}}. A drawing, not a survey: the sample listing has no address.
          </figcaption>
        </figure>
      </section>

      <section class="u-listing__section" id="costs" aria-labelledby="costs-title">
        <h2 class="u-section-heading" id="costs-title">Costs</h2>
        <dl class="u-facts">
          <!--slot:costs-->
        </dl>
        <h3 class="u-listing__subheading">Price history</h3>
        <div class="u-table" role="region" aria-label="Price history" tabindex="0">
          <table>
            <thead>
              <tr>
                <th scope="col">Event</th>
                <th scope="col" class="u-table__num">Price</th>
              </tr>
            </thead>
            <tbody>
              <!--slot:history-->
            </tbody>
          </table>
        </div>
      </section>

      <section class="u-listing__section" id="listed-by" aria-labelledby="listed-title">
        <h2 class="u-section-heading" id="listed-title">Listed by</h2>
        <div class="u-identity">
          <span class="u-avatar" aria-hidden="true">{{agentInitials}}</span>
          <div>
            <strong>{{agentName}}</strong>
            <span class="u-hint">{{agentRole}} · Draftline Realty (fictional)</span>
          </div>
        </div>
        <p class="u-hint">A fictional agent for this sample listing.</p>
      </section>

      <section class="u-listing__section" id="similar" aria-labelledby="similar-title">
        <h2 class="u-section-heading" id="similar-title">Similar homes</h2>
        <div class="u-grid">
          <!--slot:similar-->
        </div>
      </section>
    </div>
  </div>

  <dialog class="u-dialog" id="showing-dialog" aria-labelledby="showing-title">
    <form data-u-validate data-u-sample-form method="post" action="#showing-dialog">
      <header class="u-overlay__header">
        <h2 class="u-overlay__title" id="showing-title">Request a showing</h2>
      </header>
      <p class="u-hint">For {{name}}. Sample: nothing is sent.</p>
      <div class="u-field">
        <label for="showing-name">Your name</label>
        <input
          id="showing-name"
          name="name"
          autocomplete="name"
          required
          aria-describedby="showing-name-error"
        />
        <span class="u-field__error" id="showing-name-error" hidden>Enter your name.</span>
      </div>
      <div class="u-field">
        <label for="showing-email">Email</label>
        <input
          id="showing-email"
          name="email"
          type="email"
          autocomplete="email"
          required
          aria-describedby="showing-email-error"
        />
        <span class="u-field__error" id="showing-email-error" hidden
          >Enter an email address like name@example.com.</span
        >
      </div>
      <div class="u-field">
        <label for="showing-time">Preferred time</label>
        <span class="u-select"
          ><select id="showing-time" name="time">
            <option>Weekday morning</option>
            <option>Weekday evening</option>
            <option>Weekend</option>
          </select></span
        >
      </div>
      <footer class="u-overlay__footer">
        <button type="button" class="u-button u-button--quiet" data-u-dialog-close>Cancel</button>
        <button type="submit" class="u-button">Send request</button>
      </footer>
    </form>
    <div class="u-listing__done" data-u-sample-done role="status" tabindex="-1" hidden>
      <h2 class="u-overlay__title">Request noted</h2>
      <p>Sample: nothing is sent. In a real listing, the agent would reply to the email you gave.</p>
      <button type="button" class="u-button" data-u-dialog-close>Done</button>
    </div>
  </dialog>

  <dialog class="u-dialog" id="contact-dialog" aria-labelledby="contact-title">
    <form data-u-validate data-u-sample-form method="post" action="#contact-dialog">
      <header class="u-overlay__header">
        <h2 class="u-overlay__title" id="contact-title">Contact {{agentName}}</h2>
      </header>
      <p class="u-hint">A fictional agent. Sample: nothing is sent.</p>
      <div class="u-field">
        <label for="contact-email">Your email</label>
        <input
          id="contact-email"
          name="email"
          type="email"
          autocomplete="email"
          required
          aria-describedby="contact-email-error"
        />
        <span class="u-field__error" id="contact-email-error" hidden
          >Enter an email address like name@example.com.</span
        >
      </div>
      <div class="u-field">
        <label for="contact-message">Message</label>
        <textarea id="contact-message" name="message" rows="4" maxlength="500"></textarea>
      </div>
      <footer class="u-overlay__footer">
        <button type="button" class="u-button u-button--quiet" data-u-dialog-close>Cancel</button>
        <button type="submit" class="u-button">Send message</button>
      </footer>
    </form>
    <div class="u-listing__done" data-u-sample-done role="status" tabindex="-1" hidden>
      <h2 class="u-overlay__title">Message noted</h2>
      <p>Sample: nothing is sent.</p>
      <button type="button" class="u-button" data-u-dialog-close>Done</button>
    </div>
  </dialog>

  <dialog id="photo-viewer" class="u-viewer" aria-label="Photo viewer">
    <div class="u-viewer__content">
      <button
        type="button"
        class="u-icon-button u-icon-button--overlay u-viewer__close"
        aria-label="Close photo viewer"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M18 6L6 18M6 6l12 12" />
        </svg>
      </button>
      <button
        type="button"
        class="u-icon-button u-icon-button--overlay u-viewer__nav u-viewer__nav--prev"
        aria-label="Previous image"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M15 18l-6-6 6-6" />
        </svg>
      </button>
      <img src="" alt="" />
      <button
        type="button"
        class="u-icon-button u-icon-button--overlay u-viewer__nav u-viewer__nav--next"
        aria-label="Next image"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M9 18l6-6-6-6" />
        </svg>
      </button>
      <div class="u-viewer__caption"></div>
    </div>
  </dialog>
</article>
<script type="application/ld+json">
  {{jsonld}}
</script>
```
