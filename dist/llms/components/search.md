# Search field (search)

> A search input with shared smooth corners, a search icon, a clear button and an optional submit button, legible on glass.

Component. Maturity: preview. Introduced: 1.0.0. Module: core.

## Use when

People type words to find homes, places or records.

## Use instead

- `combobox` when people pick from suggestions as they type.
- `field` when you ask for a value in a form, not a search.
- `searchable-collection` when search sits with filters and results and you want the whole pattern.

## Where it lives

The bar at the top of the site, the address box on the home page, a filter on a saved-homes list.

## What it balances

- One box is quick, but people expect it to find addresses, cities and codes alike.
- The clear button helps, yet it must not take the place of the browser's own.
- It must stay readable on a photo or glass.

## Contains

`icon`, `button`

## Used inside

`combobox`, `searchable-collection`

## When not to use it

- For choosing from a short fixed list: use a select.
- For form data such as a name: use a field.
- When suggestions must be picked: use a combobox.

## States

- empty
- filled
- focus
- on glass
- right-to-left

## Requirements

- Use a form with role=search, a label (visible or u-sr) and an input type=search (u-search__input).
- The clear button (u-search__clear) is type=button, carries aria-label and an aria-hidden x icon, and is disabled in the markup: it appears once UniformInteractions.mount(document) has run and the field has text.
- Escape also clears the field; the clear button returns focus to the field.

## Customization

- Placeholder
- Submit button (u-button inside u-search)
- Inside u-glass over photos or maps

## Dependencies

- design.css
- icons.svg
- behaviors/core.js (the clear button)
- behaviors/search.js (the clear button)

## Limitations

- Without the script the browser's own clear control shows where the browser has one.
- No screen-reader (VoiceOver, NVDA) or real-device pass is recorded yet.

## Classes

- `u-search`
- `u-sr`
- `u-icon`
- `u-icon--20`
- `u-search__icon`
- `u-search__input`
- `u-icon-button`
- `u-search__clear`
- `u-button`

## Markup

```html
<form class="u-search" role="search" action="#search">
  <label class="u-sr" for="search-listings">Search listings</label>
  <svg class="u-icon u-icon--20 u-search__icon" aria-hidden="true"><use href="dist/icons.svg#u-icon-search" /></svg>
  <input
    class="u-search__input"
    id="search-listings"
    name="q"
    type="search"
    placeholder="City, ZIP or address"
    autocomplete="off"
  />
  <button class="u-icon-button u-search__clear" type="button" aria-label="Clear search" disabled>
    <svg class="u-icon u-icon--20" aria-hidden="true"><use href="dist/icons.svg#u-icon-x" /></svg>
  </button>
  <button class="u-button" type="submit">Search</button>
</form>
```
