# Pagination (pagination)

> Link to the pages of a long result, with the current page marked and a compact form on phones.

Component. Maturity: preview. Introduced: 1.0.0. Module: app.

## Use when

A result list is too long for one page and people move through it page by page.

## Use instead

- `searchable-collection` when people also filter, sort and search the same results and you want the whole pattern.
- `table` when the records fit on one screen and need only sorting.
- `navigation` when the links lead to different sections of the site, not pages of one list.

## Where it lives

The foot of search results, the sold-homes history and the agent directory: any list too long to scroll in one go.

## What it balances

- Page links give people a place and a count, but every click is a new load.
- A full row of page numbers does not fit a phone, so it gives way to "Page 3 of 12".
- The server knows which pages exist; the kit only draws what it is given.

## When not to use it

- For a short list: show it all.
- For an endless feed where position does not matter.
- To move between steps of a form: use the step pattern.

## States

- first
- middle
- last
- compact
- right-to-left

## Requirements

- Use <nav class="u-pagination" aria-label="Pagination"> around a <ul> of links written by the server. The current page link carries aria-current="page" and the shared current-item marker.
- Previous and next are links with u-pagination__prev and u-pagination__next (rel="prev" and rel="next"); a missing one is an <a> with no href and aria-disabled="true". A gap is li.u-pagination__gap with aria-hidden="true".
- Include li.u-pagination__status ("Page 3 of 12"): below 30rem of its own width the page numbers give way to it, between previous and next.
- Every link is at least the coarse target in both directions.

## Customization

- Links
- Labels
- Status text

## Dependencies

- design.css

## Limitations

- The kit does not compute which pages to show; the server writes the list.
- Screen reader (VoiceOver, NVDA) and real-device passes are not recorded yet.

## Classes

- `u-pagination`
- `u-pagination__prev`
- `u-pagination__gap`
- `u-pagination__status`
- `u-pagination__next`

## Markup

```html
<nav class="u-pagination" aria-label="Pagination">
  <ul>
    <li><a class="u-pagination__prev" href="#page-2" rel="prev">Previous</a></li>
    <li><a href="#page-1">1</a></li>
    <li><a href="#page-2">2</a></li>
    <li><a href="#page-3" aria-current="page">3</a></li>
    <li><a href="#page-4">4</a></li>
    <li class="u-pagination__gap" aria-hidden="true">…</li>
    <li><a href="#page-12">12</a></li>
    <li class="u-pagination__status">Page 3 of 12</li>
    <li><a class="u-pagination__next" href="#page-4" rel="next">Next</a></li>
  </ul>
</nav>
```
