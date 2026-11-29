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

To try colors without writing a file, use the [theme builder](https://design.uniformrealestate.com/theme/). It runs the theme function in your browser: pick colors or start from a logo, preview real components in light and dark, check every contrast pair and download the brand stylesheet or the DTCG tokens. The image you start from never leaves your device.

The command line needs a copy of this repository; the published package carries the same function as
`dist/theme.js` (see [The theme function](#the-theme-function)).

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

### The theme function

`dist/theme.js` is the color engine as one ES module with the kit's token data built in. It imports
nothing and uses no Node built-in, so the same code runs in a browser, in Node and in an agent's tool.
`scripts/brand.mjs` calls the same function, so a stylesheet from the command line and one from a page
are the same bytes after the header line.

```js
import { createTheme } from "@uniformchicago/design/theme";

const { brand, css, dtcg, report } = createTheme({
  name: "harbor",
  colors: { primary: "#1b6a8a", secondary: "#2f7d5b", tertiary: "#c8402a" },
  material: "frosted",
});
```

| Input field        | Required | What it holds                                                                               |
| ------------------ | -------- | ------------------------------------------------------------------------------------------- |
| `name`             | yes      | The value of `data-u-brand`: lowercase letters, digits and hyphens.                         |
| `colors.primary`   | yes      | Primary actions. `"#rrggbb"` or OKLCH `[lightness 0-1, chroma 0-0.5, hue 0-360]`.           |
| `colors.secondary` | no       | Links. Defaults to the primary color.                                                       |
| `colors.tertiary`  | no       | The brand dot. Defaults to the primary color.                                               |
| `colors.neutral`   | no       | Surfaces, text and borders. Defaults to the primary hue at almost no chroma.                |
| `material`         | no       | `"frosted"` (default), `"glass"` or `"solid"`: the material the report lists first (below). |

A whole brand file (the form above, with its keys inline) is accepted in place of the simple form. The
name of a shipped brand (`neutral`, `uniform`) is refused, except for a whole brand file passed with
`createTheme(file, { replace: true })`, which regenerates that brand. The name `constructor` is reserved.

The brand is solved on its own. The chart palette is not searched again: the build chooses it once over
the shipped brands and `dist/theme.js` carries that choice, so every theme keeps the kit's chart colors
(they move only if a brand's surfaces would leave one below its contrast policy, and the report says so).

| Result   | What it is                                                                                         |
| -------- | -------------------------------------------------------------------------------------------------- |
| `brand`  | The brand file, the form of `tokens/brands/*.json`; save it to regenerate or edit the brand later. |
| `css`    | The brand stylesheet, as `scripts/brand.mjs` writes it. Load it after the kit's stylesheet.        |
| `dtcg`   | The DTCG brand context, the form of `dist/tokens/brand-<name>.tokens.json`.                        |
| `report` | Everything the engine checked, below.                                                              |

The report holds:

- `pairs`: every contrast pair the registry declares, in both modes and both contrast levels, with hover
  and pressed layers and each glass material's text over every gray backdrop. Each row has its `ratio`,
  the ratio the policy `needs` and `pass`. `report.pass` is true when every row passes and the chart
  palette keeps its color-vision minimums (`cvd.pass`).
- `apca`: APCA Lc for each text pair. Advisory only; it never fails a theme.
- `cvd`: the categorical chart palette's smallest difference under normal vision and simulated
  protanopia, deuteranopia and tritanopia, against the system's minimums, with `pass`. Each row also
  reports `minStatusCvdDifference`, the smallest distance between a chart color and a status role seen
  through each of those views, with `statusCvdAtFloor` against `needs.minStatusCvdDifference`. It is
  informational for a custom theme, because the status roles are the kit's and a brand cannot change the
  distance; `scripts/contrast.mjs` holds the shipped palette to the floor in `tokens/system.json`, which is
  a no-regression guard set just under today's smallest value, not a comfortable margin.
- `glass`: the solved tint opacity of each material (`solid` is always 1) per mode and contrast level.
  The stylesheet carries every material; `material` only says which one the caller is previewing.
- `moved`: every role the solver had to move from its preference, with the OKLCH lightness before and
  after.

Meaning roles stay system-owned: a `colors` entry or a brand-file role or palette named after one (focus,
success, warning, danger, info, track, or a chart color such as `chart-1` or `chart-other`) is rejected
with an error that says so. A color that is
not `"#rrggbb"` or an in-range OKLCH triple is rejected with an error naming the field.

**Starting from an image.** `colorsFromPixels(rgba, width, height, { count })` takes decoded RGBA pixels
(for example `ImageData.data` from a canvas; the caller decodes the image) and returns up to `count`
candidate key colors, most common first, as `[{ color, share }]`. It skips transparent pixels and
near-white and near-black backgrounds, folds anti-aliased edges into the color they blend from, and keeps
only clearly different colors.

**Share links.** `shareState(input)` encodes the simple form as a short, URL-safe, versioned string
(`1.harbor.1b6a8a..c8402a..f`: version, name, the four colors and the material's first letter), and
`fromShareState(text)` reads it back. It carries the inputs and nothing else; an unknown version or a
malformed state is an error. An OKLCH color is stored as the `#rrggbb` it renders to, so it comes back as
hex. A whole brand file has no share state.

A call takes a few hundred milliseconds or less on a laptop (the kit's tests hold the fastest of three
calls under half a second), so a page can run it as the inputs change; a Worker keeps typing smooth.

To ship a brand with the kit itself, put the file in `tokens/brands/`, add the name to `axes.brand.values`
in `tokens/registry.json` and to `data-u-brand` in `catalog/meta.json`, and run `npm run build`; the build
then writes `dist/<name>.css`.

Each brand boundary declares its complete `sm`, `md` and `lg` radius scale: supplied values override the
kit defaults; missing steps use those defaults. A nested brand restores its own scale rather than inheriting
radius overrides from the outer brand. A mode-only or contrast-only boundary preserves the current brand.
This changes the former nested-brand behavior, which allowed outer radius overrides to leak inward.

Custom radius overrides are emitted in CSS, not the DTCG files. The optional `display` face remains inherited:
a nested brand without `display` does not reset it. Load that face yourself; the kit ships no font for it.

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

| API                                                           | Meaning                                                                                                           |
| ------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `u-glass`                                                     | Frosted, the default material: strong blur, primary text only.                                                    |
| `data-u-material="glass"`                                     | Clearer, opt-in per section: the same tint under a lighter blur, primary text only.                               |
| `data-u-material="solid"`                                     | Opaque surface.                                                                                                   |
| `data-u-state="expanded"` or `"dragging"` on the same element | Forces solid, for open or moving sheets.                                                                          |
| `--u-glass-blur`, `--u-glass-saturation`                      | Frosted blur radius (default `20px`; glass uses two fifths of it, `8px`) and backdrop saturation (default `1.6`). |
| `--u-glass-tint-alpha-frosted`, `--u-glass-tint-alpha-glass`  | Read-only, solved per brand, mode and contrast.                                                                   |

Both materials carry primary text (`on-surface`) only: muted and accent-colored text never sit on glass,
so a component on glass draws its placeholders, icons and edges in the primary text color. Both therefore
solve to the same tint opacity and differ by blur: frosted hides the backdrop's detail, glass keeps it
recognizable.

The tint (`--u-glass-tint`) is the surface color, moved one step darker in dark mode (`system.glass.tint`),
at the smallest opacity at which primary text keeps its contrast policy over every gray backdrop from black
to white. The white sheen (`--u-glass-tint-sheen`) lies over the fill in light mode, where it lifts the fill
away from the dark text (`--u-glass-tint-sheen-fill`), and only on the top rim in dark mode, where it would
lift the fill toward the light text (`system.glass.sheen`). The solved opacities are 47 to 51% in light
mode and 59 to 60% in dark mode at standard contrast, 61 to 65% and 71% at more contrast. Stronger blur
cannot lower them: a black or white area wider than the blur stays black or white. The rim is an inset
shadow, the sheen is a background layer, and the radius is `--u-radius-lg`. Do not nest glass, and do not
put it on lists, tables, forms or map pins; accent-colored text never sits on it (the design lint reports
these).

The shell header (`u-shell-header`) and the full-screen viewer are the frosted material: they read the same
solved tint, sheen and blur, carry primary text only, and fall back to the opaque surface in the same
cases.

The solved opacity allows for a browser rounding the composite one 8-bit step to either side, so the
policy holds on the rendered pixels, not only on paper.

Glass is solid when `backdrop-filter` is not supported, in forced colors (with an outline for the rim), when
the device asks for reduced transparency, and in print.
