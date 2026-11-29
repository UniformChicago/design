# Map and list (map-list)

> Keep property selection and filtering consistent between an accessible list and a map.

Pattern. Maturity: preview. Introduced: 1.0.0. Module: map.

## Use when

Homes are found by place, so a map and a list of the same results must stay in step as people search.

## Use instead

- `property` when location does not matter and a plain list of homes is enough.
- `map-preview` when you show where one home is and nothing else.
- `searchable-collection` when the records are not homes on a map, only items to search and filter.

## Where it lives

The home search page of a brokerage site: a filter bar, a map of pins and a list of listing cards, with a details sheet on a phone.

## What it balances

- The map shows where homes are; the list shows what they are. Each must stay in step with the other.
- On a phone there is room for only one at a time, so the switch between them must be easy.
- Moving the map should refresh results, but never so often that the list jumps while someone reads it.
- The map is a picture; everything it says must also be available as text.

## Contains

`button`, `card`, `context-menu`, `empty`, `field`, `segmented`, `select`, `sheet`, `status`

## When not to use it

- When the area is already chosen: a list with filters is simpler and loads faster.
- For a single home: use the map preview.
- Where a map provider cannot load, without the list: the list must work alone.

## Components

- `button`
- `field`
- `select`
- `empty`
- `property`
- `context-menu`

## States

- populated
- selected
- filtered
- empty
- location-unavailable
- map-loading
- map-unavailable
- retry
- clustered
- cluster-members
- shortlisted
- both
- list-only
- map-only
- gallery
- compact-gallery
- price-range-cluster
- count-cluster
- status-markers
- placeholder
- provider-fallback
- layers
- layers-hidden
- area-drawn
- area-radius
- area-view
- area-cleared

## Requirements

- Keep records without coordinates in the list.
- The optional sample shortlist lasts only for the mounted page. Expose its toggle with aria-pressed and announce changes; never imply saved server data.
- Clear selection when a filter removes the selected result.
- Provide keyboard access and a list alternative to map markers.
- Label fictional data and preserve provider attribution in any live integration.
- Hover and focus preview the counterpart without changing selection.
- Keep structured selection details available in both mobile views. Escape and Clear selection dismiss and restore focus to the visible initiating control.
- Loading and renderer failure must preserve the list, filters and selected record. Announce renderer status separately from result counts.
- Retry changes renderer state only; restore focus when the retry control is removed.
- Call UniformMapList.connect(root, options) once per root; destroy the returned connection before removing its DOM.
- Provide unique record ids matching data-u-record attributes; nullable [latitude, longitude] locations; text-only title and label.
- Omit provider to use OpenFreeMap. Override provider.style or provider.lightStyle/darkStyle and optionally provider.transformRequest for another service.
- Keep source attribution visible. Allow the chosen provider origins in CSP; never put secret server credentials in frontend configuration.
- Group overlapping markers by default; counts include only visible located records. Activation zooms into a group; identical coordinates or maximum zoom open keyboard-accessible member choices.
- Cluster selection indicators include a selected member; filtering recomputes groups and dismisses stale member choices.
- On phones the details are the kit's sheet: .u-map__sheet is a .u-sheet.u-sheet--inline, wrapped in its dialog below 48em and a side panel from 48em. Load the sheet part and call UniformInteractions.mount(); it brings the handle, snap, close control and inert page. Mark the sheet data-u-scroll-lock.
- The sheet opens at a peek, expands on a drag up or a handle tap, and reports data-u-state on .u-map__sheet. A drag down, Escape or Clear selection dismisses it; at peek the map and list stay usable.
- Expanded, the page outside the sheet is inert and restored on close; keep any live region that must announce inside it.
- Share and shortlist results appear in a toast beside the card used and are announced once, through the status line.
- One line: <u-map-list data-u-renderer="maplibre"> around the static markup, then list.setData(items) for live data. Set list.options = { fields: { id: "listing.id", title: "name", lat: "geo.lat", lng: "geo.lng", price: "price.amount" } } before setData; every field is a path or a function, and adopter fields are never data-u-* attributes. Bad data throws before the page changes.
- The element loads no map code until it is within data-u-margin of the viewport (list.load() loads at once). Disconnecting it destroys the map and the wiring; connecting it again wires it anew.
- Markers follow one grammar in every renderer: a record with a numeric price shows a compact price that never rounds up ($999,999 reads $999K) with the full value in its accessible name; a group shows its members' price range ($310K–$560K) or, when any member has no price or the currencies differ, its count. A status (success, warning, danger or info; ok, warn and error also work) adds the shared u-status glyph on a surface chip and its words to the accessible name; color is never the only signal. Selection is aria-pressed and preview is data-u-preview. Every marker is at least 44px.
- Grouping works in screen space from pixel positions alone, so it is the same for every tile provider and renderer. The MapLibre and Leaflet adapters both draw markers through UniformMapList.grammar: load map-list.js before maplibre.js or map.js.
- Give providers as an ordered list (options.providers): each entry names its renderer ("maplibre", "leaflet" or an adapter object) and carries that renderer's settings (a style for MapLibre; tiles, subdomains, maxZoom and attribution for Leaflet). A style, tile or library failure moves to the next entry, keeping the filter, the selection and the records. When every entry has failed the map is replaced by a list-only state: the results take the full width, a message from the string catalog says so (mapList.listOnlyTitle, mapList.listOnlyCopy), the map views are disabled and Try the map again starts the chain over. uniform:map-state reports loading, ready, error or list-only.
- A static placeholder, an SVG drawn from the records' own locations, fills the map canvas until the renderer is ready, so nothing shifts when the map arrives. It is decorative (aria-hidden) and is removed at ready or list-only.
- Renderers sit behind one adapter interface: an object with mount(root, options) whose result has select(id), preview(id), filter(ids), setRecords(records), reload(), resize() and destroy(), reporting onState(state, error), onPreview(id) and onSelect(id, keyboard, origin). UniformMapList.adapterMethods lists them and connect() refuses an adapter that lacks one.
- Layers are GeoJSON: list.options = { overlays: [{ id, label, data, visible? }] } or list.setOverlays(layers) (connection.setOverlays on a bare connect). Each layer is drawn in a system chart role (the first five in chart-1 to chart-5, later ones in chart-other, read from the legend swatch that wears the role, never a brand or hex value) with a line pattern per layer (solid, dashed, dotted), under the map's labels and over its fills. The layers button (an overlay icon button) opens a legend listing every layer with its swatch and an icon-button toggle (aria-pressed, named for the layer); toggling announces the change and dispatches uniform:map-overlay. Both adapters draw layers; an adapter without setOverlays still gets the legend, with a stated note that its map cannot draw them.
- Area filter (opt in: data-u-draw or options.draw): an Area tools toggle opens Draw an area and Set a radius (press and drag on the map), Search this area (the keyboard alternative: it filters to the current view) and Clear area. The tools are map-draw.js, fetched on first use. The cards and markers follow, composed with the kind filter; the polite list count reads "N properties in this area". uniform:map-area carries { cleared, shape, geometry, ids, count }. It needs an adapter with geo() (MapLibre and Leaflet have it); otherwise the panel says so and its buttons are disabled.

