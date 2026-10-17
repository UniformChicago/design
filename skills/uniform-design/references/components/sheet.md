# Sheet and drawer (sheet)

> Slide a panel over the page: a draggable bottom sheet on a phone, a drawer on a wider screen, inline content without a script.

Component. Maturity: preview. Introduced: 1.0.0. Module: app.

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
- data-u-state on the sheet is peek, expanded or dragging. A sheet may carry u-glass: frosted at peek, solid once expanded or dragged; like all glass it carries primary text only, never muted or accent text. data-u-scroll-lock on the sheet locks the page while it is expanded and reserves the scrollbar gutter.

## Customization

- Content
- u-glass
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
- `u-section-heading`
- `u-actions`

## Markup

```html
<a class="u-button" href="#sheet-filters" data-u-sheet-open="sheet-filters">Filters</a>
<section class="u-sheet" id="sheet-filters" aria-labelledby="sheet-filters-title">
  <h2 id="sheet-filters-title" class="u-section-heading">Filters</h2>
  <p>Narrow the example results by price and size.</p>
  <div class="u-actions">
    <button type="button" class="u-button" data-u-sheet-close hidden>Show results</button>
  </div>
</section>
```
