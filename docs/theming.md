# Theming

Three things set how a page looks: the brand, the mode and the contrast level. The brand is data, the mode
follows the device, and a few features belong to one brand only. For the token tiers and the color engine
see [tokens.md](tokens.md).

## Defaults

| Axis     | Default                    | Change it with                                    |
| -------- | -------------------------- | ------------------------------------------------- |
| brand    | `neutral`                  | `data-u-brand="uniform"` plus `uniform.css`       |
| mode     | the device's color scheme  | `data-u-theme="light"` or `"dark"` on any element |
| contrast | the device's contrast need | `data-u-contrast="more"` or `"standard"`          |

Public pages set nothing and follow the device. An application that is dark-first opts in with one
attribute on the root element, and offers a switch that changes it:

```html
<html lang="en" data-u-theme="dark"></html>
```

Every axis can change on any element, for that element and everything inside it, and the nearest setting
wins: a light region inside a dark page is light, and a dark panel inside that region is dark again.
`data-u-contrast="standard"` restores the standard roles inside a more-contrast subtree, but a device that
asks for more contrast keeps it everywhere.

Anything that must swap with the mode follows the same inheritance. The application shell's two wordmarks
(`u-app__brand-dark` and `u-app__brand-light`) are shown by the nearest mode, so a light region inside a
dark page shows the light mark, and a page that sets nothing shows the mark for the device.

## Brands are files

A brand is one file in `tokens/brands/`. The neutral default and the Uniform brand are both brand files,
and the same engine solves them. Nothing in a component names a brand.

```json
{
  "name": "harbor",
  "keys": { "harbor": "#1b6a8a", "paper": "#f6f4ef", "ink": "#1d2125" },
  "palettes": { "neutral": "ink", "primary": "harbor", "link": "harbor" },
  "radius": { "sm": 2, "md": 4, "lg": 8 },
  "display": ["Harbor Display"],
  "roles": {
    "surface": { "light": "{key.paper}", "dark": "{palette.neutral.15}" },
    "on-surface": { "light": "{palette.neutral.20}", "dark": "{palette.neutral.95}" },
    "brand": { "light": "{key.harbor}", "dark": "{palette.primary.70}" }
  }
}
```

(The example shows the shape; a real file sets every brand-owned role for both modes, as
`tokens/brands/neutral.json` does.)

