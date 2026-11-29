# Theme roles (theme)

> Semantic roles for every brand, mode and contrast level, generated into tokens.css from tokens/, and the status marker that gives each status role a shape and a glyph as well as a hue.

Foundation. Maturity: preview. Introduced: 1.0.0.

## Use when

A color, shape or status mark must follow the brand, the light or dark mode and the contrast level.

## Use instead

- `status` when you want the small label itself, such as Active or Sold, rather than the color roles behind it.
- `glass` when you want a see-through surface rather than a color role.

## Where it lives

Everywhere: the brand color on a broker site, the same page in dark mode at night, and the status colors on deal rows in the agent portal.

## What it balances

- A broker wants their own brand, yet every text and background pair must stay readable.
- Meaning colors such as success and danger must not change with the brand.
- Color must never be the only signal, so every status also carries a shape and a glyph.

## When not to use it

- To pick a one-off color: add a role to the tokens instead of a hard-coded value.
- To let a brand change warning, danger or success colors: those belong to the system.
- As the only cue for a state: pair it with text or a glyph.

## Classes

- `u-status`
