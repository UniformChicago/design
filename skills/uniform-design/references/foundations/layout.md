# Layout primitives (layout)

> Token-driven composition: stacks, clusters, grids and sidebars that any block can sit in.

Foundation. Maturity: preview. Introduced: 1.0.0.

## Use when

you arrange blocks on a page: u-stack for vertical rhythm, u-cluster or u-actions for a wrapping row, u-grid for equal cards, u-sidebar for a rail beside content, u-switcher for a row that stacks all at once, u-center for the page width, u-columns for main content with an aside. They arrange children and never style them, so put the surface (u-panel, u-card) on the child.

## Classes

- `u-actions`
- `u-center`
- `u-cluster`
- `u-columns`
- `u-grid`
- `u-sidebar`
- `u-stack`
- `u-switcher`

## Requirements

- Load design.css only; the primitives are in the core module and need no script.
- u-stack (grid, one column that never grows past its container): the gap between direct children; tune it with --u-stack-space on one instance. Put the stack on the wrapper, never on the items.
- u-cluster (flex, wrapping): tags, chips or links in a row; --u-cluster-space sets the gap. u-actions is the same for buttons, with a tighter row gap.
- u-grid (auto-fit columns): children each at least --u-grid-min wide (default 240px) and equal; --u-grid-space sets the gap. Use it for a set of like cards, not for a form.
- u-sidebar (flex): exactly two children. The first keeps --u-sidebar-width (default 240px); the last takes the rest; the pair wraps when the content would be narrower than --u-sidebar-content-min (default 50%). It reacts to its container, not the viewport.
- u-sidebar--fixed: the same pair as a two-column grid with the rail exactly --u-sidebar-width (so every page's rail shares one column line) and one column below 48em; add u-sidebar--roomy to stay one column until 60em, and u-sidebar--end when the rail is the last child (an aside after its content). Set the gap with --u-sidebar-space.
- u-grid--fixed: --u-grid-cols equal columns (default 3) from 36em up and one column below, so a row of like cards is never three and then two; u-grid stays the choice when the count may vary.
- u-switcher (flex): children share one row until the container is narrower than --u-switcher-threshold (default 640px), then all stack at once. Use it for two to four peers such as a form beside a summary.
- u-center: a centered column up to --u-center-max (default 1240px) with --u-center-gutter at the sides. Put it on <main> or on a wrapper inside the page, once per width level.
- u-columns: two columns (main, then a narrower aside) that become one column below 900px; the aside comes second in source order.
- u-toolbar: a wrapping row of u-field controls and buttons, for filters above a list; no script needed.

## Recipe: Page column with a stack

```html
<main id="main" class="u-center u-stack">
  <h1 class="u-page-title">Saved homes<span class="u-dot" aria-hidden="true"></span></h1>
  <div class="u-cluster"><span class="u-tag">3 beds</span><span class="u-tag">Under $500,000</span></div>
  <div class="u-grid">
    <div class="u-panel">First home</div>
    <div class="u-panel">Second home</div>
    <div class="u-panel">Third home</div>
  </div>
  <div class="u-actions">
    <button type="button" class="u-button">Compare</button>
    <button type="button" class="u-button u-button--quiet">Clear</button>
  </div>
</main>
```

## Recipe: Sidebar and switcher

```html
<div class="u-sidebar">
  <nav aria-label="Filters">Filters</nav>
  <div class="u-switcher">
    <section class="u-panel">Results</section>
    <section class="u-panel">Summary</section>
  </div>
</div>
```

## Recipe: Toolbar of fields

u-toolbar (defined by the searchable-collection pattern) is a wrapping row of u-field controls; each field is at most 280px wide.

```html
<div class="u-toolbar">
  <div class="u-field">
    <label for="area">Area</label>
    <input id="area" type="search" />
  </div>
  <div class="u-field">
    <label for="status">Status</label>
    <span class="u-select"
      ><select id="status">
        <option>Any status</option>
        <option>Active</option>
      </select></span
    >
  </div>
  <button type="button" class="u-button u-button--quiet">Clear filters</button>
</div>
```
