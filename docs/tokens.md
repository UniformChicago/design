# Tokens

Every color, size and state value in the kit comes from `tokens/`. The build resolves them for every
brand, mode and contrast level, then writes CSS, DTCG files and plain JavaScript and Python values to
`dist/`. Nothing downstream hard-codes a value.

## Tiers

| Tier | What it holds                                                                     | Where                                     |
| ---- | --------------------------------------------------------------------------------- | ----------------------------------------- |
| ref  | Tonal palettes: `palette.<name>.<tone>`, for example `palette.primary.40`         | `palette.*` in the DTCG files; not in CSS |
| sys  | Semantic roles: `--u-color-surface`, `--u-space-3`, `--u-state-hover-opacity`     | every stylesheet, every DTCG combination  |
| comp | Override points a component needs: `--u-dot-size`, `--u-glass-tint-alpha-frosted` | the registry marks them `"tier": "comp"`  |

Palette names are neutral (`neutral`, `primary`, `link`, `accent`, `focus`, `success`, `warning`,
`danger`, `info`). A brand's own color words appear only in that brand's inputs: the Uniform theme reads
its key colors from `tokens/tokens.json` through `tokens/brands/uniform.json`.

## Names

Custom properties follow `--u-{category}-{role}[-{variant}]`: `--u-color-on-surface-muted` is category
`color`, role `on-surface`, variant `muted`. Do not split names on hyphens to find these parts; read them
from the role registry (`tokens/registry.json`, published as `dist/tokens/registry.json`), which lists
every token with its CSS name, category, role, variant, tier, type and the axes it may vary on.

One scale style per category:

| Category         | Scale style       | Steps                                                                              |
| ---------------- | ----------------- | ---------------------------------------------------------------------------------- |
| `space`          | numbered, 1 small | `--u-space-1` (4px) to `--u-space-7` (48px)                                        |
| `radius`         | size names        | `xs`, `sm`, `md`, `lg`, `full`                                                     |
| `motion`         | speed and usage   | `duration-{instant,fast,base,slow,loop}`, `easing-{standard,enter,exit,loop}`      |
| `elevation`      | numbered, 1 low   | `--u-elevation-1` to `-3`                                                          |
| `z`              | usage names       | `behind`, `base`, `raised`, `float`, `sticky`, `overlay`, `modal`                  |
| `target`         | usage names       | `coarse` (44px), `fine` (24px)                                                     |
| `font-size`      | usage names       | `label`, `small`, `body`, `lede`, `heading`, `section`, `display-1` to `display-4` |
| `letter-spacing` | names             | `tight`, `normal`, `wide`                                                          |
| `line-height`    | names             | `none`, `tight`, `snug`, `normal`, `relaxed`                                       |
| `font`           | family names      | `sans`, `mono`                                                                     |
| `color`          | roles             | see below                                                                          |
| `state`          | state and part    | `hover-opacity`, `hover-layer`, `focus-width`, and so on                           |

## Color roles

Brand roles may differ between brands; system roles keep one meaning in every brand and a brand theme
cannot set them (the build stops with an error if it tries).

| Role                                     | Owner  | Drawn on                    | Policy (standard / more) |
| ---------------------------------------- | ------ | --------------------------- | ------------------------ |
| `surface`, `surface-raised`              | brand  | (backgrounds)               | none                     |
| `on-surface`, `on-surface-muted`, `link` | brand  | surfaces, with state layers | text 4.5:1 / 7:1         |
| `border`                                 | brand  | surfaces                    | decorative / 3:1         |
| `border-strong`                          | brand  | surfaces                    | 3:1 / 4.5:1              |
| `primary`                                | brand  | surfaces                    | 3:1 / 4.5:1              |
| `on-primary`                             | brand  | `primary`                   | 4.5:1 / 7:1              |
| `brand` (the brand dot)                  | brand  | surfaces                    | 4.5:1 / 7:1              |
| `inverse-surface`, `on-inverse-surface`  | brand  | each other                  | 4.5:1 / 7:1              |
| `scrim`                                  | brand  | (always mixed with alpha)   | none                     |
| `track`                                  | system | surfaces                    | 3:1 / 4.5:1              |
| `focus`                                  | system | surfaces; `inverse-surface` | 3:1 / 4.5:1; 3:1 / 3:1   |
| `success`, `warning`, `danger`, `info`   | system | surfaces, with state layers | 4.5:1 / 7:1              |
| `chart-1` to `chart-5`, `chart-other`    | system | surfaces                    | 4.5:1 in both            |

