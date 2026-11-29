# Compose from the owning component

Components own their controls, labels, focus, states and supported content. Pages own reading order,
column proportions and the context of the task. Use a shared contract before adding a page selector
that reaches inside a component.

## Arrangement

Use `u-stack` for a column, `u-cluster` for a wrapping row, `u-actions` for actions and `u-grid` for a
set of peers. Their gaps own the spacing between children; do not add a second child margin.
Keep instance-specific proportions and placement in page CSS. A gallery editor, map and demonstration
canvas do not need the same layout simply because each contains components.

## Horizontal overflow

Use `u-overflow` when controls or navigation must stay on one row. Add `u-overflow--row` for
nonshrinking peers, or `u-overflow__content` to an existing inner track. The primitive owns native
scrolling and focus clearance; the children retain their native link, radio or tab behavior.
Prefer `u-cluster` when wrapping serves the task. Do not hide scrollbars or add snapping in page CSS.

Interactive strips need no extra tab stop. For noninteractive content, use a named region with
`tabindex="0"`. Keep ordinary dropdown menus outside the clipping boundary or use the top layer.
Tables and code blocks retain their specialized overflow contracts. Only remove block clearance when focus is drawn inside.

## Reading boundaries

The documentation site's `s-prose` is an explicit reading-width boundary for text, lists and usage
notes. Put it on the text region, not a section containing a demonstration, a table or an action bar:

```html
<section>
  <h2 class="u-section-heading">Documents</h2>
  <p class="s-prose">Upload the documents your agent needs.</p>
  <div class="u-actions">…</div>
  <div class="u-table" role="region" aria-label="Documents" tabindex="0">…</div>
</section>
```

`s-prose` is site composition, not a packaged `u-*` API. Consumers choose a text measure with their own
page class; the layout primitives do not impose prose widths on controls or nested components.

## Fields

Use a visible label and the native control. `u-field__header` holds a label plus an optional accessory
and wraps when they no longer fit. `u-field__control` holds an input and `u-field__affix` elements;
the affix sits outside the input's border. Its spacing and alignment need no page CSS. Name meaningful
units in the label or hint; hide a decorative repeated symbol from assistive technology.

Keep hints needed to understand a value visible when showing its error. Errors remain associated through
`aria-describedby`. Use `u-choice-group--plain` to retain a fieldset and legend inside an existing panel
without adding a second frame. Use density settings instead of fixing control heights in page CSS;
compact controls still honor coarse-pointer targets.

## Numbers

Use `u-table__num` on numeric headers and cells. `UniformFormat.put` owns locale-aware presentation
and explicit unknown, not-applicable and withheld values; zero is a value. See [data components](data-components.md).
Calculation and application assumptions stay with the application.

New calculator markup uses the shared field and table classes. Earlier calculator wrapper, prefix,
control, label-row and amount classes remain supported for copied examples; they are compatibility
styles rather than the recommended anatomy for new consumers.

## Check the result

Copy examples into a page containing only their declared package assets. Test long labels, affixes,
hints plus errors, read-only and disabled controls, RTL, both densities and narrow containers. Shared
behavior must remain useful without JavaScript and respect forced colors and keyboard focus. A page
stylesheet should not be required to repair those details.
