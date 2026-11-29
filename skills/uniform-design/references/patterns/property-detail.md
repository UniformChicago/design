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
- `u-page-title`
- `u-listing__title`
- `u-listing__layout`
- `u-listing__actions`
- `u-listing__rail-summary`
- `u-listing__price`
- `u-hint`
- `u-listing__buttons`
- `u-button`
- `u-listing__primary`
- `u-button--quiet`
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

## Example markup

Read `dist/catalog/property-detail.markup.html` from the same installed kit, or request `get_pattern` with `{ id: "property-detail", detail: "full" }`. Load the example only when implementing this entry.