Interaction states are state layers, not a hover color per role: `--u-state-hover-layer` and
`--u-state-pressed-layer` are `primary` mixed at `--u-state-hover-opacity` and
`--u-state-pressed-opacity` over whatever surface a control sits on. The focus ring is
`var(--u-state-focus-width) solid var(--u-color-focus)` at `--u-state-focus-offset`. It is drawn outside the
control, on the surface around it, so it never draws on primary: a control filled with primary always
takes the ring at the offset, never inset. Besides the surfaces, the registry lists `inverse-surface` as a
further background for focus (`contrast.also`, kind `indicator`), and the solver holds it at 3:1 there at
both contrast levels; 4.5:1 on a light surface and a dark one at once is out of reach for any color.

Translucent colors come from tokens, never from a literal percentage. The scrim is mixed at
`--u-scrim-opacity-modal` (0.75, behind a modal dialog) or `--u-scrim-opacity-sheet` (0.55, above an open
sheet, where the content underneath stays in view), as
`color-mix(in srgb, var(--u-color-scrim) calc(var(--u-scrim-opacity-modal) * 100%), transparent)`. The
unfilled part of a slider is `track`, a non-text boundary the solver holds at 3:1 (4.5:1 at more contrast)
from `border-strong`. The ring around a map cluster is `--u-halo-width` of the link color at
`--u-halo-opacity`. `npm run lint:css` rejects a role color mixed at a literal percentage in a kit
stylesheet.

### Status markers

Status never depends on hue alone. Each status role has a shape and a line icon, drawn by `.u-status` and
by the status tag, the callout and the failed-request heading from the same rule:

| `data-u-status` | Shape          | Line icon |
| --------------- | -------------- | --------- |
| `success`       | circle         | check     |
| `warning`       | triangle       | `!`       |
| `danger`        | octagon        | cross     |
| `info`          | rounded square | `i`       |

The marker is decorative; the words next to it carry the meaning:

```html
<p><span class="u-status" data-u-status="danger" aria-hidden="true"></span> Payment failed</p>
```

The icon is one CSS `clip-path` polygon on a 20-unit grid at a 2-unit stroke (a 2px line at 20px, in
proportion at any size), filled with the role's color: no text character, SVG, image, `data:` URI or script,
so it works under a strict CSP. Its ink is centered on its optical center, which a text glyph's is not
(`tests/status-marker.spec.mjs` measures it from pixels). In forced colors each marker is filled with the
system text color, so all four shapes stay visible.

## Motion

Durations: `instant` 0ms, `fast` 100ms (press feedback), `base` 200ms (color fades, exits), `slow` 300ms
(sheets, whole-surface fades, progress), `loop` 2000ms (one cycle of an ambient loading animation).
Easings: `standard` (fades and color), `enter` (decelerate), `exit` (accelerate), `loop` (reversing loops).
Transitions touch only `transform` and `opacity`; `color` and `background-color` stay at `base` or faster,
and a unit test checks that against the token values. Stylesheets never write a literal duration or easing.

Under `prefers-reduced-motion: reduce` the build zeroes every duration except `instant`, so anything written
with the tokens stops moving, and `.u-root` descendants that set their own durations are forced to `instant`.
Reduced motion is instant rather than a cross-fade.

## State layers

