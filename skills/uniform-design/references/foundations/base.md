# Base (base)

> Element defaults scoped to .u-root: text, links, focus and form cursors.

Foundation. Maturity: preview. Introduced: 1.0.0.

## Use when

You start any page and want text, links and focus rings to follow the brand without extra classes.

## Use instead

- `reset` when you only need box sizing and reduced motion, without the text and link defaults.

## Where it lives

The body of every page, on a broker site, in the agent portal and in a buyer flow, so that plain paragraphs and links already look right.

## What it balances

- Plain HTML should look finished, but the kit must not restyle the host page it is dropped into.
- Links and focus must be easy to see in every brand, mode and contrast level.
- Defaults help until a block needs its own look, so they must be easy to override.

## When not to use it

- On a page that is not yours, such as an embedded widget: scope the kit to a wrapper with u-root instead of the body.
- To style one component: set that component's own properties rather than changing the defaults.

## Classes

- `u-root`
