# Searchable collection (searchable-collection)

> Combine search and status filters; announce result count; Clear restores all records and focuses search.

Pattern. Maturity: preview. Introduced: 1.0.0. Module: app.

## Use when

People search and filter a list of records and want to see how many match.

## Use instead

- `table` when the records need no filtering, only a fixed table.
- `map-list` when the records are homes found by place on a map.

## Where it lives

The deals table in the agent portal, the saved-homes list, the contacts book: a search box and a status filter above a list that updates as people type.

## What it balances

- People need to narrow a long list fast, but must always see how many results remain.
- Clearing filters should return to the full list and put the cursor back in the search box.
- Filters over data the page loaded are quick, but a very large list needs a server.

## Contains

`search`, `field`, `select`, `button`, `table`, `empty`, `status`, `identity`

## When not to use it

- For a short list: filters add work and no value.
- For records far too many for the browser to hold: filter on the server instead.
- When location matters: pair the list with a map.

## Components

- `table`
- `field`
- `select`
- `empty`
- `identity`
- `activity`
- `property`
- `facts`

## States

- populated
- filtered
- filtered-empty

## Requirements

- Combine search and status filters; announce result count; Clear restores all records and focuses search.
- Replace fixture copy and persistence with application-owned data and policy.
- Keep data-u-collection hooks and row headers for the optional controller. Remount after replacing the collection DOM.
- u-toolbar is the row for the controls: u-field children and buttons, wrapping; it needs no script (see the layout foundation).

## Customization

- Content
- Data bindings
- Composition using documented components

## Dependencies

- design.css
- widgets.css
- behaviors/core.js
- behaviors/collection.js
- UniformInteractions.mount(document)

## Limitations

- Fixture controllers are examples; application backend, authorization and regulatory rules are not supplied.

## Classes

- `u-page-header`
- `u-tag`
- `u-page-title`
- `u-dot`
- `u-lede`
- `u-stack`
- `u-panel`
- `u-section-heading`
- `u-hint`
- `u-toolbar`
- `u-field`
- `u-select`
- `u-button`
- `u-button--quiet`
- `u-table`
- `u-table--stack`
- `u-sort`
- `u-tag--ok`
- `u-icon-button`
- `u-table__detail`
- `u-icon`
- `u-icon--20`
- `u-sr`
- `u-tag--warn`
- `u-empty`
- `u-columns`
- `u-task-list`
- `u-identity`
- `u-avatar`
- `u-eyebrow`
- `u-property__facts`
- `u-activity`
- `u-facts`
- `u-dialog`
- `u-facts--stacked`
- `u-actions`

## Example markup

Read `dist/catalog/searchable-collection.markup.html` from the same installed kit, or request `get_pattern` with `{ id: "searchable-collection", detail: "full" }`. Load the example only when implementing this entry.
