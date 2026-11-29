# Property facts (property)

> Present property information without assuming listing or map services.

Component. Maturity: preview. Introduced: 1.0.0. Module: site.

## Use when

You present one home's information on its own page, with units and clear words for missing values.

## Use instead

- `card` when the home is one tile among many in a list.
- `facts` when you need only the plain list of details.
- `property-detail` when you want the whole listing page, not one block.

## Where it lives

The top of a listing page: photos, price, address, size and the neighborhood around it.

## What it balances

- People want the facts fast, but a missing value must say so, never read as zero.
- A sample photo helps the layout, yet a real listing must show its own photos.
- No map or listing service is bundled, so your data decides what is shown.

## Contains

`carousel`

## When not to use it

- For a list of homes: use cards.
- To look up or verify an address: the kit does neither.
- For a record that is not a property.

## States

- known
- partial

## Requirements

- Use explicit units and missing-value labels.
- No geocoding or listing provider is included.
- Self-host dist/ at /design/ or change the sample image URL to your asset mount. Replace the illustrative photo for real listings.

## Customization

- Facts
- Address
- Units

## Dependencies

- design.css

## Limitations

- Shows the facts it is given; it does not look up, geocode or verify a listing.
- The sample photo URL assumes dist/ is served at /design/; point it at your own image mount.

## Classes

- `u-map-card`
- `u-carousel`
- `u-stack`
- `u-section-heading`
- `u-hint`

## Example markup

Read `dist/catalog/property.markup.html` from the same installed kit, or request `get_component` with `{ id: "property", detail: "full" }`. Load the example only when implementing this entry.
