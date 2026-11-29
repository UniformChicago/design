# Breadcrumbs (breadcrumbs)

> Show where a page sits as links up its path, compact to one back link on a narrow screen.

Component. Maturity: preview. Introduced: 1.0.0. Module: app.

## Use when

People are several levels deep and need to see the path and climb back up one level.

## Use instead

- `navigation` when the destinations are the app's main sections, shown as a side rail.
- `navbar` when the destinations are the site's top-level pages in the header.
- `tabs` when the choices are views of the same page, not places above it.

## Where it lives

A listing page under its city and neighborhood, or a document inside a transaction folder.

## What it balances

- The whole path helps orientation, but a phone has room for one step up.
- The last item names where you are, so the page heading must say the same thing.
- The trail is written by the page, not read from where the person came from.

## When not to use it

- For switching between sections of an app: use navigation or a navbar.
- For a flat site with one level: a plain back link is enough.
- For steps in a flow: a progress indicator shows order better.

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
