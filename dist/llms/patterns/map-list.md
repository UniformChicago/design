# Map and list (map-list)

> Keep property selection and filtering consistent between an accessible list and a map.

Pattern. Maturity: preview. Introduced: 1.0.0. Module: map.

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

- `u-page-header`
- `u-tag`
- `u-page-title`
- `u-dot`
- `u-lede`
- `u-toolbar`
- `u-map__toolbar`
- `u-field`
- `u-select`
- `u-button`
- `u-button--quiet`
- `u-segmented`
- `u-segmented__track`
- `u-segmented__option`
- `u-segmented__input`
- `u-segmented__label`
- `u-hint`
- `u-sr`
- `u-map__layout`
- `u-map__results`
- `u-map-card`
- `u-carousel`
- `u-eyebrow`
- `u-card__title`
- `u-map-card__select`
- `u-icon-button`
- `u-icon-button--overlay`
- `u-context-trigger`
- `u-tag--warn`
- `u-empty`
- `u-section-heading`
- `u-map__surface`
- `u-map-state`
- `u-map-state__art`
- `u-map-state__block`
- `u-map-state__river`
- `u-map-state__markers`
- `u-map-state__card`
- `u-map-state__icon`
- `u-map-state__message`
- `u-map-state__actions`
- `u-map__arrow`
- `u-map-state__track`
- `u-map__canvas`
- `u-geo-map`
- `u-map__selection`
- `u-sheet`
- `u-sheet--inline`
- `u-map__sheet`
- `u-sheet__close`
- `u-map__dismiss`
- `u-gallery`
- `u-gallery__photos`
- `u-gallery__open`
- `u-property`
- `u-property__price`
- `u-property__facts`
- `u-property__overview`
- `u-callout`
- `u-actions`
- `u-context-menu`
- `u-panel`
- `u-map__guide`
- `u-columns`
- `u-facts`
- `u-map__review`
- `u-viewer`
- `u-viewer__content`
- `u-viewer__close`
- `u-viewer__nav`
- `u-viewer__nav--prev`
- `u-viewer__nav--next`
- `u-viewer__caption`

## Integration

```json
{
  "styles": [
    "design.css",
    "maplibre-gl.css",
    "map.css",
    "widgets.css"
  ],
  "scripts": [
    "maplibre.js",
    "map-list.js",
    "context-menu.js"
  ],
  "modules": [
    "vendor/maplibre/maplibre-gl.mjs"
  ],
  "workers": [
    "vendor/maplibre/maplibre-gl-worker.mjs"
  ],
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
  "initialization": "maplibre.setWorkerUrl(new URL(\"./vendor/maplibre/maplibre-gl-worker.mjs\", import.meta.url).href); const connection = UniformMapList.connect(root, {maplibre, records});",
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

## Markup

```html
<div class="u-page-header">
  <div>
    <span class="u-tag">Pattern · property explorer</span>
    <h1 class="u-page-title">Map and list<span class="u-dot" aria-hidden="true"></span></h1>
    <p class="u-lede">Explore properties with linked map, results and details.</p>
  </div>
