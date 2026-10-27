# Icons

The kit ships one icon set: the [Lucide](https://lucide.dev) icons it uses plus a curated set adopters commonly need, and custom real estate glyphs and status pictograms drawn to the construction spec below. All of it is stroke-only, draws in `currentColor`, and works under a strict CSP: no inline styles, no `data:` URIs, no third-party resources.

Every icon is listed by name in `dist/icons.html`, can be searched and copied from the docs site's icon browser (`/icons/`), and is in `dist/icons.json`: name, `source` (`lucide` or `custom`), `category`, `label`, `abstract`, `keywords`, sizes and symbol ids.

## Use

```html
<svg class="u-icon" aria-hidden="true"><use href="/path/icons.svg#u-icon-house" /></svg> Home
<svg class="u-icon u-icon--16" aria-hidden="true"><use href="/path/icons.svg#u-icon-bed-16" /></svg> 3
bedrooms
```

- Serve `icons.svg` from your own origin: an `<svg>` `<use>` cannot reference a sprite on another origin, so a page that loads the kit from a CDN copies `icons.svg` next to its own pages.
- Or inline the sprite once, at the top of the `<body>` (it is plain SVG; give its `<svg>` the `hidden` and `aria-hidden="true"` attributes), and reference symbols by fragment alone: `<use href="#u-icon-house" />`. That works from a CDN page and costs one request less; it adds the sprite's size to every page that inlines it.
- The Lucide and status symbols carry no stroke width, so they need `design.css` or `core.css` on the page (or a `.u-icon` rule of your own that sets `stroke-width`); without it they draw at the SVG default of 1 unit and look thin. The custom glyphs carry theirs.
- Sizes are `u-icon--16`, `u-icon--20` and `u-icon--24` (the default), or set `--u-icon-size`.
- The color is the text color. `data-u-status="success|warning|danger|info"` colors a status pictogram with its role. In forced colors the stroke is drawn in the system text color, and every status pictogram keeps its shape and glyph.
- One file per icon is in `dist/icons/<name>.svg` (24) for tools that want a file. It draws in `currentColor`, which an `<img>` renders black: inline the markup, or use the sprite, to follow the text color.

## Sizes and strokes

| Size | Stroke rendered | Where it comes from                                          |
| ---- | --------------- | ------------------------------------------------------------ |
| 24   | 2 px            | the drawing                                                  |
| 20   | 1.75 px         | custom glyphs: their own drawing; Lucide and status: the CSS |
| 16   | 1.5 px          | custom glyphs: their own drawing; Lucide and status: the CSS |

Lucide icons and the status pictograms are drawn once, on the 24 grid, and scaled to 16 and 20. A scaled stroke would be 1.33 px and 1.67 px, so `.u-icon--16` and `.u-icon--20` set `--u-icon-stroke` (2.25 and 2.1 grid units) to render 1.5 px and 1.75 px. Override `--u-icon-stroke` to change the weight; it applies to those symbols only. The symbols carry no stroke width of their own, so they need `design.css` (or `core.css`) on the page.

Custom glyphs ship three drawings, one per optical size, each with its stroke width baked into the symbol: `u-icon-<name>` is the 24 drawing, `u-icon-<name>-20` and `u-icon-<name>-16` the others. Using the 24 symbol at a smaller size still works; it is the scaled drawing, with a thinner stroke.

## Construction spec

Every custom glyph is held to this, and `tests/unit/icons.test.mjs` checks what can be checked from the files.

- **Grid.** Square viewBox of 24, 20 or 16 units, one drawing per size, in `build/icons/custom/<name>.<size>.svg`.
- **Stroke.** 2 at 24, 1.75 at 20, 1.5 at 16. `fill="none"`, `stroke="currentColor"`, round caps and round joins, set once on the root. No per-element styles, classes, colors or transforms.
- **Live area.** Stroke centerlines stay inside 2 to 22 at 24, 2 to 18 at 20, and 1.5 to 14.5 at 16, so the outer edge of the stroke clears the canvas by about one unit. Keylines at 24: circle 20, square 18, portrait 16 by 20, landscape 20 by 16.
- **Corners.** Outer corners of boxes have a radius of 2 at 24, 1.5 at 20 and 1 to 1.5 at 16. Inner detail uses 1 or less. Roof and apex joins stay sharp in the path and are rounded by the join.
- **Clear space.** At least one stroke width between two strokes, so detail does not close up. Where it cannot, remove the detail rather than thin it.
- **Dots.** A dot is a zero-length segment (`h.01`) with a round cap, so it is as wide as the stroke.
- **Optical adjustments.** Pointed shapes (roofs, apexes) are allowed to reach the edge of the live area, where a box would stop at the keyline, so they do not look smaller than the boxes beside them.
- **16 and 20 differ from 24.** They are redrawn, not scaled: 20 keeps the idea with less detail (fewer dots and bars, a wider gap); 16 keeps only what reads at that size (no chimney, no keypad row, no hanging hooks) and moves strokes to half units.

Honest limits: the strokes are not snapped to the device pixel grid, so a 1.5 px stroke is slightly soft on a 1x screen.

## Status pictograms

`status-success`, `status-warning`, `status-danger` and `status-info` take their shape and glyph from `tokens/registry.json` (`status.shape`, `status.glyph`), the same source as the `.u-status` marker: circle with a check, triangle with an exclamation mark, octagon with a cross, square with an `i`. `status-neutral` is a diamond with a dash. `review-needed`, `review-approved` and `review-rejected` are the review family: a hexagon with a dot, a check or a cross, so a review decision is a different shape from a status role. The octagon is drawn with straight sides so it still reads as an octagon at 16.

A pictogram records a state someone set; it is not verification or authorization. Put words beside it.

## Direction

A glyph that points along the reading direction (`arrow-left`, `arrow-right`, `chevron-left`, `chevron-right`, `undo-2`, `redo-2`, `log-in`, `log-out`) has `mirror: true` in `dist/icons.json`, and `icon.css` flips it under `:dir(rtl)`. The list in the stylesheet is checked against the manifest. Glyphs that do not point along the text (`arrow-up-right`, `external-link`) are not flipped; flip your own where your layout needs it.

## Labels

An icon beside words is decorative: `aria-hidden="true"`. An icon alone, or one whose entry says `abstract: true` (its meaning is not obvious: `hoa`, `area`, `listing-open-house`, `review-approved`, and others), needs a visible label, or `role="img"` with an `aria-label`. `design lint` reports `abstract-icon-label` for an abstract icon with neither, and `icon-hidden-label` for an icon that is both `aria-hidden="true"` and labeled (the label would never be read). Each custom glyph's `label` in `dist/icons.json` is its suggested accessible name.

## Names

Lowercase and hyphenated; the noun first (`property-condo`, `listing-sold`, `review-approved`); no size, color or fill style in the name (the size is a class or a symbol suffix); no custom name that is any Lucide icon's name (the whole upstream list is checked, not only the shipped ones: where a good Lucide icon exists, the kit ships Lucide's, as with `school`, `bed`, `bath`, `land-plot`, `square-parking`, `train-front` and `file-signature`). Search words go in `keywords`: at most six per icon (a Lucide icon's own name words, then its upstream tags that are single short words), and every custom glyph has at least three. `tests/unit/icons.test.mjs` enforces these.

## Lucide

The Lucide files are vendored in `vendor/lucide/icons/`, byte for byte from the pinned `lucide-static` tarball, never as a dependency. `vendor/lucide/manifest.json` lists the icons the kit ships (and whether each is abstract); `vendor/lucide/provenance.json` records the version, the tarball integrity and a SHA-256 for every file. `npm run check` re-hashes them. To add an icon or update the pin, edit the manifest or the version in `scripts/vendor-lucide.mjs` and run `node scripts/vendor-lucide.mjs`; `--verify` re-hashes only. Lucide is ISC licensed, and some of its icons are MIT licensed from Feather: see `NOTICE` and `vendor/lucide/LICENSE.txt`.

## Budgets

`icons.svg` and `icons.json` have gzip budgets in `scripts/budgets.mjs`. The sprite is fetched once and cached; an adopter who needs fewer icons can drop symbols from a copy of it.