## Customization

- Application-owned records
- Renderer and tile service

## Dependencies

- design.css
- maplibre-gl.css
- map.css
- maplibre.js
- map-list.js
- vendor/maplibre/maplibre-gl.mjs
- vendor/maplibre/maplibre-gl-worker.mjs
- widgets.css
- context-menu.js
- map-draw.js
- behaviors/core.js
- behaviors/sheet.js

## Limitations

- Default OpenFreeMap basemap requests go to tiles.openfreemap.org; network access and WebGL are required.
- No backend, geocoder or live listings service is included.
- Only MapLibre-compatible styles work with the default adapter. Other renderer SDKs need an adapter; an explicit Leaflet option remains available.
- Screen-space clustering is intended for modest frontend collections; server-scale indexing and viewport queries are outside scope.
- Browser/CSP and actual provider rendering verification remain pending.

## Classes

- `u-map__heading`
- `u-group-label`
- `u-page-title`
- `u-map__tally`
- `u-map__headline`
- `u-map__shortlist`
- `u-map__bar`
- `u-field`
- `u-map__search`
- `u-sr`
- `u-map__chips`
- `u-map__chip`
- `u-select`
- `u-button`
- `u-button--quiet`
- `u-map__layout`
- `u-map__results`
- `u-card`
- `u-card--horizontal`
- `u-card__media`
- `u-card__tools`
- `u-icon-button`
- `u-glass`
- `u-context-trigger`
- `u-card__body`
- `u-card__head`
- `u-card__price`
- `u-tag`
- `u-card__status`
- `u-tag--warn`
- `u-card__facts`
- `u-card__title`
- `u-card__link`
- `u-card__meta`
- `u-tag--info`
- `u-tag--neutral`
- `u-tag--ok`
- `u-empty`
- `u-section-heading`
- `u-map__stage`
- `u-map__surface`
- `u-map-state`
- `u-map-state__art`
- `u-map-state__block`
- `u-map-state__river`
- `u-map-state__markers`
- `u-map-state__card`
- `u-map-state__icon`
- `u-map-state__message`
- `u-eyebrow`
- `u-map-state__actions`
- `u-map__arrow`
- `u-map-state__track`
- `u-map__canvas`
- `u-geo-map`
- `u-map__selection`
- `u-sheet`
- `u-sheet--inline`
- `u-map__sheet`
- `u-overlay__header`
- `u-overlay__title`
- `u-overlay__close`
- `u-map__dismiss`
- `u-hint`
- `u-map__detail`
- `u-gallery`
- `u-map__photos`
- `u-gallery__photos`
- `u-map__summary`
- `u-map__layout-line`
- `u-overlay__footer`
- `u-segmented`
- `u-map__views`
- `u-segmented__track`
- `u-segmented__option`
- `u-segmented__input`
- `u-segmented__label`
- `u-context-menu`
- `u-map__note`
- `u-viewer`
- `u-viewer__content`
- `u-icon-button--overlay`
- `u-viewer__close`
- `u-viewer__nav`
- `u-viewer__nav--prev`
- `u-viewer__nav--next`
- `u-viewer__caption`

