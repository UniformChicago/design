# Tabs (tabs)

> Show one of several related panels at a time, named by tabs, with every panel readable in order without a script.

Component. Maturity: preview. Introduced: 1.0.0. Module: app.

## Use when

Related views share one page and one shows at a time.

## Use instead

- `navigation` when each view needs its own link.

## States

- no-script
- selected
- keyboard
- narrow
- long-content
- right-to-left

## Requirements

- Write a .u-tabs holding .u-tabs__panel sections, each with an id and a .u-tabs__heading. Without a script every panel shows under its heading.
- UniformInteractions.mount() builds the tab list from the headings (data-u-tab-label on a panel overrides a name; data-u-tabs-label names the list) or fills a .u-tabs__list you wrote, which may carry u-glass to float as a sticky glass bar. It follows the APG tabs pattern with automatic activation: one tab stop, Left and Right (mirrored right to left) move and select, Home and End go to the ends, and the selected panel is focusable.
- The first panel is selected unless a panel carries data-u-selected or the page address names a panel id. Selecting fires uniform:tab-change with { index, id }.
- On a narrow container the tab list scrolls sideways and snaps to tabs; every tab is at least the coarse target tall.

## Customization

- Panels and headings
- data-u-tab-label
- data-u-tabs-label
- data-u-selected
- u-glass on .u-tabs__list

## Dependencies

- design.css
- behaviors/core.js
- behaviors/tabs.js

## Limitations

- Horizontal tabs only; the selection is not written to the address.
- Panels are in the page from the start; loading a panel's content on demand is application code.
- Screen reader (VoiceOver, NVDA) and real-device passes are not recorded yet.

## Classes

- `u-tabs`
- `u-tabs__panel`
- `u-tabs__heading`

## Markup

```html
<div class="u-tabs" data-u-tabs-label="Listing details">
  <section class="u-tabs__panel" id="tabs-overview">
    <h3 class="u-tabs__heading">Overview</h3>
    <p>A two-bedroom example home with a garden and a short walk to the station.</p>
  </section>
  <section class="u-tabs__panel" id="tabs-costs">
    <h3 class="u-tabs__heading">Costs</h3>
    <p>Example monthly costs: rent, service charge and utilities.</p>
  </section>
  <section class="u-tabs__panel" id="tabs-documents">
    <h3 class="u-tabs__heading">Documents</h3>
    <p>No documents yet.</p>
  </section>
</div>
```
