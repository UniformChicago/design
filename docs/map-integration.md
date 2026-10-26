# Maps: working default, configurable provider

The default is MapLibre GL JS 6.13.0 with OpenFreeMap: street maps, labels, light/dark themes, no account or API key. OpenFreeMap states that its public instance is free with no view/request limits; this is a third-party service, not a Uniform availability guarantee. Required provider/data attribution stays visible.

The map/list UI is independent of the renderer and tile provider. Core design.css does not load a map library or make network requests. Mounting the default map does request external styles, tiles, glyphs and sprites from tiles.openfreemap.org.

## Default integration

Retrieve `node scripts/design.mjs recipe map-list` or WebMCP `get_recipe({id: "map-list"})`. Load the returned markup, stylesheet list and classic scripts, then initialize from an external ES module:

```js
import * as maplibre from "./dist/vendor/maplibre/maplibre-gl.mjs";
maplibre.setWorkerUrl(
  new URL("./dist/vendor/maplibre/maplibre-gl-worker.mjs?v=6.13.0", import.meta.url).href,
);
const root = document.querySelector("[data-u-map-list]");
const connection = UniformMapList.connect(root, {
  maplibre,
  records: [{ id: "example", title: "Example property", label: "$425,000", location: [41.94, -87.67] }],
});
// connection.reload() retries the current provider.
// connection.destroy() runs before removing the root.
```

Styles, in order: `design.css`, `maplibre-gl.css` (MapLibre styles in the lowest kit layer), `map.css`. Classic scripts: `maplibre.js`, `map-list.js`. Serve over HTTP(S); workers and module imports need a normal web origin. The package contains the pinned upstream runtime, worker, CSS, license and provenance hashes; no CDN script dependency is needed.

Record locations use `[latitude, longitude]`, converted internally for MapLibre. IDs must match the `data-u-record` cards. Records without locations stay in the list. Replace the example cards and data together. Records are fixed for a mount; destroy/remount to replace the dataset. Use unique HTML IDs across instances. The optional state controls inside “Pattern reference” can be omitted.

## The `<u-map-list>` element

One line around the static markup gives the page a self-wiring map list that loads its renderer lazily:

```html
<u-map-list data-u-renderer="maplibre">…the pattern's <section data-u-map-list> markup…</u-map-list>
```

The element is light DOM, so the cards, filter and details are the page's own markup and work with scripts off. When it is connected it wires the list (selection, filters, details, shortlist). It loads no map code until it is within `data-u-margin` of the viewport (default `200px`): then it imports `maplibre.js` and `vendor/maplibre/maplibre-gl.mjs` (or `vendor/leaflet.js` and `map.js` for `data-u-renderer="leaflet"`) from `data-u-base`, which defaults to the folder `map-list.js` was served from. Load `map-list.js` with a classic script; keep `maplibre-gl.css` and `map.css` as ordinary stylesheets. `element.load()` loads the renderer at once.

Live data goes in with `setData(items)`. Items can have any shape: `options.fields` maps each record field to a path (`"price.amount"`) or a function of the item. Adopter fields are never `data-u-*` attributes.

```js
const list = document.querySelector("u-map-list");
list.options = {
  fields: {
    id: "listing.key",
    title: "listing.name",
    price: "ask",
    currency: "cur",
    lat: "geo.lat",
    lng: (item) => item.geo.lon,
  },
};
list.setData(items); // throws a TypeError before touching the page if ids repeat or are missing
```

The fields are `id`, `title`, `kind`, `layout`, `label`, `price`, `currency`, `place`, `area`, `description`, `review`, `lat`, `lng`, `status`, `statusLabel` and `image` (`UniformMapList.dataFields`). `setData` replaces the result cards (not the empty-state notice beside them), offers the kinds in the data in the filter, hands the map the new records and keeps the camera where the person left it. A selected record that is gone is cleared. Records without a valid location stay in the list. `options.attributeFields` renames the data attributes the cards carry (`UniformMapList.fields`: `kind`, `area`, `description`, `review`, `lat`, `lng`, `price`, `currency`, `status`, `statusLabel`). The map reads `price`, `currency` and `status` from the cards, so static markup and generated cards behave the same.

