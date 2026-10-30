# Media object (media-object)

> An icon beside a title and description: the one rule for every icon and text row.

Foundation. Maturity: preview. Introduced: 1.0.0.

## Use when

A row, card or list item pairs an icon with a title and, often, a short description.

## Use instead

- `empty` when the icon sits above a centred message because nothing is there yet.
- `icon` when you only need the symbol inline with a line of text.

## Where it lives

The list of starter pages beside the Playground, the entry cards on a docs home page and a row of features, each with a small icon, a name and a line about it.

## What it balances

- An icon belongs to the title it names, so it must line up with the title's first line even when the description runs long.
- The icon column should cost as little width as the icon needs, or titles wrap.
- Every icon row in the kit should look the same, so one rule owns it.

## Contains

`icon`

## When not to use it

- For an icon above a centred message: the empty state draws its own.
- For an icon inside a button or a tag: those place their own icon.
- For a numbered step: the step list draws its marker.

## Classes

- `u-media`

## Requirements

- Load design.css only; the block is in the core module and needs no script.
- u-media (grid): children are the icon (u-media__icon, an svg.u-icon) and the body (u-media__body) holding u-media__title and, optionally, u-media__text. Put it on a link, a card body wrapper, a list item or a div.
- The icon is top-aligned to the title's first line, never centred against the whole block: its margin is the optical offset, (title line height - icon height) / 2, so the icon centre is the first line centre at any size.
- The icon column is exactly --u-media-icon (default 1.5rem), then one space step (--u-media-gap, default space 3) before the body; the description sits under the title at the title's start.
- A title that is larger or smaller than the default sets --u-media-title-size and --u-media-title-leading on the row so the offset follows it; a picture that is not square sets --u-media-icon-block to its height.
- Mark the icon aria-hidden when the title says the same thing.

## Recipe: Icon, title and description

```html
<div class="u-media">
  <svg class="u-icon u-media__icon" aria-hidden="true"><use href="icons.svg#u-icon-house" /></svg>
  <div class="u-media__body">
    <p class="u-media__title">Open houses</p>
    <p class="u-media__text">Saturday and Sunday tours, with sign-in.</p>
  </div>
</div>
```

## Recipe: A link row

```html
<a class="u-media" href="/saved">
  <svg class="u-icon u-media__icon" aria-hidden="true"><use href="icons.svg#u-icon-bookmark" /></svg>
  <span class="u-media__body"><strong class="u-media__title">Saved homes</strong></span>
</a>
```
