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

| Category    | Scale style       | Steps                                                    |
| ----------- | ----------------- | -------------------------------------------------------- |
| `space`     | numbered, 1 small | `--u-space-1` (4px) to `--u-space-7` (48px)              |
| `radius`    | size names        | `sm`, `md`, `lg`                                         |
| `font-size` | usage names       | `label`, `small`, `body`, `lede`, `heading`, `section`   |
| `font`      | family names      | `sans`, `mono`                                           |
| `color`     | roles             | see below                                                |
| `state`     | state and part    | `hover-opacity`, `hover-layer`, `focus-width`, and so on |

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
| `focus`                                  | system | surfaces                    | 3:1 / 4.5:1              |
| `success`, `warning`, `danger`, `info`   | system | surfaces, with state layers | 4.5:1 / 7:1              |
| `chart-1` to `chart-5`, `chart-other`    | system | surfaces                    | 4.5:1 in both            |

Interaction states are state layers, not a hover color per role: `--u-state-hover-layer` and
`--u-state-pressed-layer` are `primary` mixed at `--u-state-hover-opacity` and
`--u-state-pressed-opacity` over whatever surface a control sits on. The focus ring is
`var(--u-state-focus-width) solid var(--u-color-focus)` at `--u-state-focus-offset`.

### Status markers

Status never depends on hue alone. Each status role has a shape and a glyph, drawn by `.u-status`:

| `data-u-status` | Shape    | Glyph |
| --------------- | -------- | ----- |
| `success`       | circle   | ✓     |
| `warning`       | triangle | !     |
| `danger`        | octagon  | ×     |
| `info`          | square   | i     |

The marker is decorative; the words next to it carry the meaning:

```html
<p><span class="u-status" data-u-status="danger" aria-hidden="true"></span> Payment failed</p>
```

The glyph is CSS generated content (no SVG, no `data:` URI), so it works under a strict CSP and stays
visible in forced colors, where the fill drops out.

## Axes

| Axis     | Values               | Default                    | Set it with                                                          |
| -------- | -------------------- | -------------------------- | -------------------------------------------------------------------- |
| brand    | `neutral`, `uniform` | `neutral`                  | `data-u-brand` on any element, plus `dist/uniform.css` for `uniform` |
| mode     | `light`, `dark`      | the device's color scheme  | `data-u-theme` on any element                                        |
| contrast | `standard`, `more`   | the device's contrast need | `data-u-contrast="more"` on any element                              |

Each attribute applies to the element and everything inside it, and an element's own value wins over an
ancestor's. Density is set per component and is not an axis.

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

Each axis is one stage, so no rule needs to know about the other two:

1. **Brand:** the brand rule declares, for every role that varies, one internal companion per mode and
   contrast level (`--u-light-color-surface`, `--u-dark-more-color-surface`, …).
2. **Mode:** the mode rule points each role at its mode's companion and keeps a more-contrast companion
   beside it.
3. **Contrast:** the more-contrast rule (the media query or `data-u-contrast="more"`) points each role at
   that companion.

These rules match the root, every `.u-root` and every element carrying one of the axis attributes, so a
subtree can change any axis. Companions are internal: they are listed under `internal` in
`dist/tokens/registry.json`, never in the catalog's custom properties, and never belong in your CSS.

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
   construction. APCA Lc is printed by `npm run check:tokens` as advisory output only.
3. **Data visualization.** Up to five categorical colors plus a neutral `chart-other`, searched over a
   set of hue and lightness candidates that already meet 4.5:1 on every surface (so more contrast never
   moves them), at least 40° apart in hue and at least 0.05 ΔE OK from every status and focus color. The
   chosen set has the largest smallest difference under normal vision and simulated protanopia,
   deuteranopia and tritanopia (Machado, Oliveira and Fernandes, 2009, severity 1). The guaranteed
   minimum pairwise difference is **0.075 ΔE OK among the five series** and **0.07 including
   `chart-other`**, in every brand, mode and contrast level (tested). Charts expose them as
   `--u-series-1` to `--u-series-3` (bar chart, sparkline, legend), which default to `--u-color-chart-1`
   to `-3`.
4. **Glass.** For each material the engine finds the smallest tint opacity of the surface color at which
   every text role allowed on that material keeps the text policy over every gray backdrop from black to
   white, with a 6% white sheen on top. Glass carries `on-surface` only; frosted also carries
   `on-surface-muted`; accent-colored text never sits on glass. The results are read-only tokens:
   `--u-glass-tint`, `--u-glass-tint-sheen`, `--u-glass-tint-alpha-glass` and
   `--u-glass-tint-alpha-frosted`.

## Files

| File                               | What it is                                                                      |
| ---------------------------------- | ------------------------------------------------------------------------------- |
| `tokens/registry.json`             | The role registry (source)                                                      |
| `tokens/system.json`               | Tones, contrast policy, meaning roles, state opacities, charts, glass (source)  |
| `tokens/base.tokens.json`          | Tokens that never vary: fonts, sizes, space, radius, focus ring, dot (DTCG)     |
| `tokens/brands/<brand>.json`       | A brand's key colors, palettes and role preferences (source)                    |
| `dist/tokens.css`, `dist/vars.css` | Every role for the default brand, both modes and both contrast levels           |
| `dist/uniform.css`                 | The Uniform brand stage, active under `data-u-brand="uniform"`                  |
| `dist/tokens/resolver.json`        | DTCG 2025.10 resolver over the brand, mode and contrast modifiers               |
| `dist/tokens/*.tokens.json`        | DTCG 2025.10 token documents the resolver references                            |
| `dist/tokens/registry.json`        | The registry, plus the internal companion names                                 |
| `dist/tokens.js`, `.d.ts`, `.py`   | Constants, `color` (default theme), `themes[brand][mode][contrast]`, `palettes` |

Resolve the DTCG files with inputs such as `{ "brand": "uniform", "mode": "dark", "contrast": "more" }`.
The public tokens are the `color`, `state`, `glass`, `font`, `font-size`, `space`, `radius` and `dot`
groups; `palette`, `theme` and `mode` are intermediate groups the resolver reads from.

## Checks

- `node scripts/validate-tokens.mjs` validates every token document and the resolver against the DTCG
  2025.10 format, resolves every combination and compares the result with the registry.
- `node scripts/contrast.mjs` resolves every combination and checks every pair the registry declares, the
  state layers and the glass matrix; `--verbose` prints each pair with its APCA Lc.
- `tests/unit/tokens.test.mjs` covers ramps, the solver, distinct meaning roles, refused brand inputs,
  the color-vision simulation, the glass solver, the validator and the resolver.
- `tests/theme-axes.spec.mjs` and `tests/theme-scope.spec.mjs` check the attributes and media queries in
  every browser, plus axe for both brands in both modes.

## Adding a brand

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
every old name as an alias of its new one, so a page that still uses the old names keeps its colors while
it migrates. Brand palette names (`--u-ink`, `--u-signal`, `--u-lake` and the rest) map to the role they
served, which follows the mode.