Hover and pressed fills are `--u-state-hover-layer` and `--u-state-pressed-layer`; selected items use the
pressed layer. Hover rules sit under `(any-hover: hover)`; `:active` works on touch. The focus ring is
`--u-state-focus-width` at `--u-state-focus-offset`, or at `--u-state-focus-inset` (the negative of the
width) when it is drawn inside a control that clips. `--u-state-pressed-scale` (controls) and
`--u-state-pressed-scale-surface` (cards) scale a pressed element. Transparent controls animate
`background-color`; opaque controls over photos or maps draw the layer as a `background-image` gradient over
their surface, which changes instantly. The filled primary button inverts to surface on on-surface instead,
because a layer of primary over primary would not show.

## Shape and elevation

Tokens provide the scale. Components own their anatomy, paired corners and supported shape variations.
Pages own composition: positioning, outer framing and flush joins where media meets a containing surface.
Use documented variants or customization points for a component change; a page-specific selector is not a
reusable variation. If a section needs neither a panel's surface nor its border, use a plain section instead.

| Radius | Used for                                                             |
| ------ | -------------------------------------------------------------------- |
| `xs`   | Small inner corners                                                  |
| `sm`   | Tags and tooltips                                                    |
| `md`   | Buttons, icon buttons, fields, cards and the default segmented track |
| `lg`   | Panels, dialogs and sheet corners                                    |
| `full` | Circular media and surfaces designed to be genuinely circular        |
| `0`    | Flush joins and edge-to-edge surfaces                                |

These nominal tokens are unchanged: `lg` is 10px, `md` 6px, `sm` 4px and `xs` 2px. The shared
[corner primitive](corners.md) uses rounded corners everywhere and enhances finite rounded edges to
native squircles where supported. `--u-corner-scale` is 1 in the fallback and 2 in the support query;
`--u-corner-shape` is respectively `round` and `squircle`. Multiply a radius token once, then account
for physical border and inset. Nested inner radii clamp at zero. This coordinates smooth shapes
optically; superellipse offsets are not exact concentric circular arcs.

Components own paired geometry; `.u-corner` serves otherwise unstyled surfaces with optional
`--u-corner-radius` (an already resolved value, default `md` times scale). A round region sets both
`--u-corner-shape: round` and `--u-corner-scale: 1`. Zero stays square; circles keep `full` and explicitly
round geometry. Do not apply the utility over existing component anatomy.
The default inner radius is the track's effective `md` radius minus its 2px inset, clamped at zero.
It equals `sm` in the default rounded fallback; the smooth enhancement derives it from the effective
track geometry instead of independently scaling `sm`.

Standalone glass defaults to `lg`. Supported component integrations set `--u-glass-radius` (and `--u-glass-shape` when the corner shape must
stay `round`) so applying the material preserves their geometry, including square tab bars and the square
bottom corners of mobile sheets. Brand radius overrides change the shared scale; use supported component variants for an individual shape.

Elevation is a shadow scale (black at the stated opacity); rings and inset indicators are borders,
not elevation. `--u-z-*` replaces every numeric stacking value.

## Target size and density

A touch target is at least `--u-target-coarse` (44px) under `(any-pointer: coarse)`, at every density; on a
fine pointer it is at least `--u-target-fine` (24px), or has 24px of clear space around it. A sheet handle is a bar
drawn on the sheet, which is itself the drag surface, and range inputs take a 44px hit area around the 24px thumb.
`tests/target-size.spec.mjs` measures this with `elementFromPoint` across the catalog examples.

`data-u-density="compact"` on any container tightens the components inside it (`comfortable` is the
default), and `data-u-density="comfortable"` restores the default inside a compact container; the nearest
container wins. Components read `--u-density-control`, `-control-pad`, `-row`, `-cell`, `-pad` and `-gap`;
on a coarse pointer a compact container keeps control and row heights at the touch size.

## Axes

