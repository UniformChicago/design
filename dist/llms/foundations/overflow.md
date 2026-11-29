# Horizontal overflow (overflow)

> A bounded native scrolling surface with focus clearance, without changing the controls inside.

Foundation. Maturity: preview. Introduced: 1.0.0.

## Use when

A short set of controls or navigation links must remain on one row in a narrow container.

## Use instead

- `layout` when the content can wrap into a cluster or stack instead.
- `table` when tabular content needs its own scroll or stacked layout.
- `code-block` when the content is source code or a command.

## Where it lives

Example selectors, icon-category filters, tab lists and navigation strips.

## What it balances

- Keep every option reachable without widening the document.
- A scroll boundary must preserve focus rings, reading order and native semantics.

## When not to use it

- For a long vertical menu, modal content or whole-page scrolling.
- To hide an unexpected document overflow defect.

## Classes

- `u-overflow`

## Requirements

- Use u-overflow on a bounded container. Keep native links, buttons, fieldsets and radio or tab semantics; no script or keyboard handler is added.
- u-overflow--row lays out nonshrinking peers. u-overflow__content lets an existing inner track use its natural width without wrapping.
- For noninteractive content, make the scroller a named region with tabindex=0. A strip of interactive controls keeps its own keyboard model and needs no extra tab stop.
- Use native scrolling without decorative edge shadows. Padding reserves room for focus; only set block clearance to zero when the component draws focus inside itself.
- Do not put ordinary dropdowns inside a clipping scroll boundary. Use a popover/top layer or keep the menu outside. Tables and code examples retain their dedicated overflow contracts.

## Limitations

- No truncation, scroll snapping, custom dragging or automatic smooth animation.
- Operating systems may hide native scrollbars until scrolling.
