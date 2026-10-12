# Navigation (navigation)

> Locate the current view and expose destinations.

Component. Maturity: preview. Introduced: 1.0.0. Module: core.

## States

- default
- current

## Requirements

- Use aria-current=page for the current route and aria-current=location for the current section.
- Use aria-pressed for buttons that select an in-page preview.

## Customization

- Destinations
- Labels

## Dependencies

- design.css

## Limitations

- The current item is set in markup with aria-current; the kit does not read the URL.
- No dropdown or nested menu is included.

## Classes

- `u-nav`

## Markup

```html
<nav class="u-nav" aria-label="Example navigation">
  <a href="#navigation" aria-current="page"><span>Office</span></a>
  <a href="#navigation"><span>Records</span></a>
  <a href="#navigation"><span>Activity</span></a>
</nav>
```