| Axis     | Values               | Default                    | Set it with                                                          |
| -------- | -------------------- | -------------------------- | -------------------------------------------------------------------- |
| brand    | `neutral`, `uniform` | `neutral`                  | `data-u-brand` on any element, plus `dist/uniform.css` for `uniform` |
| mode     | `light`, `dark`      | the device's color scheme  | `data-u-theme` on any element                                        |
| contrast | `standard`, `more`   | the device's contrast need | `data-u-contrast` on any element                                     |

Each attribute applies to the element and everything inside it. The nearest element that sets an axis
wins, in either nesting order and whatever order the stylesheets load in, and an element's own value wins
over an ancestor's: `data-u-theme="light"` inside `data-u-theme="dark"` is light, and
`data-u-brand="neutral"` inside `data-u-brand="uniform"` is neutral. Density is set per component and is
not an axis.

`data-u-contrast="standard"` restores the standard roles inside a `data-u-contrast="more"` subtree, but
never below the device's need: when the device asks for more contrast (`prefers-contrast: more`), every
element keeps the more-contrast roles, whatever its attribute says.

- **Public sites** set nothing and follow the device (`prefers-color-scheme`, `prefers-contrast`).
- **Apps are dark-first:** put `data-u-theme="dark"` on the root element (`<html>` or the `.u-root`),
  and offer a switch that changes it.
- **Uniform brand:** link `dist/uniform.css` after `dist/design.css` (or `core.css`) and set
  `data-u-brand="uniform"`, usually on `<html>`.

```html
<html lang="en" data-u-brand="uniform" data-u-theme="dark">
  <head>
    <link rel="stylesheet" href="/design/design.css" />
    <link rel="stylesheet" href="/design/uniform.css" />
  </head>
  <body class="u-root">
    …
  </body>
</html>
```

The mode output stays `@media`-based rather than `light-dark()`, which is above the kit's browser floor.

### How the CSS applies three axes

Every axis travels by inheritance, so the nearest element that sets it decides it:

1. **Brand:** the brand rule (on `:root` for the default brand, and on `[data-u-brand="<name>"]`) declares,
   for every role on the brand axis, one internal companion per mode and contrast level
   (`--u-light-color-surface`, `--u-dark-more-color-surface`, …). Descendants inherit the nearest brand's.
2. **Mode and contrast:** two pairs of internal space toggles (`--u-mode-light` and `--u-mode-dark`,
   `--u-contrast-standard` and `--u-contrast-more`) are set on `:root` from the device and on every element
   with `data-u-theme` or `data-u-contrast`. The active value's toggle is empty and the other is the
   guaranteed-invalid `initial`, so descendants inherit the nearest setting.
3. **Roles:** one rule picks each role's value with the toggles, for example
   `--u-color-surface: var(--u-mode-dark, var(--u-light-color-surface)) var(--u-mode-light, var(--u-dark-color-surface))`:
   the first part is empty in dark mode and the second is empty in light mode.

The role rule matches the root, every `.u-root` and every element carrying one of the axis attributes, so
it is evaluated again wherever an axis changes and a subtree can change any axis. Companions and toggles
are internal: they are listed under `internal` in `dist/tokens/registry.json`, never in the catalog's
custom properties, and never belong in your CSS. A role's computed value can carry surrounding spaces;
trim it when you read it from script.

## The color engine

`build/theme.mjs` and `build/color.mjs` resolve every color from a few key colors:

1. **Ramps.** Each key color becomes 13 tones (10, 15, 20, 30 … 90, 95, 98, 100). Tone N has OKLCH
   lightness N/100 and the key's hue and chroma; chroma is reduced at constant lightness and hue only as
   far as the sRGB gamut requires.
