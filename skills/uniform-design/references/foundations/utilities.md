# Utilities (utilities)

> A deliberately small set of single-purpose classes.

Foundation. Maturity: preview. Introduced: 1.0.0.

## Use when

You need a small spaced flow of children, or text only a screen reader should hear.

## Use instead

- `layout` when you arrange blocks in stacks, rows or grids.
- `type` when you want to style text rather than space it or hide it.

## Where it lives

A paragraph and a list spaced evenly in an article, and the hidden text that names an icon-only button in the portal.

## What it balances

- A few helpers are handy, but a long utility list turns pages into style sheets.
- Hidden text must stay available to screen readers and nothing more.
- Each helper does one job, so it never fights a block.

## When not to use it

- To restyle a block: use its own modifiers.
- To hide content from everyone: use the hidden attribute.
- For page layout: use the layout primitives.

## Classes

- `u-flow`
- `u-sr`
