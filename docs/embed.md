# Embed in Webflow, Squarespace or WordPress

`design.embed.css` is the kit for pages you do not own. It carries the same rules as `design.css` with
three differences:

- it is unlayered, so a host theme's own unlayered rules cannot outrank it by layer order;
- every kit selector sits under `.u-root`, so nothing outside a `.u-root` element changes;
- a host reset inside `.u-root` returns elements to browser defaults before the kit styles them, so rules
  such as `button`, `a` or `.entry-content p` from the host theme do not leak in.

The kit's own tests render the embed stylesheet inside a deliberately hostile theme fixture and compare the
result with `design.css` on a page the kit owns. The platform steps below have not been tested against live
accounts; menu names change, so follow your platform's current documentation for the exact location.

## 1. Load the stylesheet

Link the file rather than pasting it. It is about 70 KB, and it loads fonts by relative path, which a pasted
copy cannot. Where you can add a `<link>` to the page head:

```html
<link rel="stylesheet" href="https://YOUR-HOST/design/design.embed.css" />
```

Serve `design.embed.css` and the `fonts/` folder from the same place, which you control (your own server,
object storage, or a CDN). The jsDelivr URLs in [distribution.md](distribution.md) work the same way once the
package is on npm, with an `integrity` hash from `dist/cdn.json`.

If your platform only offers a custom-CSS box, pasting works for everything except the fonts: the
`url(fonts/…)` references will not resolve, and the text falls back to the metric-matched local faces and
system fonts. To keep the web fonts, replace those `url()` prefixes with absolute URLs where you host them.

| Platform    | Where code goes                                                                                         |
| ----------- | ------------------------------------------------------------------------------------------------------- |
| Webflow     | Site or page settings, custom code, head. Markup goes in an Embed element.                              |
| Squarespace | Code injection, header, for the `<link>`. Markup goes in a Code block.                                  |
| WordPress   | Enqueue the stylesheet from a theme or plugin (`wp_enqueue_style`). Markup goes in a Custom HTML block. |

Custom code, code injection and Code blocks are available on some plans only. Check yours.

## 2. Wrap content in `.u-root`

The kit only styles what sits inside a `.u-root` element:

```html
<div class="u-root">
  <section class="u-panel">
    <h2 class="u-heading">Courtyard house</h2>
    <p class="u-lede">Three bedrooms near the park.</p>
    <a class="u-button" href="/contact">Ask a question</a>
  </section>
</div>
```

Wrap each embedded block, or the whole region you want styled. Everything outside stays the host's. To fix
the mode for a block, set `data-u-theme="light"` or `"dark"` on the `.u-root` element; otherwise it follows
the visitor's device. For the Uniform brand also load `uniform.css` and set `data-u-brand="uniform"`.
Overlays that the page appends to `<body>` (dialogs, menus) read their tokens from the root, which the
embed stylesheet also defines.

## 3. Hosts with a 62.5% root font size

Many themes set `html { font-size: 62.5% }` so that `1rem` is 10px. Kit type is in `rem`, so without a
correction it renders at 62.5% of its intended size. Restore it with one declaration on the root:

```css
html {
  --u-rem-scale: 1.6;
}
```

Put it in the same place as the stylesheet link, after it. The kit reads `--u-rem-scale` and never declares
it. If you cannot reach the root element, set it on the `.u-root` wrapper instead.

## 4. Content security policy

The embed stylesheet needs no inline styles, no `data:` URIs and no third-party resources. Most hosted site
builders set their own policy, or none, and do not let you change it. If you do control the policy:

- `style-src` must allow the origin of the stylesheet, and `font-src` the origin of the fonts;
- add the origin of any script you load (`interactions.js` and the other optional scripts) to `script-src`;
- the kit's own markup needs no `'unsafe-inline'`; your host may.

A host's inline code or third-party widgets are outside what the kit can check.
