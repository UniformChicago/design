# Map Preview (map-preview)

> A simple, read-only map embed for displaying a single property location.

Pattern. Maturity: preview. Introduced: 1.0.0. Module: map.

## Use when

One home's location is shown on a read-only map.

## Use instead

- `map-list` when people browse many homes by place.
- `property-detail` when you want a whole home page, where the location is one section.

## Where it lives

The location section of a listing page, or a small map on a contact or open-house card that shows a single pin.

## What it balances

- A pin helps a buyer judge the area, yet a map script is a heavy cost for one dot.
- The exact point may be sensitive, so what the map shows must be a deliberate choice.
- The map must fail quietly: the address still has to be readable as text.

## When not to use it

- When people search or compare homes by place: use the map and list together.
- When nobody needs the location: skip the map and keep the page light.
- To publish an address a seller wants private: show the area as text instead.

## Components



## States

- ready
- loading
- error

## Requirements

- Provide data-lat and data-lng attributes on the canvas.
- Initialize with UniformMapLibre or Leaflet adapter.
- Load map-list.js before maplibre.js or map.js: the adapters draw their markers through its marker grammar.

## Customization

- Coordinates
- Provider styles

## Dependencies

- design.css
- map.css

## Limitations

- Does not include clustering or linked list filtering.

## Classes

- `u-map__surface`
- `u-map__canvas`
- `u-geo-map`

## Markup

```html
<div class="u-map__surface" aria-busy="false" data-u-state="ready">
  <div
    class="u-map__canvas u-geo-map"
    tabindex="0"
    role="region"
    aria-label="Property location map"
    data-lat="41.94"
    data-lng="-87.67"
  ></div>
</div>
```