| Field      | Required | What it holds                                                                                        |
| ---------- | -------- | ---------------------------------------------------------------------------------------------------- |
| `name`     | yes      | Lowercase letters, digits and hyphens; the value of `data-u-brand`. Must match the file name.        |
| `keys`     | yes      | Key colors: `"#rrggbb"` or OKLCH `[lightness, chroma, hue]`. Each becomes a 13-tone ramp.            |
| `palettes` | yes      | Neutral palette names (`neutral`, `primary`, `link`, `accent`) mapped to keys.                       |
| `roles`    | yes      | A `light` and `dark` preference for every brand-owned role (see [tokens.md](tokens.md#color-roles)). |
| `radius`   | no       | `sm`, `md`, `lg` corner radii in pixels, 0 to 32. Missing steps keep the kit's values.               |
| `display`  | no       | Font family names for headings, emitted as `--u-font-display` with the text face as the fallback.    |

A preference is a reference (`{key.name}`, `{palette.name.tone}` or `{color.role}`), optionally with
`"alpha"` for a translucent color and `"more": { … }` for a different preference at more contrast.

The key colors are only preferences. The engine keeps a preferred tone when it already meets the contrast
policy and otherwise moves OKLCH lightness only as far as the policy needs, against every background the
role is drawn on, hover and pressed layers included. A background also keeps room for the text drawn on
it: a mid-tone `primary` that no text color could reach 7:1 on is moved until black or white text can. A
brand therefore cannot produce a failing pair, however pale or saturated its keys are. The kit's own tests
prove it with a deliberately awkward pale-yellow brand.

A brand cannot set the meaning roles (focus, success, warning, danger, info, chart colors); the build
stops with an error if it tries. It also rejects unknown fields and radius or display values that are not
plain numbers and font names.

### Make and load your own brand

You need a copy of this repository (the generator is not part of the published package).

1. Write `my-brand.json` as above.
2. Generate its stylesheet. The command solves the brand, checks every contrast pair the registry declares
   in both modes and both contrast levels, and refuses to write the file if one fails:

   ```sh
   node scripts/brand.mjs my-brand.json --out my-brand.css
   ```

3. Load it after the kit's stylesheet and name the brand on any element (a brand stylesheet matches the
   kit version that generated it; generate it again when you upgrade the kit):

   ```html
   <html lang="en" data-u-brand="harbor">
     <head>
       <link rel="stylesheet" href="/design/design.css" />
       <link rel="stylesheet" href="/design/my-brand.css" />
     </head>
   </html>
   ```

The brand applies to the element and everything inside it. The nearest `data-u-brand` wins, in either
nesting order and whatever order the brand stylesheets load in, and an element's own value wins over an
ancestor's. Mode and contrast keep working: the stylesheet carries every combination.

To ship a brand with the kit itself, put the file in `tokens/brands/`, add the name to `axes.brand.values`
in `tokens/registry.json` and to `data-u-brand` in `catalog/meta.json`, and run `npm run build`; the build
then writes `dist/<name>.css`.

Limits: the optional `radius` and `display` values apply under the brand's own attribute only. They are not
part of the role registry or the DTCG files, and a different brand nested inside a brand that sets them
does not reset them. Load the face named in `display` yourself; the kit ships no font for it.

## Features that belong to the Uniform brand

- **The brand dot** (`u-dot`) is drawn in the `brand` role. In the default theme that role is the text color,
  so the dot is neutral; under `data-u-brand="uniform"` it is the brand accent. In forced colors it is drawn
  in the system text color so it stays visible.
- **Atmosphere** (the contour wave canvas) is styled and enabled only under `data-u-brand="uniform"`. In any
  other theme, in forced colors and in print, the canvas is `display: none` and `mountAtmosphere` draws and
  schedules nothing. It reads `--u-color-brand` and `--u-color-link` from the canvas's own theme and reads
  them again when the brand, mode or contrast changes. Under `prefers-reduced-motion: reduce` it draws one
  still frame and starts no animation loop.

  ```html
  <canvas id="atmosphere" class="u-atmosphere" aria-hidden="true"></canvas>
  <script type="module" src="/design/atmosphere.js"></script>
  ```

## Glass

`u-glass` is a translucent surface that blurs what is behind it, for bars, sheets and section backdrops.

```html
<nav class="u-glass">…</nav>
<section class="u-glass" data-u-material="glass">…</section>
```

| API                                                           | Meaning                                                               |
| ------------------------------------------------------------- | --------------------------------------------------------------------- |
| `u-glass`                                                     | Frosted, the default material: carries text and muted text.           |
| `data-u-material="glass"`                                     | Clearer, opt-in per section: carries text only.                       |
| `data-u-material="solid"`                                     | Opaque surface.                                                       |
| `data-u-state="expanded"` or `"dragging"` on the same element | Forces solid, for open or moving sheets.                              |
| `--u-glass-blur`, `--u-glass-saturation`                      | Blur radius (default `20px`) and backdrop saturation (default `1.6`). |
| `--u-glass-tint-alpha-frosted`, `--u-glass-tint-alpha-glass`  | Read-only, solved per brand, mode and contrast.                       |

The tint is the surface color at the smallest opacity at which every allowed text role keeps its contrast
policy over every gray backdrop from black to white, with the sheen layer on top. The rim is an inset
shadow, the sheen is a background layer, and the radius is `--u-radius-lg`. Do not nest glass, and do not
put it on lists, tables, forms or map pins; accent-colored text never sits on it (the design lint reports
these).

The shell header (`u-shell-header`) is the frosted material with a bottom border: it reads the same solved
tint, sheen and blur, carries text and muted text, and falls back to the opaque surface in the same cases.

The solved opacity allows for a browser rounding the composite one 8-bit step to either side, so the
policy holds on the rendered pixels, not only on paper.

Glass is solid when `backdrop-filter` is not supported, in forced colors (with an outline for the rim), when
the device asks for reduced transparency, and in print.
