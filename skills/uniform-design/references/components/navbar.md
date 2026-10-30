# Header navigation (navbar)

> Put a site's or app's main destinations in its header, with a disclosure menu on a narrow header.

Component. Maturity: preview. Introduced: 1.0.0. Module: site.

## Use when

The top of every page lists its main destinations.

## Use instead

- `navigation` when a long list needs side navigation.

## States

- no-script
- wide
- collapsed
- expanded
- current
- long-content

## Requirements

- Use <nav class="u-navbar" aria-label> holding a button.u-navbar__toggle (aria-expanded="false", aria-controls, hidden) and a ul.u-navbar__list of links; mark the current one with aria-current="page" (the shared current-item marker).
- Without a script the toggle stays hidden and the list is always visible, wrapping onto more lines. With UniformInteractions.mount(), below 36rem of the navbar's width the toggle shows and the list opens below the header as a solid panel; Escape (focus returns to the toggle), a chosen link, a press outside or focus leaving closes it.
- Place it in a positioned header (u-shell-header is sticky) so the open panel spans the header. The header may be glass; the open list is always solid.

## Customization

- Destinations
- Toggle label (markup)

## Dependencies

- design.css
- behaviors/core.js (only for the narrow-header menu)
- behaviors/navbar.js (only for the narrow-header menu)

## Limitations

- One level: no nested menus or mega menus.
- Screen reader (VoiceOver, NVDA) and real-device passes are not recorded yet.

## Classes

- `u-shell-header`
- `u-navbar`
- `u-navbar__toggle`
- `u-navbar__list`

## Markup

```html
<header class="u-shell-header">
  <strong>Example site</strong>
  <nav class="u-navbar" aria-label="Main">
    <button type="button" class="u-navbar__toggle" aria-expanded="false" aria-controls="navbar-list" hidden>
      Menu
    </button>
    <ul class="u-navbar__list" id="navbar-list">
      <li><a href="#buy" aria-current="page">Buy</a></li>
      <li><a href="#rent">Rent</a></li>
      <li><a href="#sell">Sell</a></li>
      <li><a href="#about">About</a></li>
    </ul>
  </nav>
</header>
```
