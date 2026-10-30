# Header navigation (navbar)

> Put a site's or app's main destinations in its header, with a disclosure menu on a narrow header.

Component. Maturity: preview. Introduced: 1.0.0. Module: site.

## Use when

A site or app has a handful of main destinations to show in its header.

## Use instead

- `navigation` when you need a side rail that shows where you are in a large app.
- `breadcrumbs` when the page sits deep in a path and people want to climb up.
- `tabs` when the choices are views of one page.

## Where it lives

The header of the public site and of the app: Buy, Sell, Saved homes, Account.

## What it balances

- Every destination in view helps, but a phone has no room for them.
- The current page must be clear.
- A menu hides destinations, so keep the list short.

## When not to use it

- For menus with sub-menus: the navbar has one level only.
- For switching views on one page: use tabs.
- For many app sections: use navigation, the side rail.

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
