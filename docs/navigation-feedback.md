# Navigation and feedback components

The navigation family moves people between places: the header navigation (`u-navbar`), the side rail (`u-nav`), the skip link, breadcrumbs, tabs, pagination, the sheet and drawer, the popover and the context menu. The feedback family tells them what happened: the callout, the toast, the tooltip, tags and status, progress, the skeleton and its loading timing, the empty state and the confirmation dialog. Each has a catalog entry (`catalog/components/<id>.json`) with its states, requirements, limitations and an example, and a spec in `tests/components/`. This page says what the families guarantee and which choices are yours.

## Using it from a CDN

Link the stylesheet, then the interactions script if you use any behavior below. Pin the exact version; `dist/cdn.json` has each tag with its integrity hash.

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@uniformchicago/design@X.Y.Z/dist/design.css" />
<!-- the context menu only -->
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@uniformchicago/design@X.Y.Z/dist/widgets.css" />
<script src="https://cdn.jsdelivr.net/npm/@uniformchicago/design@X.Y.Z/dist/strings.js"></script>
<script src="https://cdn.jsdelivr.net/npm/@uniformchicago/design@X.Y.Z/dist/interactions.js"></script>
<script type="module">
  UniformInteractions.mount(document);
</script>
```

A strict CSP needs no exception: move the mount call into a same-origin file. Positions the scripts measure are set through the CSS object model, never a `style` attribute.

## Without a script

Every component shows its content with scripts off, and the script never hides what the script-free page shows.

| Component         | Without a script                                                      | With `interactions.js`                                          |
| ----------------- | --------------------------------------------------------------------- | --------------------------------------------------------------- |
| Header navigation | The list is always visible and wraps                                  | A disclosure menu below 36rem of the navbar's width             |
| Tabs              | Every panel under its own heading                                     | One tab list, one panel at a time, APG keyboard                 |
| Sheet             | Ordinary content; the opener is a link to it                          | A bottom sheet on a phone, a drawer from 48em                   |
| Popover           | Opens, closes and light-dismisses natively (inline where unsupported) | Placement where CSS anchor positioning is missing; iOS shim     |
| Tooltip           | Hidden; the control is still described through `aria-describedby`     | Shown on hover and keyboard focus                               |
| Toast             | Not available: render a callout                                       | `UniformInteractions.toast()`                                   |
| Loading           | Write the skeleton and `aria-busy` yourself                           | `UniformInteractions.loading()` times indicators and the status |

Breadcrumbs, pagination, the rail, the skip link, callouts, tags, progress, skeletons and the empty state never need a script.

## Status never rests on color alone

A status tag (`u-tag--ok`, `--warn`, `--danger`, `--info`), every callout variant and the failed empty state draw their role's status marker: the one line icon `.u-status` draws (circle with a check, triangle with !, octagon with a cross, rounded square with i, from `tokens/registry.json`), in the status color. A status tag is a ledger tag: a neutral surface, a hairline border and a 2px edge in the status color on the inline start. A plain `u-tag` has the hairline only. The design lint's `status-glyph` rule flags any other element colored by a status role that has no `.u-status` marker, status icon or trend shape beside its words, and a stat change's `data-u-tone` without its `data-u-trend`.

## Choosing an overlay

Dialog, sheet, popover, menu and toast are one family: they differ in size and anchor, and share a surface, an elevation per size, a title role (`u-overlay__title`), a close control at the inline end (`u-overlay__close`, a `.u-icon-button`) and a footer with the primary action at the inline end (`u-overlay__footer`).

| Use a...                | When                                         | Example                                   |
| ----------------------- | -------------------------------------------- | ----------------------------------------- |
| Dialog (`u-dialog`)     | A blocking decision                          | Delete this listing? (`u-dialog--danger`) |
| Sheet (`u-sheet`)       | A task with several fields, or phone details | Filters, an offer form, selected home     |
| Popover (`u-popover`)   | Extra information not needed to proceed      | What "price" includes                     |
| Menu (`u-context-menu`) | Actions on one item                          | Save, share, hide on a card               |
| Toast (`toast()`)       | Confirms something done, with Undo           | "Listing archived." Undo                  |
| Callout (`u-callout`)   | A persistent state                           | "Prices are from last week."              |

Desktop map results use a details pane in place of the map, with **Show map** returning to the same map and keeping the selected home. On phones the same details use a sheet. Overlay headers are opaque; the desktop details body scrolls below its title.

A destructive dialog labels its primary with the verb and the object (`Delete sample`), uses `u-button--danger`, and leaves the quiet cancel as the first focus.

Toasts anchor to the viewport at bottom-center by default. Configure `placement` per call or `data-u-toast-placement` on the region: `top-start`, `top-center`, `top-end`, `bottom-start`, `bottom-center`, or `bottom-end`. Logical start/end follow the page direction. Element-relative placement is an explicit `placement: "near"` option with `near: element`. Set `--u-overlay-offset-block-start` (px) on `.u-toaster` if a sticky bar other than `.u-shell-header` sits at the top.

## Overlays and layering

- Popovers, menus and tooltips never lock page scroll and never trap focus. Only a modal dialog and an expanded sheet (or the drawer) keep focus in themselves; the rest of the page is inert while they are open.
- An expanded sheet leaves dialogs, scripts, other sheets and the toast region out of what it makes inert, so a confirmation opened from the sheet, a second sheet over it and an Undo stay usable. Back closes only the topmost sheet.
- While a modal dialog is open the toast region moves into it, so Undo is reachable, and returns to the page when it closes. A toast with a button stays until it is dismissed, so a keyboard user can always reach its Undo; one without leaves after 6 seconds, and hover and keyboard focus pause the timer. `timeout` sets another duration. A stack explicitly placed near an element follows it as the page scrolls.
- Script-enhanced popovers use measured positioning consistently, with CSS anchor placement as the declarative fallback; the two paths never apply simultaneously. `UniformInteractions.place(floating, anchor)` is that helper.
- iOS before 18.3 does not light-dismiss a popover on a tap outside it. The popover part closes one that a press outside left open, detected by behavior; the spec tests it with untrusted pointer events, which the browser's own light dismiss ignores.
- Stacking uses the `--u-z-*` tokens only: sticky bars `--u-z-sticky`, sheets and the open header menu `--u-z-overlay`, the toast region and the skip link `--u-z-modal`.

## Loading and latency

`UniformInteractions.loading(region, work, options)` sets `aria-busy` at once, shows the indicator only after 400 ms, writes one status message (at most once every 3 seconds per status element), removes a skeleton the moment the work settles and keeps a spinner or progress bar at least 500 ms once shown. The spec runs it on a mocked clock with fast and slow work.

## Glass

The tab list (`u-tabs__list u-glass`), the header and a sheet at peek may be glass. An expanded or dragged sheet is solid (`data-u-state`), and the open header menu is always solid. Keep to three blurred surfaces in a view.

## Weight

Gzip size of each source with its comments removed, rounded up to 50 bytes; the build also records each catalog entry's measured weight where the integration branch supports it.

| Source           | Gzip   |
| ---------------- | ------ |
| navbar.css       | 1050 B |
| breadcrumbs.css  | 650 B  |
| tabs.css         | 800 B  |
| pagination.css   | 800 B  |
| sheet.css        | 1000 B |
| popover.css      | 500 B  |
| tooltip.css      | 500 B  |
| toast.css        | 950 B  |
| skeleton.css     | 650 B  |
| callout.css      | 700 B  |
| tag.css          | 650 B  |
| empty.css        | 650 B  |
| dialog.css       | 500 B  |
| progress.css     | 650 B  |
| context-menu.css | 850 B  |

| Behavior part    | Gzip   |
| ---------------- | ------ |
| parts/navbar.js  | 550 B  |
| parts/tabs.js    | 1400 B |
| parts/sheet.js   | 1750 B |
| parts/popover.js | 1650 B |
| parts/toast.js   | 1700 B |
| parts/loading.js | 750 B  |

## What is not verified

Screen reader passes (VoiceOver on macOS and iOS, NVDA) and real-device passes on an iPhone and an Android phone are not recorded for any component in these families; every entry stays `preview` until they are.
