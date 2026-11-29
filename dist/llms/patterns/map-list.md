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

## Markup

```html
<section data-u-map-list data-u-remember="homes" aria-label="Homes for sale">
  <header class="u-map__heading">
    <div>
      <p class="u-group-label">Chicago, Illinois</p>
      <h1 class="u-page-title">Explore Chicago</h1>
    </div>
    <div class="u-map__tally">
      <p class="u-map__headline" data-u-map-count role="status">5 homes</p>
      <p class="u-map__shortlist"><span>Shortlist</span> <strong data-u-map-saved>0</strong></p>
    </div>
  </header>
  <div class="u-map__bar">
    <div class="u-field u-map__search">
      <label class="u-sr" for="map-search">Search by name or neighborhood</label>
      <input
        id="map-search"
        type="search"
        name="q"
        placeholder="Neighborhood or name"
        autocomplete="off"
        enterkeyhint="search"
        data-u-map-search
      />
    </div>
    <div class="u-map__chips" role="group" aria-label="Filters">
      <div class="u-field u-map__chip">
        <label class="u-sr" for="map-price">Price</label
        ><span class="u-select"
          ><select id="map-price" data-u-map-filter="price">
            <option value="all">Any price</option>
            <option value="0-600000">Under $600K</option>
            <option value="600000-900000">$600K to $900K</option>
            <option value="900000-">Over $900K</option>
          </select></span
        >
      </div>
      <div class="u-field u-map__chip">
        <label class="u-sr" for="map-beds">Bedrooms</label
        ><span class="u-select"
          ><select id="map-beds" data-u-map-filter="beds">
            <option value="all">Any beds</option>
            <option value="2">2+ beds</option>
            <option value="3">3+ beds</option>
            <option value="4">4+ beds</option>
          </select></span
        >
      </div>
      <div class="u-field u-map__chip">
        <label class="u-sr" for="property-kind">Home type</label
        ><span class="u-select"
          ><select id="property-kind" data-u-map-filter>
            <option value="all">Any type</option>
            <option>House</option>
            <option>Condo</option>
            <option>Townhouse</option>
            <option>Two-flat</option>
          </select></span
        >
      </div>
      <button type="button" class="u-button u-button--quiet" data-u-map-clear disabled>Clear</button>
    </div>
  </div>
  <p class="u-sr" data-u-map-announcement role="status"></p>
  <div class="u-map__layout" data-u-view="both">
    <div class="u-map__results" aria-label="Homes" data-u-columns="auto" data-u-card-size="roomy">
      <article
        class="u-card u-card--horizontal"
        data-u-record="bungalow"
        data-kind="House"
        data-price="645000"
        data-beds="3"
        data-area="1,400 sq ft"
        data-description="Front facade blueprint with limestone trim, covered porch, and octagonal bay."
        data-lat="41.972"
        data-lng="-87.712"
      >
        <div class="u-card__media">
          <img
            src="../media/bungalow/exterior-front-960.jpg"
            srcset="
              ../media/bungalow/exterior-front-480.webp 480w,
              ../media/bungalow/exterior-front-960.webp 960w
            "
            sizes="(min-width: 48em) 9rem, 40vw"
            alt="Architectural blueprint elevation of a 1920s brick bungalow with limestone trim, front porch, and bay window"
            width="960"
            height="640"
            loading="lazy"
            decoding="async"
          />
          <div class="u-card__tools">
            <button
              type="button"
              class="u-icon-button u-glass u-context-trigger"
              data-u-material="glass"
              data-u-context-menu="property-context"
              data-u-context-open
              aria-label="Actions for The Northfield Brick Bungalow"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="12" cy="12" r="1" />
                <circle cx="19" cy="12" r="1" />
                <circle cx="5" cy="12" r="1" />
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
          <h2 class="u-card__title">
            <a
              class="u-card__link"
              href="property-bungalow.html"
              data-u-select="bungalow"
              data-u-context-menu="property-context"
              >The Northfield Brick Bungalow</a
            >
          </h2>
          <p class="u-card__meta">Maple Grove Park</p>
        </div>
        <ul data-u-photos hidden>
          <li>
            <a href="../media/bungalow/exterior-front-1600.webp" data-u-room="Front exterior"
              ><img
                src="../media/bungalow/exterior-front-480.webp"
                alt="Architectural blueprint elevation of a 1920s brick bungalow with limestone trim, front porch, and bay window"
                width="480"
                height="320"
            /></a>
          </li>
          <li>
            <a href="../media/bungalow/exterior-front-dusk-1600.webp" data-u-room="Front exterior at dusk"
              ><img
                src="../media/bungalow/exterior-front-dusk-480.webp"
                alt="Dusk architectural blueprint of the brick bungalow showing illuminated window bays and front porch"
                width="480"
                height="320"
            /></a>
          </li>
          <li>
            <a href="../media/bungalow/exterior-rear-yard-1600.webp" data-u-room="Rear yard"
              ><img
                src="../media/bungalow/exterior-rear-yard-480.webp"
                alt="Rear yard architectural blueprint showing back steps, lawn, and detached brick garage"
                width="480"
                height="320"
            /></a>
          </li>
          <li>
            <a href="../media/bungalow/garage-alley-1600.webp" data-u-room="Garage"
              ><img
                src="../media/bungalow/garage-alley-480.webp"
                alt="Architectural blueprint detail of the detached two-car brick garage off the rear alley"
                width="480"
                height="320"
            /></a>
          </li>
          <li>
            <a href="../media/bungalow/living-1-1600.webp" data-u-room="Living room"
              ><img
                src="../media/bungalow/living-1-480.webp"
                alt="Architectural blueprint of the living room facing the street bay window with mid-century sofa and walnut table"
                width="480"
                height="320"
            /></a>
          </li>
        </ul>
      </article>
      <article
        class="u-card u-card--horizontal"
        data-u-record="courtyard"
        data-kind="House"
        data-price="1180000"
        data-beds="3"
        data-area="2,350 sq ft"
        data-description="Modern single-story courtyard house elevation."
        data-lat="41.934"
        data-lng="-87.645"
      >
        <div class="u-card__media">
          <img
            src="../media/courtyard/exterior-960.jpg"
            srcset="../media/courtyard/exterior-480.webp 480w, ../media/courtyard/exterior-960.webp 960w"
            sizes="(min-width: 48em) 9rem, 40vw"
            alt="Architectural blueprint of a modern single-story cedar, glass, and concrete courtyard house"
            width="960"
            height="640"
            loading="lazy"
            decoding="async"
          />
          <div class="u-card__tools">
            <button
              type="button"
              class="u-icon-button u-glass u-context-trigger"
              data-u-material="glass"
              data-u-context-menu="property-context"
              data-u-context-open
              aria-label="Actions for The Cedar &amp; Glass Courtyard Residence"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="12" cy="12" r="1" />
                <circle cx="19" cy="12" r="1" />
                <circle cx="5" cy="12" r="1" />
              </svg>
            </button>
          </div>
        </div>
        <div class="u-card__body">
          <div class="u-card__head">
            <p class="u-card__price">$1,180,000</p>
            <span class="u-tag u-card__status u-tag--info">Coming soon</span>
          </div>
          <ul class="u-card__facts">
            <li>3 <abbr title="bedrooms">bd</abbr></li>
            <li>2.5 <abbr title="bathrooms">ba</abbr></li>
            <li>2,350 sq ft</li>
          </ul>
          <h2 class="u-card__title">
            <a
              class="u-card__link"
              href="property-courtyard.html"
              data-u-select="courtyard"
              data-u-context-menu="property-context"
              >The Cedar &amp; Glass Courtyard Residence</a
            >
          </h2>
          <p class="u-card__meta">Ravine Bluffs</p>
        </div>
        <ul data-u-photos hidden>
          <li>
            <a href="../media/courtyard/exterior-1600.webp" data-u-room="Exterior"
              ><img
                src="../media/courtyard/exterior-480.webp"
                alt="Architectural blueprint of a modern single-story cedar, glass, and concrete courtyard house"
                width="480"
                height="320"
            /></a>
          </li>
          <li>
            <a href="../media/courtyard/living-1600.webp" data-u-room="Living room"
              ><img
                src="../media/courtyard/living-480.webp"
                alt="Architectural blueprint of the courtyard house living room with floor-to-ceiling glass walls"
                width="480"
                height="320"
            /></a>
          </li>
          <li>
            <a href="../media/courtyard/kitchen-1600.webp" data-u-room="Kitchen"
              ><img
                src="../media/courtyard/kitchen-480.webp"
                alt="Architectural blueprint of the minimalist courtyard kitchen with waterfall island"
                width="480"
                height="320"
            /></a>
          </li>
        </ul>
      </article>
      <article
        class="u-card u-card--horizontal"
        data-u-record="condo"
        data-kind="Condo"
        data-price="515000"
        data-beds="2"
        data-area="1,280 sq ft"
        data-description="1990s mid-rise residential tower facade."
        data-lat="41.8895"
        data-lng="-87.6365"
      >
        <div class="u-card__media">
          <img
            src="../media/condo/exterior-960.jpg"
            srcset="../media/condo/exterior-480.webp 480w, ../media/condo/exterior-960.webp 960w"
            sizes="(min-width: 48em) 9rem, 40vw"
            alt="Architectural blueprint elevation of a 1990s mid-rise residential condominium building"
            width="960"
            height="640"
            loading="lazy"
            decoding="async"
          />
          <div class="u-card__tools">
            <button
              type="button"
              class="u-icon-button u-glass u-context-trigger"
              data-u-material="glass"
              data-u-context-menu="property-context"
              data-u-context-open
              aria-label="Actions for The Lakeshore Mid-Rise Residence"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="12" cy="12" r="1" />
                <circle cx="19" cy="12" r="1" />
                <circle cx="5" cy="12" r="1" />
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
          <h2 class="u-card__title">
            <a
              class="u-card__link"
              href="property-condo.html"
              data-u-select="condo"
              data-u-context-menu="property-context"
              >The Lakeshore Mid-Rise Residence</a
            >
          </h2>
          <p class="u-card__meta">Harbor Commons</p>
        </div>
        <ul data-u-photos hidden>
          <li>
            <a href="../media/condo/exterior-1600.webp" data-u-room="Exterior"
              ><img
                src="../media/condo/exterior-480.webp"
                alt="Architectural blueprint elevation of a 1990s mid-rise residential condominium building"
                width="480"
                height="320"
            /></a>
          </li>
          <li>
            <a href="../media/condo/living-1600.webp" data-u-room="Living room"
              ><img
                src="../media/condo/living-480.webp"
                alt="Architectural blueprint of the corner condo living space with full-height window mullions and light floors"
                width="480"
                height="320"
            /></a>
          </li>
          <li>
            <a href="../media/condo/view-1600.webp" data-u-room="View"
              ><img
                src="../media/condo/view-480.webp"
                alt="Architectural blueprint view through floor-to-ceiling windows toward an unbranded urban skyline"
                width="480"
                height="320"
            /></a>
          </li>
        </ul>
      </article>
      <article
        class="u-card u-card--horizontal"
        data-u-record="greystone"
        data-kind="Two-flat"
        data-price="890000"
        data-beds="4"
        data-area="2,900 sq ft"
        data-description="1890s rusticated limestone greystone facade with projecting bay."
        data-lat="41.889"
        data-lng="-87.668"
      >
        <div class="u-card__media">
          <img
            src="../media/greystone/exterior-960.jpg"
            srcset="../media/greystone/exterior-480.webp 480w, ../media/greystone/exterior-960.webp 960w"
            sizes="(min-width: 48em) 9rem, 40vw"
            alt="Architectural blueprint of an 1890s Chicago greystone two-flat with carved limestone facade and bay window"
            width="960"
            height="640"
            loading="lazy"
            decoding="async"
          />
          <div class="u-card__tools">
            <button
              type="button"
              class="u-icon-button u-glass u-context-trigger"
              data-u-material="glass"
              data-u-context-menu="property-context"
              data-u-context-open
              aria-label="Actions for The Limestone Two-Flat Greystone"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="12" cy="12" r="1" />
                <circle cx="19" cy="12" r="1" />
                <circle cx="5" cy="12" r="1" />
              </svg>
            </button>
          </div>
        </div>
        <div class="u-card__body">
          <div class="u-card__head">
            <p class="u-card__price">$890,000</p>
            <span class="u-tag u-card__status u-tag--neutral">Sold</span>
          </div>
          <ul class="u-card__facts">
            <li>4 <abbr title="bedrooms">bd</abbr></li>
            <li>3 <abbr title="bathrooms">ba</abbr></li>
            <li>2,900 sq ft</li>
          </ul>
          <h2 class="u-card__title">
            <a
              class="u-card__link"
              href="property-greystone.html"
              data-u-select="greystone"
              data-u-context-menu="property-context"
              >The Limestone Two-Flat Greystone</a
            >
          </h2>
          <p class="u-card__meta">Founders Square</p>
        </div>
        <ul data-u-photos hidden>
          <li>
            <a href="../media/greystone/exterior-1600.webp" data-u-room="Exterior"
              ><img
                src="../media/greystone/exterior-480.webp"
                alt="Architectural blueprint of an 1890s Chicago greystone two-flat with carved limestone facade and bay window"
                width="480"
                height="320"
            /></a>
          </li>
          <li>
            <a href="../media/greystone/living-1600.webp" data-u-room="Living room"
              ><img
                src="../media/greystone/living-480.webp"
                alt="Architectural blueprint of the greystone parlor with tall ceilings, front bay windows, and millwork trim"
                width="480"
                height="320"
            /></a>
          </li>
          <li>
            <a href="../media/greystone/kitchen-1600.webp" data-u-room="Kitchen"
              ><img
                src="../media/greystone/kitchen-480.webp"
                alt="Architectural blueprint of the renovated greystone kitchen with tall cabinetry and center island"
                width="480"
                height="320"
            /></a>
          </li>
        </ul>
      </article>
      <article
        class="u-card u-card--horizontal"
        data-u-record="townhouse"
        data-kind="Townhouse"
        data-price="765000"
        data-beds="3"
        data-area="2,100 sq ft"
        data-description="Three-story brick and fiber-cement townhouse with rooftop pergola."
        data-lat="41.888"
        data-lng="-87.6405"
      >
        <div class="u-card__media">
          <img
            src="../media/townhouse/exterior-960.jpg"
            srcset="../media/townhouse/exterior-480.webp 480w, ../media/townhouse/exterior-960.webp 960w"
            sizes="(min-width: 48em) 9rem, 40vw"
            alt="Architectural blueprint of a new-build 3-story townhouse in brick and charcoal fiber-cement with rooftop deck"
            width="960"
            height="640"
            loading="lazy"
            decoding="async"
          />
          <div class="u-card__tools">
            <button
              type="button"
              class="u-icon-button u-glass u-context-trigger"
              data-u-material="glass"
              data-u-context-menu="property-context"
              data-u-context-open
              aria-label="Actions for The Charcoal &amp; Brick Rowhouse"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="12" cy="12" r="1" />
                <circle cx="19" cy="12" r="1" />
                <circle cx="5" cy="12" r="1" />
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
          <h2 class="u-card__title">
            <a
              class="u-card__link"
              href="property-townhouse.html"
              data-u-select="townhouse"
              data-u-context-menu="property-context"
              >The Charcoal &amp; Brick Rowhouse</a
            >
          </h2>
          <p class="u-card__meta">Canal District</p>
        </div>
        <ul data-u-photos hidden>
          <li>
            <a href="../media/townhouse/exterior-1600.webp" data-u-room="Exterior"
              ><img
                src="../media/townhouse/exterior-480.webp"
                alt="Architectural blueprint of a new-build 3-story townhouse in brick and charcoal fiber-cement with rooftop deck"
                width="480"
                height="320"
            /></a>
          </li>
          <li>
            <a href="../media/townhouse/living-1600.webp" data-u-room="Living room"
              ><img
                src="../media/townhouse/living-480.webp"
                alt="Architectural blueprint of the open-concept second-floor townhouse living and dining level"
                width="480"
                height="320"
            /></a>
          </li>
          <li>
            <a href="../media/townhouse/kitchen-1600.webp" data-u-room="Kitchen"
              ><img
                src="../media/townhouse/kitchen-480.webp"
                alt="Architectural blueprint of the modern townhouse kitchen with quartz counters and brass fixtures"
                width="480"
                height="320"
            /></a>
          </li>
        </ul>
      </article>
      <div class="u-empty" data-u-map-empty hidden>
        <h2 class="u-section-heading">No homes match</h2>
        <p>Widen the price, bedrooms or type, or start over.</p>
        <button type="button" class="u-button" data-u-map-clear>Clear filter</button>
      </div>
    </div>
    <div class="u-map__stage">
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
      <section class="u-map__selection" id="map-selection" tabindex="-1" aria-label="Selected home">
        <div
          class="u-sheet u-sheet--inline u-map__sheet"
          data-u-sheet-inline-from="64em"
          id="map-sheet"
          aria-labelledby="map-sheet-title"
          data-u-scroll-lock
        >
          <header class="u-overlay__header">
            <h2 class="u-overlay__title" id="map-sheet-title" data-u-selection-title tabindex="-1">
              Property details
            </h2>
            <button type="button" class="u-icon-button" data-u-map-back aria-label="Show map">
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                aria-hidden="true"
              >
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
            <button
              type="button"
              class="u-icon-button u-overlay__close u-map__dismiss"
              data-u-sheet-close
              data-u-map-dismiss
              aria-label="Close details"
              hidden
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                aria-hidden="true"
              >
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </header>
          <p class="u-sr" data-u-map-selection role="status">Select a marker or result to inspect it.</p>
          <p class="u-hint" data-u-selection-empty>Select a home to explore its photos and facts.</p>
          <div
            class="u-map__detail"
            data-u-selection-facts
            tabindex="0"
            role="region"
            aria-label="Property photos and details"
            hidden
          >
            <div class="u-gallery u-map__photos" data-u-viewer="gallery-modal">
              <div
                class="u-gallery__photos"
                tabindex="0"
                role="group"
                aria-label="Photos. Swipe or use arrow keys to browse."
                data-u-selection-photos
              ></div>
            </div>
            <div class="u-map__summary">
              <span class="u-group-label" data-u-selection-kind></span>
              <div class="u-card__head">
                <p class="u-card__price" data-u-selection-price></p>
                <span class="u-tag u-card__status" data-u-selection-status></span>
              </div>
              <p class="u-map__layout-line" data-u-selection-layout></p>
              <p class="u-card__meta" data-u-selection-location></p>
              <p data-u-selection-description></p>
            </div>
          </div>
          <footer class="u-overlay__footer" data-u-selection-actions hidden>
            <button type="button" class="u-button u-button--quiet" data-u-selection-save aria-pressed="false">
              Save property
            </button>
            <a class="u-button" href="#" data-u-selection-open>View full details</a>
          </footer>
        </div>
      </section>
    </div>
    <fieldset class="u-segmented u-map__views">
      <legend class="u-sr">View</legend>
      <div class="u-segmented__track">
        <label class="u-segmented__option"
          ><input
            class="u-segmented__input"
            type="radio"
            name="map-view"
            value="both"
            data-u-map-view="both"
            checked
          /><span class="u-segmented__label">Map</span></label
        >
        <label class="u-segmented__option"
          ><input
            class="u-segmented__input"
            type="radio"
            name="map-view"
            value="list"
            data-u-map-view="list"
          /><span class="u-segmented__label">List</span></label
        >
      </div>
    </fieldset>
  </div>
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
  <p class="u-hint u-map__note">Example data · AI-generated photos</p>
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
