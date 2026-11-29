# Corners (corner)

> Smooth corners with a rounded fallback; components retain ownership of shape and nested geometry.

Foundation. Maturity: preview. Introduced: 1.0.0.

## Use when

An unstyled surface needs shared corners. Existing components already own their corners.

## Use instead

- `panel` when you need a bordered, filled container.

## Where it lives

Controls, cards and nested frames share a corner policy while preserving their own anatomy.

## What it balances

- Native smooth corners vary by browser; rounded fallback must remain useful.
- Border and spacing belong to the surface that owns the paired radii.

## When not to use it

- To override a component's documented shape variant.

## Classes

- `u-corner`

## Requirements

- Load design.css; no script is needed. Use u-corner on otherwise unstyled surfaces.
- u-corner--round preserves ordinary rounding; u-corner--square sets a zero radius. Both require u-corner.
- Nested surfaces supply their own resolved --u-corner-radius from one geometry owner. See docs/corners.md for companion CSS.

## Limitations

- Native squircles depend on browser support. Smooth nested offsets are optical approximations, not exact offset curves.