## Integration

```json
{
  "styles": ["design.css", "maplibre-gl.css", "map.css", "widgets.css"],
  "scripts": ["maplibre.js", "map-list.js", "context-menu.js"],
  "modules": ["vendor/maplibre/maplibre-gl.mjs"],
  "workers": ["vendor/maplibre/maplibre-gl-worker.mjs"],
  "pageLinks": "property-*.html",
  "global": "UniformMapList.connect",
  "options": {
    "maplibre": "import * as maplibre from the packaged vendor/maplibre/maplibre-gl.mjs module",
    "records": "Array<{id:string,title:string,label:string,price?:number,currency?:string,status?:string,statusLabel?:string,location:[latitude,longitude]|null}>",
    "provider": "Optional {style: URL|StyleSpecification} or {lightStyle,darkStyle}; optional transformRequest for browser-safe request configuration. Default: OpenFreeMap.",
    "renderer": "Optional adapter implementing mount(root, options); default UniformMapLibre. Use UniformMap explicitly for the separately loaded Leaflet adapter.",
    "clustering": "Optional boolean, defaults to true. Screen-space overlap grouping with price-range or count markers; false shows individual markers.",
    "overlays": "Optional Array<{id:string,label:string,data:GeoJSON,visible?:boolean,series?:number}>. Drawn by both adapters in the chart roles; listed in a legend with a toggle each.",
    "draw": "Optional boolean (data-u-draw on the element). Adds the area tools; map-draw.js loads on first use. Needs an adapter with geo()."
  },
  "initialization": "maplibre.setWorkerUrl(new URL(\"./vendor/maplibre/maplibre-gl-worker.mjs\", import.meta.url).href); const connection = UniformMapList.connect(root, {maplibre});",
  "lifecycle": "connection.reload(); connection.destroy();",
  "csp": "script-src 'self'; style-src 'self'; worker-src 'self'; connect-src 'self' https://tiles.openfreemap.org; img-src 'self' blob: https://tiles.openfreemap.org",
  "notes": [
    "Serve over HTTP(S). Network map requests are enabled by the default provider.",
    "Leaflet alternative: load vendor/leaflet.js, leaflet.css and map.js, then pass renderer: UniformMap, leaflet: L and an abortable GeoJSON source function.",
    "Use unique HTML ids when composing multiple roots.",
    "Provider styles are trusted application configuration. Custom providers may require public API keys, attribution and additional CSP origins.",
    "Map libraries remain optional assets, separate from core design.css.",
    "Call UniformContextMenu.mount(root) for optional card actions. Gallery controls preserve selection and filters; settings change columns and card density.",
    "Area filter: set data-u-draw on <u-map-list> (or options.draw with UniformMapList.connect and options.loadDraw, or load map-draw.js yourself). map-draw.js is not requested until the area toggle is first used."
  ],
  "element": "<u-map-list data-u-renderer=\"maplibre\">…static markup…</u-map-list>; document.querySelector(\"u-map-list\").setData(items)"
}
```

## Example markup

Read `dist/catalog/map-list.markup.html` from the same installed kit, or request `get_pattern` with `{ id: "map-list", detail: "full" }`. Load the example only when implementing this entry.