Disconnecting the element destroys its map, listeners, observers and timers and stops any load in flight; connecting it again wires it anew. A renderer that fails to load puts the map in its error state with Retry, and the list keeps working. The element dispatches the list's events (`uniform:map-select`, `uniform:map-filter`, `uniform:map-preview`) and `uniform:map-state` with `detail.state`.

## Marker grammar

Both adapters draw markers through one grammar, `UniformMapList.grammar`, in `map-list.js` (load it before `maplibre.js` or `map.js`). The renderer supplies only where a point sits on screen and how to add, move and remove an element; what a marker says does not depend on the renderer or the tile provider.

- **Price.** A record with a numeric `price` shows it as compact currency through `Intl` (`$310K`), truncated rather than rounded, so `$999,999` never reads `$1M`. The full value (`$310,000`) is in the accessible name. A record without a price shows its `label`.
- **Price-range clusters.** Markers whose hit areas overlap join one group in screen space. A group of priced records shows the range of its members, `$310K\u2013$560K` (equal prices show one price). When any member has no price, or the currencies differ, it shows the count. The accessible name always says both the count and the range: "2 properties, $310,000\u2013$560,000. Expand group". Activating a group zooms just far enough to split it; members at one location, or at the maximum zoom, open a dialog of choices.
- **Status.** A record's `status` is `success`, `warning`, `danger` or `info` (`ok`, `warn` and `error` also work). The marker adds the shared `u-status` glyph (circle \u2713, triangle !, octagon \u00d7, square i) on a surface chip, and the status words join the accessible name: the record's `statusLabel`, or the catalog's `map.statusSuccess` and its siblings. A group shows a status only when its members share one.
- **Selection and preview.** Selection is `aria-pressed="true"` (inverted marker); preview, from hovering or focusing the matching card, is `data-u-preview="true"` (a ring, never an outline).
- **Targets.** Every marker is at least 44px by 44px; a range marker is as wide as its text needs.
- **Words.** The joiner is the catalog string `map.range` (`{from}\u2013{to}`), so any language can change it; the prices follow the page language.

## Choose a different provider

Supply a MapLibre-compatible style URL or style object. A single style stays the same across theme changes:

```js
const connection = UniformMapList.connect(root, {
  maplibre,
  records,
  provider: {
    style: "https://your-provider.example/style.json?key=YOUR_PUBLIC_BROWSER_KEY",
    // Optional transformRequest(url, resourceType) for provider-specific requests.
  },
});
```

Or provide `lightStyle` and `darkStyle` URLs/objects. Custom configuration fully replaces the OpenFreeMap default; failure never silently sends requests to another provider. Style changes and retry preserve the viewport, selection and filters.

Provider keys, usage limits, browser-origin restrictions, attribution and CSP origins belong to the consuming application. Use only browser-safe public credentials. Style definitions are trusted application configuration. A Mapbox/Google-specific SDK is not interchangeable with a MapLibre style; it needs its own renderer adapter.

## Provider fallback chain, list-only state and placeholder

`options.providers` is an ordered list. Each entry names its renderer (`"maplibre"`, `"leaflet"` or an adapter object) and carries that renderer's settings: a `style` (or `lightStyle` and `darkStyle`, `transformRequest`, `attribution`) for MapLibre; `tiles` (a `{z}/{x}/{y}` URL template), `subdomains`, `maxZoom` and `attribution` for Leaflet. The first entry is tried first.

```js
list.options = {
  providers: [
    { renderer: "maplibre", style: "https://tiles.example/style.json" },
    { renderer: "leaflet", tiles: "https://backup.example/{z}/{x}/{y}.png", attribution: "Backup tiles" },
  ],
};
```

A style, tile or library failure (including a timeout, or a renderer file that does not load) moves to the next entry. The new renderer takes up the records, the filter and the selection the person already has. A renderer is loaded only when its turn comes, so a healthy first provider never downloads the fallback's library. When every entry has failed, the map is replaced by a **list-only state**: the results take the full width, a callout says "Showing the list only" (`mapList.listOnlyTitle` and `mapList.listOnlyCopy`, in the string catalog like every other word), the map and split views are disabled and a "Try the map again" button starts the chain over from the first entry. `uniform:map-state` reports `loading`, `ready`, `error` and `list-only`. Without `providers`, one provider that fails keeps the earlier error state with Retry.

Until the renderer is ready the canvas shows a **static placeholder**: a light SVG, drawn from the records' own locations, that fills the canvas without changing its size, so nothing shifts when the map arrives. It is decorative (`aria-hidden`) and is removed at `ready` or `list-only`.

