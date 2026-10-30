# Reset (reset)

> Box sizing, the hidden attribute and reduced motion inside .u-root.

Foundation. Maturity: preview. Introduced: 1.0.0.

## Use when

You need boxes to size the same everywhere and animation to switch off for people who ask for less motion.

## Use instead

- `base` when you also want the text, link and focus defaults, not only box sizing.

## Where it lives

Inside the page root on every screen, so a broker site, the portal and a buyer flow all measure widths and paddings the same way.

## What it balances

- Every block assumes the same box model, but the host page may use another.
- Reduced motion is a user choice that no single component should have to remember.
- It must stay small so it never fights the host page.

## When not to use it

- Outside u-root: it is scoped on purpose and does not touch the rest of the page.
- As a place for look rules: colors and type belong to the base and the blocks.
