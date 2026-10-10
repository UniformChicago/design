# Local review

Status: preview. This page describes how to review the map and workflow patterns locally and what is and is not verified.

## Review

Run `npm run build && node build/site.mjs`, serve `_site/` over HTTP, and open `/workflows/map.html`. The default map uses OpenFreeMap street maps through MapLibre, with automatic light/dark styles and no API key. File URLs are not supported for map modules/workers.

Generated pattern pages share one shell: map/list, multi-step intake, status dashboard, searchable collection and component states. The static catalog, generated Markdown, CLI and read-only WebMCP tools share one source, `dist/catalog.json`.

Maps, dialogs, local collection filtering, file metadata checks and step navigation are frontend behavior. Application backends, uploads, live listings and regulatory rules are outside scope.

## Map provider choice

Omitting `provider` selects OpenFreeMap. A consumer can provide a MapLibre-compatible style or light/dark styles, optionally a request transform for a paid or self-hosted provider. An explicit renderer option supports other adapters; the existing Leaflet GeoJSON adapter remains available without loading it on the default page.

See `docs/map-integration.md` for asset order, record shape, CSP origins, attribution and lifecycle. Default map requests contact tiles.openfreemap.org. Provider errors do not trigger fallback to a different provider. Core CSS makes no map requests.

## Verification

Checked by `npm run build && npm run check` and `npm run test:a11y`:

- Deterministic build, manifest hashes, formatting, token contrast and publishing guards.
- Node tests for agent recipes and validation, metadata integrity, lifecycle cleanup, source recovery, stale callbacks, provider overrides and theme/camera state preservation. Renderer behavior is tested with doubles, not a GPU.
- Design lint, asset budgets and upstream vendor hashes.
- Playwright browser projects, including automated axe checks and keyboard tests on the docs site and gallery.

Not verified:

- Screen-reader and other assistive-technology behavior. Every catalog component lists this as pending.
- Browser-native WebMCP interoperability and autonomous-agent usability evaluation.
- Live-provider map rendering, which needs a separate human review. Browser tests intercept style requests, so they do not depend on public tile availability.
- Consumer upgrades and migration sign-off.

`npm run check:budgets` measures core and optional map assets separately. MapLibre main module and worker total about 430 KB gzip, plus CSS. This is an explicit optional cost; no map engine is added to ordinary component pages. Byte checks do not establish interaction performance.

Clustering is enabled by default for overlapping markers. The example includes two records about 180 m apart to review clustering and separation across zoom levels; identical-coordinate handling remains covered by unit tests.
