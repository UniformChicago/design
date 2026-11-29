# Tokens only

Use the kit's values without its components. Nothing here needs the `u-*` classes, and none of it needs
JavaScript.

| You have                           | Take                                                               |
| ---------------------------------- | ------------------------------------------------------------------ |
| CSS, and you manage fonts yourself | `vars.css`                                                         |
| CSS, and you want the fonts too    | `tokens.css`                                                       |
| A brand other than the neutral one | `uniform.css` after either of the above                            |
| JavaScript or TypeScript           | `tokens.js` and `tokens.d.ts`                                      |
| Python                             | `tokens.py`                                                        |
| A design tool or a token pipeline  | the DTCG files in `dist/tokens/`, with `dist/tokens/resolver.json` |

## CSS variables

`vars.css` defines every token as a `--u-*` custom property, in the `u.tokens` cascade layer, on `:root` and
on `.u-root`. `tokens.css` is the same plus the metric-matched fallback faces and the web fonts, with font
paths relative to the file. Both are small enough to ship alone: they set no element styles.

```html
<link rel="stylesheet" href="/design/vars.css" />
```

```css
.record-card {
  background: var(--u-color-surface-raised);
  color: var(--u-color-on-surface);
  padding: var(--u-space-5);
  border-radius: var(--u-radius-lg);
  font-family: var(--u-font-sans);
}
```

Color roles come in light and dark and in standard and higher contrast. The variables follow the device's
color scheme and contrast setting; set `data-u-theme="light"` or `"dark"` and `data-u-contrast="standard"`
or `"more"` on any element to fix them for that subtree. `uniform.css` adds the Uniform brand: link it after
`vars.css` and set `data-u-brand="uniform"`. The role names and their pairings are in [tokens.md](tokens.md),
and [theming.md](theming.md) covers the three axes.

Declare your own custom properties outside the `--u-*` namespace. A cascade layer loses to unlayered
rules, so your own unlayered rules override a token without a specificity fight.

Font sizes are `calc(var(--u-rem-scale, 1) * Nrem)`. On a host whose root font size is 62.5%, set
`--u-rem-scale: 1.6` on the root, as in the [embed guide](embed.md).

## JavaScript and TypeScript

```js
import { tokens } from "@uniformchicago/design/tokens";

tokens.space["4"]; // "16px"
tokens.color["on-surface"]; // the default theme's value
tokens.themes.uniform.dark.standard.color.surface; // any brand, mode and contrast
```

The package is not on npm yet; until it is, copy `dist/tokens.js` and `dist/tokens.d.ts` or install from the
Git tag as described in [distribution.md](distribution.md). Use it where CSS variables are out of reach:
canvas drawing, PDF builders, email templates, chart libraries. `tokens.py` has the same values as `TOKENS`,
`COLOR` and `THEMES`.

## DTCG files

`dist/tokens/*.tokens.json` are DTCG 2025.10 documents and `dist/tokens/resolver.json` is the resolver over
the brand, mode and contrast axes. Resolve with inputs such as
`{ "brand": "uniform", "mode": "dark", "contrast": "more" }`. `registry.json` lists every role and the
backgrounds it can sit on. The `palette`, `theme` and `mode` groups are intermediate; read `color.*`,
`state.*`, `glass.*` and the base groups.

## What you take on

The kit guarantees contrast for its own role pairs. If you place a role on a background the registry does
not list for it, that pairing is not checked. Keep the license files with any brand marks or fonts you copy.