</div>
<section data-u-map-list aria-label="Sample property explorer">
  <div class="u-toolbar u-map__toolbar">
    <div class="u-field">
      <label for="property-kind">Property type</label
      ><span class="u-select"
        ><select id="property-kind" data-u-map-filter>
          <option value="all">All properties</option>
          <option>House</option>
          <option>Apartment</option>
          <option>Land</option>
        </select></span
      >
    </div>
    <button type="button" class="u-button u-button--quiet" data-u-map-clear>Clear filter</button>
    <fieldset class="u-segmented">
      <legend>View</legend>
      <div class="u-segmented__track">
        <label class="u-segmented__option"
          ><input
            class="u-segmented__input"
            type="radio"
            name="map-view"
            value="both"
            data-u-map-view="both"
            checked
          /><span class="u-segmented__label">Map and list</span></label
        >
        <label class="u-segmented__option"
          ><input
            class="u-segmented__input"
            type="radio"
            name="map-view"
            value="list"
            data-u-map-view="list"
          /><span class="u-segmented__label">List only</span></label
        >
        <label class="u-segmented__option"
          ><input
            class="u-segmented__input"
            type="radio"
            name="map-view"
            value="map"
            data-u-map-view="map"
          /><span class="u-segmented__label">Map only</span></label
        >
        <label class="u-segmented__option"
          ><input
            class="u-segmented__input"
            type="radio"
            name="map-view"
            value="gallery"
            data-u-map-view="gallery"
          /><span class="u-segmented__label">Gallery</span></label
        >
      </div>
    </fieldset>
    <p class="u-hint" data-u-map-count role="status">5 properties · 4 on map</p>
  </div>
  <p class="u-sr" data-u-map-announcement role="status"></p>
  <details data-u-map-gallery-controls hidden>
    <summary>Gallery settings</summary>
    <div class="u-toolbar">
      <div class="u-field">
        <label for="gallery-columns">Columns</label
        ><span class="u-select"
          ><select id="gallery-columns" data-u-map-columns>
            <option value="auto">Automatic</option>
            <option value="2">Two</option>
            <option value="3">Three</option>
          </select></span
        >
      </div>
      <div class="u-field">
        <label for="gallery-density">Card style</label
        ><span class="u-select"
          ><select id="gallery-density" data-u-map-card-size>
            <option value="roomy">Photo cards</option>
            <option value="compact">Compact cards</option>
          </select></span
        >
      </div>
    </div>
  </details>
  <div class="u-map__layout" data-u-view="both">
    <div class="u-map__results" aria-label="Property results" data-u-columns="auto" data-u-card-size="roomy">
      <article
        class="u-map-card"
        data-u-record="courtyard"
        data-area="1,840 sq ft"
        data-description="Private courtyard, a flexible main-floor workspace and a detached two-car garage."
        data-review="Confirm roof age, garage condition and recent maintenance."
        data-lat="41.94"
        data-lng="-87.67"
        data-kind="House"
      >
        <figure class="u-carousel">
          <img src="/design/gallery/img/house_exterior.jpg" alt="" loading="lazy" />
          <figcaption>Exterior · AI-generated sample</figcaption>
        </figure>
        <span class="u-eyebrow">House</span>
        <h2 class="u-card__title">Courtyard house</h2>
        <p>3 beds · 2 baths</p>
        <strong>$425,000</strong>
        <p class="u-hint">Sample location</p>
        <button
          type="button"
          class="u-map-card__select"
          data-u-select="courtyard"
          data-u-context-menu="property-context"
          aria-pressed="false"
        >
          <span class="u-sr">Select Courtyard house</span>
        </button>
        <button
          type="button"
          class="u-icon-button u-icon-button--overlay u-context-trigger"
          data-u-context-menu="property-context"
          data-u-context-open
          aria-label="Actions for Courtyard house"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="1" />
            <circle cx="19" cy="12" r="1" />
            <circle cx="5" cy="12" r="1" />
          </svg>
        </button>
      </article>
      <article
        class="u-map-card"
        data-u-record="terrace"
        data-area="1,260 sq ft"
        data-description="A corner apartment with an open living area, a covered terrace and dedicated parking."
        data-review="Review association documents, monthly dues and rental restrictions."
        data-lat="41.9"
        data-lng="-87.64"
        data-kind="Apartment"
      >
        <figure class="u-carousel">
          <img src="/design/gallery/img/apartment_exterior.jpg" alt="" loading="lazy" />
          <figcaption>Exterior · AI-generated sample</figcaption>
        </figure>
        <span class="u-eyebrow">Apartment</span>
        <h2 class="u-card__title">Terrace apartment</h2>
        <p>2 beds · 2 baths</p>
        <strong>$310,000</strong>
        <p class="u-hint">Sample location</p>
        <button
          type="button"
          class="u-map-card__select"
          data-u-select="terrace"
          data-u-context-menu="property-context"
          aria-pressed="false"
        >
          <span class="u-sr">Select Terrace apartment</span>
        </button>
        <button
          type="button"
          class="u-icon-button u-icon-button--overlay u-context-trigger"
          data-u-context-menu="property-context"
          data-u-context-open
          aria-label="Actions for Terrace apartment"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="1" />
            <circle cx="19" cy="12" r="1" />
            <circle cx="5" cy="12" r="1" />
          </svg>
        </button>
      </article>
      <article
        class="u-map-card"
        data-u-record="garden"
        data-area="2,420 sq ft"
        data-description="Four bedrooms, a generous backyard and a separate lower-level living area."
        data-review="Confirm lower-level permits, drainage and mechanical service history."
        data-lat="41.86"
        data-lng="-87.68"
        data-kind="House"
      >
        <figure class="u-carousel">
          <img src="/design/gallery/img/house_exterior.jpg" alt="" loading="lazy" />
          <figcaption>Exterior · AI-generated sample</figcaption>
        </figure>
        <span class="u-eyebrow">House</span>
        <h2 class="u-card__title">Garden house</h2>
        <p>4 beds · 3 baths</p>
        <strong>$560,000</strong>
        <p class="u-hint">Sample location</p>
        <button
          type="button"
          class="u-map-card__select"
          data-u-select="garden"
          data-u-context-menu="property-context"
          aria-pressed="false"
        >
          <span class="u-sr">Select Garden house</span>
        </button>
        <button
          type="button"
          class="u-icon-button u-icon-button--overlay u-context-trigger"
          data-u-context-menu="property-context"
          data-u-context-open
          aria-label="Actions for Garden house"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="1" />
            <circle cx="19" cy="12" r="1" />
            <circle cx="5" cy="12" r="1" />
          </svg>
        </button>
      </article>
      <article
        class="u-map-card"
        data-u-record="courtyard-flat"
        data-area="980 sq ft"
        data-description="A compact two-bedroom layout near the courtyard house, with shared outdoor space."
        data-review="Review reserves, shared-space rules and recent building improvements."
        data-lat="41.9412"
        data-lng="-87.6685"
        data-kind="Apartment"
      >
        <figure class="u-carousel">
          <img src="/design/gallery/img/apartment_exterior.jpg" alt="" loading="lazy" />
          <figcaption>Exterior · AI-generated sample</figcaption>
        </figure>
        <span class="u-eyebrow">Apartment</span>
        <h2 class="u-card__title">Courtyard flat</h2>
        <p>2 beds · 1 bath</p>
        <strong>$285,000</strong>
        <p class="u-hint">Nearby sample location · About 180 m from Courtyard house</p>
        <button
          type="button"
          class="u-map-card__select"
          data-u-select="courtyard-flat"
          data-u-context-menu="property-context"
          aria-pressed="false"
        >
          <span class="u-sr">Select Courtyard flat</span>
        </button>
        <button
          type="button"
          class="u-icon-button u-icon-button--overlay u-context-trigger"
          data-u-context-menu="property-context"
          data-u-context-open
          aria-label="Actions for Courtyard flat"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="1" />
            <circle cx="19" cy="12" r="1" />
            <circle cx="5" cy="12" r="1" />
          </svg>
        </button>
      </article>
      <article
        class="u-map-card"
        data-u-record="studio"
        data-area="540 sq ft"
        data-description="An efficient studio with an independent kitchen and built-in storage."
        data-review="Request the location before planning a visit; review building documents."
        data-kind="Apartment"
      >
        <figure class="u-carousel">
          <img src="/design/gallery/img/apartment_exterior.jpg" alt="" loading="lazy" />
          <figcaption>Exterior · AI-generated sample</figcaption>
        </figure>
        <span class="u-eyebrow">Apartment</span>
        <h2 class="u-card__title">Corner studio</h2>
        <p>Studio · 1 bath</p>
        <strong>$195,000</strong>
        <p class="u-hint" id="studio-location"><span class="u-tag u-tag--warn">Location unknown</span></p>
        <button
          type="button"
          class="u-map-card__select"
          data-u-select="studio"
          aria-pressed="false"
          aria-describedby="studio-location"
        >
          <span class="u-sr">Select Corner studio</span>
        </button>
        <button
          type="button"
          class="u-icon-button u-icon-button--overlay u-context-trigger"
          data-u-context-menu="property-context"
          data-u-context-open
          aria-label="Actions for Corner studio"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="1" />
            <circle cx="19" cy="12" r="1" />
            <circle cx="5" cy="12" r="1" />
          </svg>
        </button>
      </article>
      <div class="u-empty" data-u-map-empty hidden>
        <h2 class="u-section-heading">No matching properties</h2>
        <p>Choose another property type or clear the filter.</p>
      </div>
    </div>
    <div class="u-map__surface" aria-busy="false">
      <div class="u-map-state" data-u-map-notice hidden>
        <div class="u-map-state__art" aria-hidden="true">
          <svg viewBox="0 0 640 520" preserveAspectRatio="xMidYMid slice">
            <path
              class="u-map-state__block"
              d="M40 35h130v115H40zM200 35h150v115H200zM40 180h130v130H40zM200 180h150v130H200zM380 35h90v275h-90zM40 340h310v140H40z"
            />
            <path class="u-map-state__river" d="M570-20Q450 150 560 280T570 550" />
            <g class="u-map-state__markers">
              <rect x="120" y="120" width="90" height="34" rx="17" />
              <rect x="320" y="220" width="90" height="34" rx="17" />
              <rect x="200" y="360" width="90" height="34" rx="17" />
            </g>
          </svg>
        </div>
        <div class="u-map-state__card">
          <span class="u-map-state__icon" aria-hidden="true"
            ><svg
              viewBox="0 0 24 24"
              width="24"
              height="24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.5"
            >
              <path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3V6Z M9 3v15 M15 6v15" /></svg
          ></span>
          <div class="u-map-state__message">
            <span class="u-eyebrow" data-u-map-notice-label>Map view</span>
            <h3 class="u-section-heading" data-u-map-notice-title></h3>
            <p data-u-map-notice-copy></p>
          </div>
          <div class="u-map-state__actions">
            <button type="button" class="u-button" data-u-map-retry hidden>
              <svg
                aria-hidden="true"
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.75"
              >
                <path d="M20 7v5h-5M20 12a8 8 0 1 0-2 5" /></svg
              >Retry map</button
            ><button type="button" class="u-button u-button--quiet" data-u-map-show-list>
              View results <span class="u-map__arrow" aria-hidden="true">→</span>
            </button>
          </div>
          <span class="u-map-state__track" aria-hidden="true"></span>
        </div>
      </div>
      <div
        class="u-map-state"
        data-u-map-location-status
        role="region"
        aria-labelledby="unknown-location-title"
        hidden
      >
        <div class="u-map-state__card">
          <span class="u-map-state__icon" aria-hidden="true"
            ><svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.5"
            >
              <path d="M9 3a7 7 0 0 1 10 6c0 5-7 12-7 12l-4-5M5 6a7 7 0 0 0 0 7 M3 3l18 18" /></svg
          ></span>
          <div class="u-map-state__message">
            <span class="u-eyebrow" data-u-map-location-name></span>
            <h3 class="u-section-heading" id="unknown-location-title">Location unknown</h3>
            <p>This property has no address or coordinates yet. There is no map pin to show.</p>
          </div>
          <div class="u-map-state__actions">
            <a class="u-button" href="#map-selection">View property details</a>
          </div>
        </div>
      </div>
      <div
        class="u-map__canvas u-geo-map"
        tabindex="0"
        role="region"
        aria-label="Property map. Use arrow keys to pan, plus and minus to zoom."
      ></div>
    </div>
  </div>
  <section class="u-map__selection" id="map-selection" tabindex="-1" aria-label="Selected property details">
    <div
      class="u-sheet u-sheet--inline u-map__sheet"
      id="map-sheet"
      aria-labelledby="map-sheet-title"
      data-u-scroll-lock
    >
      <button
        type="button"
        class="u-icon-button u-icon-button--overlay u-sheet__close u-map__dismiss"
        data-u-sheet-close
        data-u-map-dismiss
        aria-label="Clear selection"
        title="Clear selection"
        hidden
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.75"
          aria-hidden="true"
        >
          <path d="M6 6L18 18M18 6L6 18" />
        </svg>
      </button>
      <p class="u-sr" data-u-map-selection role="status">Select a marker or result to inspect it.</p>
      <p class="u-hint" data-u-selection-empty>
        Select a property to explore its photos, features and review notes.
      </p>
      <div data-u-selection-facts hidden>
        <div class="u-gallery" data-u-viewer="gallery-modal" aria-label="Sample property photo placeholders">
          <div
            class="u-gallery__photos"
            tabindex="0"
            role="group"
            aria-label="Property photos. Swipe or use arrow keys to browse three images."
          >
            <figure>
              <a class="u-gallery__open" href="/design/gallery/img/house_exterior.jpg"
                ><img
                  data-u-selection-photo
                  src="/design/gallery/img/house_exterior.jpg"
                  alt="Exterior"
                  loading="lazy"
              /></a>
              <figcaption>Exterior · AI-generated sample</figcaption>
            </figure>
            <figure>
              <a class="u-gallery__open" href="/design/gallery/img/modern_interior.jpg"
                ><img src="/design/gallery/img/modern_interior.jpg" alt="Living space" loading="lazy"
              /></a>
              <figcaption>Living space · AI-generated sample</figcaption>
            </figure>
            <figure>
              <a class="u-gallery__open" href="/design/gallery/img/outdoor_space.jpg"
                ><img src="/design/gallery/img/outdoor_space.jpg" alt="Outdoor space" loading="lazy"
              /></a>
              <figcaption>Outdoor space · AI-generated sample</figcaption>
            </figure>
          </div>
        </div>
        <div class="u-property">
          <div>
            <h2 class="u-section-heading" id="map-sheet-title" data-u-selection-title>Property details</h2>
            <span class="u-tag" data-u-selection-kind></span>
            <p class="u-property__price" data-u-selection-price></p>
            <dl class="u-property__facts">
              <div>
                <dt>Layout</dt>
                <dd data-u-selection-layout></dd>
              </div>
              <div>
                <dt>Interior</dt>
                <dd data-u-selection-area></dd>
              </div>
              <div>
                <dt>Location</dt>
                <dd data-u-selection-location></dd>
              </div>
            </dl>
          </div>
          <div class="u-property__overview">
            <h3 class="u-section-heading">Property snapshot</h3>
            <p data-u-selection-description></p>
            <div class="u-callout" data-u-selection-location-notice hidden>
              <strong>Address not provided</strong>
              <p class="u-hint">
                Request a confirmed location before planning a visit. Photos and property details are still
                available.
              </p>
            </div>
            <h3 class="u-section-heading">Before a tour</h3>
            <p class="u-hint" data-u-selection-review></p>
            <div class="u-actions">
              <button type="button" class="u-button" data-u-selection-save aria-pressed="false">
                Save property
              </button>
              <span class="u-hint">Sample shortlist · this page only.</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>
  <div
    id="property-context"
    class="u-context-menu"
    popover="manual"
    role="menu"
    aria-label="Property actions"
  >
    <button type="button" role="menuitem" tabindex="-1" data-u-context-action="view">View details</button>
    <button type="button" role="menuitem" tabindex="-1" data-u-context-action="save">Save property</button>
    <button type="button" role="menuitem" tabindex="-1" data-u-context-action="share">Share property</button>
  </div>
  <p class="u-hint">Fictional listings with illustrative state-of-the-art AI-generated placeholder images.</p>
  <details class="u-panel u-map__guide">
    <summary id="map-contract-title">Pattern reference</summary>
    <div class="u-columns">
      <section aria-labelledby="map-behavior-title">
        <h2 class="u-section-heading" id="map-behavior-title">Interaction behavior</h2>
        <dl class="u-facts">
          <dt>Preview</dt>
          <dd>Hover or focus to highlight the matching card or marker.</dd>
          <dt>Select</dt>
          <dd>Activate a card or marker to open its details. Selection carries between views.</dd>
          <dt>Dismiss</dt>
          <dd>Clear selection or press Escape to return focus to the initiating control.</dd>
          <dt>Filter</dt>
          <dd>Update the list and map together. Clear selection only if its result is excluded.</dd>
          <dt>Unknown location</dt>
          <dd>
            Keep the listing and its details available. Show an explicit location state instead of a map pin.
          </dd>
        </dl>
      </section>
      <section class="u-map__review" aria-labelledby="map-review-title">
        <h2 class="u-section-heading" id="map-review-title">State previews</h2>
        <div class="u-field">
          <label for="map-state">Simulated renderer state</label>
          <span class="u-select"
            ><select id="map-state" data-u-map-state>
              <option value="ready">Ready</option>
              <option value="loading">Loading</option>
              <option value="error">Unavailable</option>
            </select></span
          >
        </div>
        <p class="u-hint">Inspect loading and failure states while keeping filters and selection.</p>
        <h3 class="u-section-heading">Integration notes</h3>
        <p class="u-hint">
          OpenFreeMap is the default provider. Keep its attribution visible when using a live map.
        </p>
        <ul class="u-hint">
          <li>Retry reconnects to the configured provider.</li>
          <li>Viewport searches require an explicit action.</li>
          <li>Clusters expose counts and keyboard access.</li>
        </ul>
      </section>
    </div>
  </details>
</section>

<dialog id="gallery-modal" class="u-viewer" aria-label="Property photo gallery">
  <div class="u-viewer__content">
    <button
      type="button"
      class="u-icon-button u-icon-button--overlay u-viewer__close"
      aria-label="Close gallery"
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
    <img id="gallery-image" src="" alt="" />
    <button
      type="button"
      class="u-icon-button u-icon-button--overlay u-viewer__nav u-viewer__nav--next"
      aria-label="Next image"
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M9 18l6-6-6-6" />
      </svg>
    </button>
    <div id="gallery-caption" class="u-viewer__caption"></div>
  </div>
</dialog>
```
