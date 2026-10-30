# Site shell (site-shell)

> Sticky site header, page width and main spacing for documentation-style sites.

Foundation. Maturity: preview. Introduced: 1.0.0.

## Use when

You build a public, documentation-style site with a sticky header and one main column.

## Use instead

- `application-shell` when you build the signed-in agent portal, with a side menu and working screens.
- `layout` when you arrange content inside a page that already has its frame.

## Where it lives

A broker's public website, a neighborhood guide or a help center: a header with the brand and a contact button above reading pages.

## What it balances

- The header should stay in reach while reading, but it must not eat a phone screen.
- Pages should be wide enough to scan and narrow enough to read.
- Every page needs one header and one main area so keyboards and screen readers can jump around.

## Contains

`button`, `layout`

## When not to use it

- For the signed-in portal: use the application shell, which handles menus and work areas.
- For a page with a full-bleed map: the map takes the whole screen and brings its own frame.
- Twice on one page: there is one site header.

## Classes

- `u-shell-header`
- `u-shell-layout`
- `u-shell-main`

## Requirements

- Load design.css only; the shell is in the site module and needs no script.
- u-shell-header: put it directly inside <body class="u-root">, before the layout. It is sticky, 64px high and frosted; items sit in a row, and u-shell-header__actions pushes its buttons to the inline end. Put the skip link before it and the site's navigation (a navbar or links) inside it.
- u-shell-layout: the page-width wrapper (max 1320px, side gutters) that holds the page's columns. u-shell-main: the <main id="main"> inside it, with vertical padding. Give <main> the id the skip link targets.
- Keep exactly one <header> landmark for the site and one <main> per page.

## Recipe: Site header and main

```html
<a class="u-skip" href="#main">Skip to content</a>
<header class="u-shell-header">
  <a href="/">Draftline</a>
  <div class="u-shell-header__actions">
    <a class="u-button" href="/contact">Contact</a>
  </div>
</header>
<div class="u-shell-layout">
  <main id="main" class="u-shell-main u-stack">
    <h1 class="u-page-title">Welcome<span class="u-dot" aria-hidden="true"></span></h1>
    <p>Page content.</p>
  </main>
</div>
```
