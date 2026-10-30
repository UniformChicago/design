# Map Preview (map-preview)

> A simple, read-only map embed for displaying a single property location.

Pattern. Maturity: preview. Introduced: 1.0.0. Module: map.

## Use when

One property location is shown read-only.

## Use instead

- `map-list` when people browse many results.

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
