# Breadcrumbs (breadcrumbs)

> Show where a page sits as links up its path, compact to one back link on a narrow screen.

Component. Maturity: preview. Introduced: 1.0.0. Module: app.

## Use when

Pages sit several levels deep.

## Use instead

- `navigation` when the site has only one level.

## States

- default
- current
- compact
- long-content
- right-to-left

## Requirements

- Use <nav class="u-breadcrumbs" aria-label="Breadcrumb"> around an <ol> of links; the last item is the current page with aria-current="page".
- Separators are drawn chevrons that turn with the writing direction and are never read aloud; do not type separator characters.
- Below 30rem of its own width only the parent shows, as a back link with a leading chevron, so the page heading must name the current page.

## Customization

- Links
- Labels

## Dependencies

- design.css

## Limitations

- The trail is written by the page; the kit does not read the URL.
- Screen reader (VoiceOver, NVDA) and real-device passes are not recorded yet.

## Classes

- `u-breadcrumbs`

## Markup

```html
<nav class="u-breadcrumbs" aria-label="Breadcrumb">
  <ol>
    <li><a href="#home">Home</a></li>
    <li><a href="#listings">Listings</a></li>
    <li><a href="#area">Example area</a></li>
    <li><a aria-current="page">Example listing</a></li>
  </ol>
</nav>
```