### The adapter interface

MapLibre and Leaflet sit behind one interface, and so can any other renderer. An adapter is `{ id, mount(root, options) }`. `options` carries `records`, `provider`, `clustering`, `strings`, `locale`, the renderer's own library (`maplibre` or `leaflet`) and three callbacks: `onState(state, error)`, `onPreview(id | null)` and `onSelect(id, keyboard, originElement)`. What `mount` returns has `select(id)`, `preview(id)`, `filter(ids)`, `setRecords(records)`, `reload()`, `resize()` and `destroy()` (`UniformMapList.adapterMethods`); `connect()` throws a `TypeError` naming any that are missing. An adapter draws markers by building a host for `UniformMapList.grammar.markerLayer` (`project`, `unproject`, `add`, `atMaxZoom`, `expand`), so grouping, price ranges, status and member choices are the same for every renderer.

## Layers and the legend

GeoJSON layers draw over the basemap, in both adapters:

```js
list.setOverlays([
  { id: "parks", label: "Parks", data: parksGeoJson },
  { id: "transit", label: "Transit lines", data: linesGeoJson, visible: false },
]);
```

(`options.overlays` takes the same list before the map loads; on a bare `connect()` use `connection.setOverlays(layers)`.) A layer is `{ id, label, data, visible?, series? }`; `data` is any GeoJSON object, and ids must be unique. Polygons are filled and outlined, lines are stroked and points are dots; MapLibre draws them under the style's labels.

The colors are the system's chart roles and nothing else: layer 1 takes `--u-color-chart-1`, up to layer 5, and the sixth and later take `--u-color-chart-other`. The renderer reads each color from the legend swatch that wears the role, so a theme change redraws them, and no hex value or brand color is involved. Lines also differ by pattern (solid, dashed, dotted) so layers are not told apart by hue alone.

A layers button (an overlay icon button) sits in the tools column at the start edge of the map. It opens the **legend**: one row per layer, with a swatch in its chart role, its label and an icon-button toggle named for the layer (`aria-pressed` while it shows). Toggling shows or hides the layer without redrawing the others, announces the change through the list's status line and dispatches `uniform:map-overlay` with `{ id, visible }`. Escape closes the legend. The tools show while the map is ready. An adapter without `setOverlays` (the optional half of the adapter interface, with `setOverlayVisible`) still gets the legend, with a stated note that its map cannot draw the layers.

## Renderer alternatives

`renderer` accepts an adapter with `mount(root, options)` returning `select(id)`, `preview(id)`, `filter(ids)`, `reload()`, `resize()` and `destroy()`. The adapter calls `onState("loading"|"ready"|"error")`, `onPreview(id|null)` and `onSelect(id, keyboard, originatingElement)`.

The earlier Leaflet boundary renderer remains available explicitly. Load `vendor/leaflet.js`, `leaflet.css` and `map.js`, then pass `renderer: UniformMap`, `leaflet: L`, records and an abortable `source({signal})` returning GeoJSON. This alternative does not use OpenFreeMap. Its local Chicago data fixture is retained for testing; it is no longer the default basemap.

## Interaction and failure behavior

- Pan/pinch, keyboard navigation and accessible zoom buttons; wheel zoom is disabled to preserve page scrolling.
- Markers and list cards share selection/hover state. Selection scrolls only the results pane.
- Map loading/error overlays keep the renderer's dimensions stable. The list remains usable if WebGL or the provider fails.
- Initial framing uses located records. Retry and theme changes preserve the camera, visible records and selection.
- Default theme follows the containing `data-u-theme` element. Reduced motion disables zoom-control animation.
- Retry recreates the provider map; stale events from a removed instance cannot update state. Teardown removes map resources, listeners, timers and observers.
- Overlapping marker hit areas cluster by default. Activate a count to zoom in; shared coordinates or maximum zoom open a native dialog of members. Counts and selection indicators follow filters. Pass `clustering: false` to opt out.
- Clustering runs in screen space on movement completion, resize and filter changes; it is intended for modest client collections, not server-scale datasets.
- Geocoding, live listings, viewport queries and backends are outside this contract.

## CSP and verification

### Content Security Policy for a map page

The default map page runs under this policy (`workflows/map.html`), with no `unsafe-inline`, `unsafe-eval` or `data:` source:

```
default-src 'self'; script-src 'self'; style-src 'self';
img-src 'self' blob: https://tiles.openfreemap.org;
font-src 'self'; connect-src 'self' https://tiles.openfreemap.org;
worker-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'
```

- `worker-src 'self'`: MapLibre runs tile parsing in a worker. Serve `maplibre-gl-worker.mjs` from your own origin and point `setWorkerUrl` at it. No `blob:` worker is needed.
- `img-src`: `'self'` for the kit's images, `blob:` for decoded map imagery, and the tile provider origin for sprites and raster tiles. Add your provider's image and sprite origins.
- `connect-src`: `'self'` plus every origin the style fetches from: the style JSON, TileJSON, vector tiles, glyphs and sprites. For OpenFreeMap that is `https://tiles.openfreemap.org`. A custom provider replaces it; a provider that serves tiles from a separate CDN host needs that host as well.
- `style-src 'self'`: the kit and MapLibre position elements through the CSSOM, so no inline `style` attribute or `<style>` element is created. The zoom controls are plain buttons with an SVG icon built as DOM nodes, so MapLibre's `data:` toolbar images are never used.
- `font-src 'self'`: map labels are drawn from glyph PBFs fetched under `connect-src`, not from font files.

The attribution control is the kit's own. It is built with `createElement` and `textContent` and renders real links; only `http(s)` links become anchors.

