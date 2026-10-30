# Navigation (navigation)

> Locate the current view in a side rail and let a keyboard skip past repeated navigation.

Component. Maturity: preview. Introduced: 1.0.0. Module: core.

## Use when

People work inside a large app and need to see where they are and to jump between its sections, or skip past repeated links.

## Use instead

- `navbar` when the destinations are few and belong in the header.
- `breadcrumbs` when you show the path to a page.
- `tabs` when you switch between views of one page.

## Where it lives

The side rail of the agent or investor workspace, with a skip link at the top of every page.

## What it balances

- A rail stays visible for orientation but takes width from the work.
- The current item must be unmistakable.
- Keyboard users should not tab through the rail on every page.

## Used inside

`application-shell`

## When not to use it

- For a few site pages in a header: use a navbar.
- For nested menus: the kit has none; keep the rail flat.
- For a path: use breadcrumbs.

## States

- default
- current
- pressed
- long-content
- right-to-left

## Requirements

- Use aria-current=page for the current route and aria-current=location for the current section; aria-pressed for buttons that select an in-page preview. The current item carries the kit's one current-item marker (a 3px brand edge, the same thickness as the tabs, navbar and pagination marker, never a status color) and, in forced colors, a Highlight edge.
- Put a.u-skip ("Skip to content", linking to the main landmark's id) first in the body: it is visually hidden until focused, never moved off-screen, so a right-to-left page never scrolls sideways.
- Items are at least the density row tall, and the coarse target on touch.

## Customization

- Destinations
- Labels

## Dependencies

- design.css

## Limitations

- The current item is set in markup with aria-current; the kit does not read the URL.
- No dropdown or nested menu; for a header use the header navigation (u-navbar), for a path breadcrumbs.
- Screen reader (VoiceOver, NVDA) and real-device passes are not recorded yet.

## Classes

- `u-nav`

## Markup

```html
<nav class="u-nav" aria-label="Draftline">
  <a href="#navigation" aria-current="page"><span>Overview</span></a>
  <a href="#navigation"><span>Listings</span></a>
  <a href="#navigation"><span>Deals</span></a>
</nav>
```