2. **Roles.** Each role starts from its preferred tone (the brand input, or `tokens/system.json` for
   meaning roles). If that tone misses the policy against any background the registry lists for the role,
   including the hover and pressed layers over it, the solver binary-searches OKLCH lightness toward black
   and toward white and keeps the passing lightness closest to the preferred one. Every pair is checked
   after rounding to the 8-bit color the browser renders, so every listed pair meets WCAG 2 contrast by
   construction. A role that text is drawn on also has to leave room for that text: a background that
   neither black nor white text could bring to the dependent policy (7:1 at more contrast) is moved until
   one could, so a pale or mid-tone key color can never leave a pair unsolvable. APCA Lc is printed by `npm run check:tokens` as advisory output only.
3. **Data visualization.** Up to five categorical colors plus a neutral `chart-other`, searched over a
   set of hue and lightness candidates that already meet 4.5:1 on every surface (so more contrast never
   moves them), at least 40° apart in hue and at least 0.05 ΔE OK from every status and focus color. The
   chosen set has the largest smallest difference under normal vision and simulated protanopia,
   deuteranopia and tritanopia (Machado, Oliveira and Fernandes, 2009, severity 1). The guaranteed
   minimum pairwise difference is **0.075 ΔE OK among the five series** and **0.07 including
   `chart-other`**, in every brand, mode and contrast level (tested). Charts expose them as
   `--u-series-1` to `--u-series-3` (bar chart, sparkline, legend), which default to `--u-color-chart-1`
   to `-3`.
