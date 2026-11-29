# Sheet and drawer (sheet)

> Slide a panel over the page: a draggable bottom sheet on a phone, a drawer on a wider screen, inline content without a script.

Component. Maturity: preview. Introduced: 1.0.0. Module: app.

## Use when

Extra content slides over the page: a bottom sheet on a phone, a side drawer on a wider screen.

## Use instead

- `dialog` when people must answer before going on, and the content is short.
- `popover` when the content is small and sits next to its button.
- `panel` when the content can simply stay on the page.

## Where it lives

Filters on a phone results page, a listing's details over the map, a saved-search editor.

## What it balances

- It keeps the page behind in view, but covers much of a small screen.
- Dragging feels natural on a phone and needs a real button for everyone else.
- The Back button should close it, which adds a history entry.

## Contains

`button`

## Used inside

`map-list`, `status-dashboard`

## When not to use it

- For a short confirmation: use a dialog.
- For a hint: use a tooltip or popover.
- For content that belongs on the page: leave it inline.

## States

- no-script
- closed
- peek
- expanded
- dragging
- drawer
- glass
- right-to-left

## Requirements

- Write the content as a section.u-sheet with an id and aria-labelledby, and an opener that links to it with data-u-sheet-open="id" (a link to #id works without a script). Close buttons inside carry data-u-sheet-close and hidden; the script shows them.
- UniformInteractions.mount() moves the section into a dialog. Below 48em it opens at peek on CSS scroll snap, so the browser's own scroll physics drag it between peek, expanded and dismissed; at peek the page stays usable, expanded makes the rest of the page inert and focus stays in the sheet. From 48em it is a drawer at the inline end over a scrim, always expanded.
- Escape, the Back button, a close button and, for the drawer, a press on the scrim close it; focus returns to the opener and uniform:sheet-close fires. UniformInteractions.sheet(element, open) opens or closes it from code.
- The script adds a grab handle at the top of the phone sheet: a real button (.u-sheet__handle, labeled from the string catalog key sheet.handle) across the whole bar, at least 44px tall, with the grab indicator drawn in it. A drag on it drags the sheet; a tap toggles peek and expanded, and aria-expanded follows. It also adds a close icon button (.u-icon-button, key sheet.close) at the end of the header bar, unless the section brings its own .u-sheet__close as its first child.
- u-sheet--inline makes the section a panel of the page from 48em, where it stays where it is written, and a sheet below it, wrapped in its dialog in place. UniformInteractions.sheet(element, true) opens it on a phone and does nothing on a wider screen; an inline sheet adds no history entry and reopens if it was open when the screen narrows.
- data-u-state on the sheet is peek, expanded or dragging. A sheet may carry u-glass: frosted at peek, solid once expanded or dragged; like all glass it carries primary text only, never muted or accent text. data-u-scroll-lock on the sheet locks the page while it is expanded and reserves the scrollbar gutter.
- The family header and footer (dialog.css) apply: write header.u-overlay__header with h2.u-overlay__title and the script adds the close icon button to it at the inline end (the header stays at the top while the content scrolls); a footer.u-overlay__footer sticks to the bottom above the safe area and fills the width below 48em. A section without the header keeps the older bar close button.

## Customization

- Content
- u-glass
- u-sheet--inline
- data-u-scroll-lock

## Dependencies

- design.css
- behaviors/core.js
- behaviors/sheet.js

## Limitations

- Opening adds one history entry so Back closes the sheet; a page that manages history itself should close sheets on its own navigation.
- Snap positions are fixed (peek shows the top 45%).
- Screen reader (VoiceOver, NVDA) and real-device passes are not recorded yet.

## Classes

- `u-button`
- `u-sheet`
- `u-overlay__header`
- `u-overlay__title`
- `u-overlay__footer`

## Markup

```html
<a class="u-button" href="#sheet-filters" data-u-sheet-open="sheet-filters">Filters</a>
<section class="u-sheet" id="sheet-filters" aria-labelledby="sheet-filters-title">
  <header class="u-overlay__header">
    <h2 id="sheet-filters-title" class="u-overlay__title">Filters</h2>
  </header>
  <p>Narrow the example results by price and size.</p>
  <footer class="u-overlay__footer">
    <button type="button" class="u-button" data-u-sheet-close hidden>Show results</button>
  </footer>
</section>
```
