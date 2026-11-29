# Glass material (glass)

> A translucent blurred surface for navigation bars, sheets and section backdrops. Frosted is the default, glass is opt-in per section, and solid is the fallback for browsers without backdrop blur, forced colors, reduced transparency and print.

Foundation. Maturity: preview. Introduced: 1.0.0.

## Use when

A bar, sheet or section sits over a photo or other content and may let it show through, blurred.

## Use instead

- `panel` when the surface must be plain and solid, or the page cannot depend on backdrop blur.
- `site-shell` when you need the sticky site header itself, which is already frosted.

## Where it lives

The sticky header over a listing photo, the sheet that slides up over a map on a phone and the bar over a photo viewer.

## What it balances

- See-through surfaces feel light, yet text on them must stay readable over any photo.
- Blur costs speed on older phones, so a solid fallback must always exist.
- Glass should be the exception: a page that blurs everything has no depth.

## When not to use it

- Under long text or forms: a solid panel reads better.
- When high contrast, reduced transparency or print is on: it turns solid on its own, so do not rely on the blur.
- Stacked on other glass: blur on blur muddies both.

## Classes

- `u-glass`