4. **Glass.** For each material the engine finds the smallest tint opacity at which every text role
   allowed on that material keeps the text policy over every gray backdrop from black to white. The tint
   is the surface color moved by the mode's lightness shift (one step, 0.05 OKLCH lightness, darker in
   dark mode); a 6% white sheen lies over the fill in light mode and only on the rim in dark mode
   (`system.glass`). Both materials carry `on-surface` only, so both solve to the same opacity; muted and
   accent-colored text never sit on glass. The results are read-only tokens: `--u-glass-tint`,
   `--u-glass-tint-sheen`, `--u-glass-tint-sheen-fill`, `--u-glass-tint-alpha-glass` and
   `--u-glass-tint-alpha-frosted`. The `u-glass` utility reads them (blur and saturation are the public
   `--u-glass-blur` and `--u-glass-saturation`); see [theming.md](theming.md#glass).

## Files

| File                               | What it is                                                                                               |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `tokens/registry.json`             | The role registry (source)                                                                               |
| `tokens/system.json`               | Tones, contrast policy, meaning roles, state opacities, charts, glass (source)                           |
| `tokens/base.tokens.json`          | Tokens that never vary: fonts, space, radius, focus ring, dot (DTCG)                                     |
| `tokens/system.json` (`type`)      | Type ratio, floor, tracking, line heights and fallback metrics; the build writes the type tokens from it |
| `tokens/brands/<brand>.json`       | A brand's key colors, palettes and role preferences (source)                                             |
| `dist/tokens.css`, `dist/vars.css` | Every role for the default brand, both modes and both contrast levels                                    |
| `dist/uniform.css`                 | The Uniform brand stage, active under `data-u-brand="uniform"`                                           |
| `dist/tokens/resolver.json`        | DTCG 2025.10 resolver over the brand, mode and contrast modifiers                                        |
| `dist/tokens/*.tokens.json`        | DTCG 2025.10 token documents the resolver references                                                     |
| `dist/tokens/registry.json`        | The registry, plus the internal companion names                                                          |
| `dist/tokens.js`, `.d.ts`, `.py`   | Constants, `color` (default theme), `themes[brand][mode][contrast]`, `palettes`                          |

Resolve the DTCG files with inputs such as `{ "brand": "uniform", "mode": "dark", "contrast": "more" }`.
The public tokens are the `color`, `state`, `glass`, `font`, `font-size`, `letter-spacing`, `line-height`, `space`, `radius` and `dot`
groups; `palette`, `theme` and `mode` are intermediate groups the resolver reads from.

## Type

`tokens/system.json` (`type`) holds the rules; `build/type.mjs` writes the tokens.

**Scale.** One ratio, 1.1, anchored at `body` = 1rem (16px at the default size). Six text steps are powers
of the ratio from that anchor (`label` and `small` below it, `lede`, `heading` and `section` above it). The
four display sizes are the 6th, 10th, 14th and 18th powers above the anchor: four powers apart, and the
first (`display-1`) is already larger than `section`.

| Token (`--u-font-size-…`) | rem                            | px at 16px               | Use                                     |
| ------------------------- | ------------------------------ | ------------------------ | --------------------------------------- |
| `label`                   | 0.8264                         | 13.22                    | Eyebrows, tags, table headers, captions |
| `small`                   | 0.9091                         | 14.55                    | Meta, hints, field labels, dense cells  |
| `body`                    | 1                              | 16                       | Running text and form inputs            |
| `lede`                    | 1.1                            | 17.6                     | Introductions                           |
| `heading`                 | 1.21                           | 19.36                    | Card and panel headings                 |
| `section`                 | 1.331                          | 21.31                    | Section headings                        |
| `display-1` … `display-4` | 1.7716, 2.5937, 3.7975, 5.5599 | 28.34, 41.5, 60.76, 88.9 | Titles and large figures                |

**Why body is the anchor.** Running text is what people read most, so it sits at the size the browser and the
reader chose (1rem), not a step under it: it matches a host page's own paragraphs, and it is already the
smallest size iOS Safari does not zoom on focus, so form inputs use `body` too. With the anchor on `lede`
the body was 14.55px at the default size. Anchoring on `body` moves every other step up by one power of the
ratio (so `label` is 13.2px instead of 12px) and leaves the display sizes where they were. The 12px floor now
has headroom: no step is near it.

**Fluid titles.** A title that grows with the viewport is `clamp(rem, rem + vw, rem)`, for example
`clamp(var(--u-font-size-display-1), calc(var(--u-font-size-display-1) + 2vw), var(--u-font-size-display-3))`.
The rem part grows with browser zoom and with the reader's default text size; a bare `vw` between the two
bounds shrinks as zoom narrows the viewport and cancels the zoom (the WCAG Resize Text criterion). `node scripts/lint-type.mjs`
refuses a viewport unit that is not added to a type token inside `calc()`.

**Floor.** Nothing a person must read is under 0.75rem (12px at the default size). The build stops if a
step falls below it, and `node scripts/lint-type.mjs` refuses any literal font size in kit CSS.

**Tracking and line height.** `--u-letter-spacing-tight` (-0.04em, display sizes), `-normal` (0) and `-wide`
(0.08em, eyebrows only). `--u-line-height-none` (1), `-tight` (1.15), `-snug` (1.35), `-normal` (1.5),
`-relaxed` (1.65). Uppercase is for `.u-eyebrow` only, applied by CSS to source text written in sentence case; tags, table
headers, sidebar group links and map labels stay in sentence case. Prices, statistics, table cells, fact
values, totals, list prices, map markers, property facts, the calculator hint, meter values and activity
times use `font-variant-numeric: tabular-nums`. Text blocks limit their line length in `ch` or `em`
(never px or rem), so the measure follows the text size; the lint checks it.

**Units and the embed guide.** A font-size token is `calc(var(--u-rem-scale, 1) * Nrem)`, so type follows the
reader's default browser size (tested at 16, 20 and 24px). Media queries use em for the same reason. px stays
for targets, borders and hairlines. A host page whose root is `html { font-size: 62.5% }` restores the scale
with one declaration on the root: `--u-rem-scale: 1.6`. Without it, kit type is 62.5% of its intended size.
`--u-rem-scale` is read by the kit and never declared by it.

**Font loading.** The web faces use `font-display: swap`. Local fallback faces are metric-matched with
`size-adjust` (ratio of average advance widths) and `ascent-override`, `descent-override` and
`line-gap-override`: `Public Sans Fallback` (Arial, Apple and Windows), `Public Sans Fallback Android`
(Roboto) and `IBM Plex Mono Fallback` (Menlo or Courier New). They come before the generic fallbacks in
`--u-font-sans` and `--u-font-mono`. Safari ignores the overrides and applies `size-adjust` only. The docs
and site pages preload one face: Public Sans 400 latin.

Measured by `tests/font-shift.spec.mjs` (web font held back, then released; layout-shift score from element
positions, plus Chromium's own report; a 1280x720 or phone viewport on macOS, where Roboto is absent so the
Arial fallback is the one measured):

| Engine / project | Kit stack | Previous stack | Arial only |
| ---------------- | --------- | -------------- | ---------- |
| Chromium desktop | 0.0001    | 0.0002         | 0.0002     |
| Chromium Pixel 7 | 0.0004    | 0.0027         | 0.0027     |
| WebKit desktop   | 0.0001    | 0.0002         | 0.0002     |
| WebKit iPhone 15 | 0.0001    | 0.0001         | 0.0502     |
| Firefox          | 0.0002    | 0.0002         | 0.0002     |

The Roboto face is computed from Roboto's metrics but not exercised on an Android device.

## Checks

- `node scripts/validate-tokens.mjs` validates every token document and the resolver against the DTCG
  2025.10 format, resolves every combination and compares the result with the registry.
- `node scripts/contrast.mjs` resolves every combination and checks every pair the registry declares, the
  state layers and the glass matrix; `--verbose` prints each pair with its APCA Lc.
- `tests/unit/tokens.test.mjs` covers ramps, the solver, distinct meaning roles, refused brand inputs,
  the color-vision simulation, the glass solver, the validator and the resolver.
- `scripts/lint-type.mjs` (run by `tests/unit/type.test.mjs`) and `tests/type.spec.mjs`, `tests/font-shift.spec.mjs` cover the type rules above.
- `tests/theme-axes.spec.mjs` and `tests/theme-scope.spec.mjs` check the attributes and media queries in
  every browser, plus axe for both brands in both modes.

## Adding a brand

[theming.md](theming.md) documents the brand file format, the optional `radius` and `display` fields and
how an adopter generates and loads its own brand (`node scripts/brand.mjs`). In short:

1. Add `tokens/brands/<name>.json` with `keys`, `palettes` (neutral names mapped to keys) and a `light`
   and `dark` preference for every brand-owned role. References: `{key.<name>}`, `{palette.<name>.<tone>}`
   or `{color.<role>}`; add `"alpha"` for a translucent preference and `"more": { … }` for a different
   preference at more contrast.
2. Add the name to `axes.brand.values` in `tokens/registry.json` and to `data-u-brand` in
   `catalog/meta.json`.
3. `npm run build` writes `dist/<name>.css` and the DTCG context; `npm run check` proves the contrast
   matrix.

## Migrating from the pre-1.0 names

`build/renames-1.0.json` maps every renamed custom property to its role, for example `--u-bg` to
`--u-color-surface`, `--u-fg` to `--u-color-on-surface`, `--u-surface` to `--u-color-surface-raised`,
`--u-line` to `--u-color-border` and `--u-hover` to `--u-state-hover-layer`. `dist/compat.css` declares
every old `--u-*` name as an alias of its new one, so a page that still uses the old names keeps its colors while
it migrates. The aliases are read-only: an old name is declared as `var(<new name>)`, so reading `--u-bg` returns the current `--u-color-surface`, but setting `--u-bg` on an element changes nothing the kit reads. Set the new name to change a value. `compat.css` also treats the pre-1.0 `data-theme="light"` and `data-theme="dark"` attributes exactly like
`data-u-theme` (the nearest one wins, over the device's preference), and repeats every rule that used a
renamed class or attribute under its old name. Brand palette names (`--u-ink`, `--u-signal`, `--u-lake` and the rest) map to the role they
served, which follows the mode.