- The default provider shows OpenFreeMap, OpenMapTiles and OpenStreetMap.
- `provider.attribution`, a list of `{ text, href? }` entries, is an explicit override and always wins.
- Without it, the control shows the credits the loaded style declares in `sources[*].attribution` (and the loaded TileJSON's attribution), without duplicates, and updates when the style or its sources change. Those values are HTML strings, so the kit reads them with a small tokenizer instead of an HTML parser: text is kept, `<a href="http(s)://...">` becomes a link, every other tag is dropped, `<script>` and `<style>` content is dropped, and an unclosed tag ends the input. Links with any other scheme render as plain text. If the style declares nothing, there is nothing true to show: the control stays empty and the kit logs a console warning once the map loads, naming `provider.attribution`. Pass the credits your provider's terms require.

The Leaflet renderer takes `attribution` as a string or the same list.

### Trusted Types

Kit scripts (`interactions/*.js`, `atmosphere/*.js`, `agent/*.mjs`) contain no HTML or code injection sinks, and `scripts/lint-sinks.mjs` enforces that. A page can enforce `require-trusted-types-for 'script'` for the kit with no policy of its own; a test mounts the dialogs, stepper, collection filter, context menu and map list under that header and asserts zero violations in Chromium. Other engines ignore the directive and run the same behaviors.

MapLibre is third-party code and is not covered by that guarantee. With the default style, its worker constructor receives the worker URL as a string, which Trusted Types treats as a script URL sink. Pages that enforce Trusted Types install a default policy that admits only a same-origin script URL, before MapLibre loads:

```js
if (window.trustedTypes?.createPolicy) {
  trustedTypes.createPolicy("default", {
    createScriptURL(value) {
      if (new URL(value, location.href).origin === location.origin) return value;
      throw new TypeError("Blocked a cross-origin script URL: " + value);
    },
  });
}
```

Serve this from your own origin as an external script that loads first. If you list policy names with a `trusted-types` directive, include `default`. A report-only run of the map page (`require-trusted-types-for 'script'` in `Content-Security-Policy-Report-Only`) reports one sink in the vendored runtime: the `Worker constructor` call in `vendor/maplibre/maplibre-gl.mjs`. Nothing is reported from kit scripts. With the default policy installed and the header enforced, the map renders, zooms and selects with zero violations. These runs use an intercepted style with no tile sources; a provider style that adds sprites, glyphs or tiles was not run in report-only mode, so confirm your own provider under report-only first.

Node tests cover provider override, coordinate conversion, theme/retry state preservation, stale events, cleanup and package assets using renderer test doubles. Browser integration tests use an intercepted style for deterministic checks, not public tile downloads. This session cannot bind the preview server, so real rendering, GPU/gesture compatibility and native WebMCP verification remain outstanding. The public light/dark style and TileJSON endpoints were fetched successfully; that is not a browser rendering test.

Sources: [OpenFreeMap](https://openfreemap.org/), [provider integration guide](https://openfreemap.org/quick_start/), [MapLibre installation/CSP](https://maplibre.org/maplibre-gl-js/docs/).

## Listing gallery and contextual actions

The preview switches between the split map/list surface and a full-width gallery. Gallery settings offer automatic, two or three columns plus photo or compact cards. Mobile galleries use one column. These controls preserve filters, selection and the sample shortlist.

Context actions are optional. Load `widgets.css` after `design.css`, load `context-menu.js`, and call `UniformContextMenu.mount(root)`. Opt in only intended controls with `data-u-context-menu="menu-id"`; include a visible button with `data-u-context-open` for touch and keyboard users. Native menus remain available elsewhere and on unsupported hosts. Shift-right-click also preserves the native browser menu where the browser delivers that event.

Menus use native auto popovers, viewport-clamped cursor placement, arrow/Home/End navigation and Escape dismissal. Their position lives in the linked stylesheet through CSSOM; no inline style attribute or style element is added. Menu items dispatch `uniform:context-action` with `{action, trigger}`. Consumers provide the action handlers. The property fixture implements detail navigation, shortlist toggling and price copying, with clipboard failure announcements. Dispose the function returned by `mount` before removing a root.

Selecting a record without coordinates replaces the geographic view with an explicit unknown-location panel. The listing, photos and facts remain available. Renderer loading and failure states remain separate and take precedence while the provider is unavailable.

## Listing share previews

Set `data-u-share-url` on each `[data-u-record]` card to its public listing page. The Share property action uses that URL with the native share sheet, or copies the link when native sharing is unavailable. Without this attribute, it uses the current page with a property-selection hash.

The destination page must serve Open Graph metadata in its initial HTML: an absolute `og:url`, `og:title`, and an absolute `og:image` pointing to the property photo, with a default branded image when no photo is available. A hash selects a record in the browser but does not provide distinct metadata to share crawlers. The docs build demonstrates this with five static sample listing pages and labeled, watermarked photo cards. Consumers provide their own listing routes and image assets.

To regenerate the docs photo cards after changing sample photos or branding, run `node scripts/render-property-share.mjs`. Generated files in `site/share/` are committed; releases do not rerender them.

## Phone details sheet

On phones the selected record's details open as a sheet built on CSS scroll snap: wrap the details in `.u-map__sheet` inside `.u-map__selection`, with the dismiss control as the sheet's first child. The browser's own scrolling tracks the finger, reverses and springs back.

The sheet opens at a peek position and expands when dragged up. The script reports where it rests as `data-u-state="peek"` or `data-u-state="expanded"` on `.u-map__selection`, so a page can style or react to either. Tapping the dimmed backdrop above the sheet, dragging the sheet down past the peek, pressing Escape or using the dismiss control closes it.

While the sheet is open, everything outside the sheet and its ancestors is made `inert`, so Tab, taps and assistive technology stay inside it. Elements that were already inert stay inert, dialogs (such as the photo viewer) stay reachable, and the page is restored exactly as it was when the sheet closes, the viewport widens or the map list is destroyed. A live region outside the sheet does not announce while it is open; put announcements that must be heard inside the sheet.

Add `data-u-scroll-lock` to the selection to lock page scrolling while the sheet is expanded; menus and tooltips never lock.

## Area filter: draw, radius, search this area

Add `data-u-draw` to `<u-map-list>` (or `draw: true` to `UniformMapList.connect` with `loadDraw`) and the map gets an Area tools toggle under the layers toggle. Its panel offers Draw an area and Set a radius (press and drag on the map), Search this area and Clear area. Search this area is the keyboard alternative: it filters to what the map shows now. The tools are `map-draw.js`, which is not requested until the toggle is first used. The filter limits the cards and the markers together and composes with the kind filter; the list count, a polite status, reads "N properties in this area". Records without a location are outside any area.

`uniform:map-area` carries `{ cleared, shape, geometry, ids, count }`: `shape` is `polygon`, `radius` or `view`, `geometry` is a GeoJSON Polygon (a radius also gives `center` as `[latitude, longitude]` and `radius` in meters), and clearing sends `cleared: true` with `geometry: null`. Both shipped adapters have `geo()` (the view's bounds, `project`, `unproject` and `onMove`), which the tools need. An adapter without `geo()` gets the panel with its buttons disabled and a stated message.
