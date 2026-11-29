# Group label (group-label)

> The quiet name over a group of links or rows: sentence case, muted, no fill.

Foundation. Maturity: preview. Introduced: 1.0.0.

## Use when

A sidebar, menu or list names its groups of links or rows.

## Use instead

- `type` when the line sits above a page title (u-eyebrow) or is a heading in the outline.
- `navigation` when you need the list of links itself, with its current marker.

## Where it lives

The names over the groups in a docs sidebar (Actions, Forms, Media) and over the two lists in a picker (Full pages, Parts).

## What it balances

- A group needs a name so people find their way, but the name must not compete with the links under it.
- Uppercase monospace on a highlight reads like selected text or code and adds a nav level.
- Every nav and list should name its groups the same way.

## When not to use it

- Above a page title: that is the eyebrow.
- As a heading that belongs in the page outline without a heading element.
- As a button or link: it is a name, not an action.

## Classes

- `u-group-label`

## Requirements

- Load design.css only; the block is in the core module and needs no script.
- u-group-label: one text element (p, or h2 to h6 when it belongs in the outline) placed before the group it names. It is the same size, weight, case and colour in every nav and list.
- It has no fill and no monospace and is never uppercase, so it cannot be mistaken for selected text or code. Use u-eyebrow only for the line above a page title.

## Recipe: A named group of links

```html
<nav aria-label="Components">
  <p class="u-group-label">Actions</p>
  <ul class="u-nav">
    <li><a href="#buttons">Buttons</a></li>
    <li><a href="#menus">Context menus</a></li>
  </ul>
  <p class="u-group-label">Forms</p>
  <ul class="u-nav">
    <li><a href="#fields">Fields</a></li>
  </ul>
</nav>
```
