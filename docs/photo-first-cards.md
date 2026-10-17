# Photo-first map/list cards

## Handoff for the next map or media pass

This is an approved layout adjustment, independent of the remaining map/media feature work.
Preserve these proportions when changing card markup or adding gallery interactions.

- `components/src/map-card.css`: full-width 4:3 media, `space-4` detail inset, compact text spacing,
  bounded photo captions and equal gallery card heights within each row. The existing markup and public API are unchanged.
- `components/src/map.css`: list photos use 32% of the content width, bounded at 180–320px,
  with a 16:10 landscape crop. Metadata rows stay tightly grouped; only the final row absorbs
  spare image height. At 30em and below, the photo sits above the details at full width.
- Gallery's explicit **Compact cards** option remains a thumbnail layout; its spacing is tightened.
- Selection buttons, context menus, focus behavior and existing media scripts are unchanged.
- `dist/` is rebuilt from these sources; do not edit generated styles directly.

The approved direction is more image area and less decorative whitespace, without removing listing
information or shrinking controls. The initial prototype used the Courtyard house gallery card.
This change does not implement swipe galleries. A future media pass can add reusable multi-photo
behavior without reverting this layout; preserve vertical page scrolling, keyboard access and card
selection when doing so.

Gallery cards stretch to the tallest content in their row, preserving full location copy without
truncation. Short cards retain some space below their details so row bottoms stay aligned.

The mobile photo viewer grab handle also uses equal `space-2` margins above and below,
centering the pill in its strip (`components/src/viewer.css`).

The map details sheet uses a flex column to prevent the sticky dismiss control’s margins from
collapsing with the grab handle and consuming its bottom gap. Dashboard task labels use flex
alignment on all pointer types, with native checkbox margins reset. Task rows also center the
label against their trailing tag, which can be taller and otherwise create excess space below it.

## Validation

The build and `npm run check` passed, including 371 contract/unit tests, token contrast, CSS/API
lints, documentation checks and asset budgets. `npm run gate` then stopped before browser tests:
the sandbox denied the test server's listen on `127.0.0.1:4600` (`EPERM`); a direct Chromium launch
was also denied. Browser and visual verification are pending, not passed.

Browser verification must cover gallery, list and compact modes at desktop and phone widths, long
location text, both themes, selection and context actions. Run `npm run gate` on a host that permits
the browser and server, and inspect `gallery/index.html` in both themes before promotion.
