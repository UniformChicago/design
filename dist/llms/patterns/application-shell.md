# Application Shell (application-shell)

> Standard layout framework for Uniform web applications, including responsive navigation and workspace areas.

Pattern. Maturity: preview. Introduced: 1.0.0. Module: app.

## Use when

You build a signed-in app with a menu and a working area, such as the agent portal.

## Use instead

- `site-shell` when you build a public, reading-style site with a header and no side menu.
- `layout` when you arrange content inside a page that already has its frame.

## Where it lives

The agent portal: a side menu with Listings, Showings, Leads and Documents, and a work area that holds whichever screen is open. On a phone the menu folds into one button.

## What it balances

- People work in the app for hours, so the menu must stay put while the work area changes.
- A phone has no room for a side menu, so it must fold away without losing any destination.
- Light and dark brand marks both have to be present or the logo disappears in one mode.

## Contains

`navigation`, `icon`

## When not to use it

- For a public site that people read and leave: use the site shell.
- For a single task page with no menu, such as a short buyer form: a focused flow needs no frame.
- Nested inside another app frame: one shell per page.

## Components

- `button`

## States

- initial

## Requirements

- Always use u-app as the top-level container.
- Mobile navigation uses a <details> element for the collapsible menu.
- Include both light and dark theme brand marks.

## Customization

- Content
- Navigation links

## Dependencies

- design.css

## Limitations

- Theme toggle requires client-side JavaScript (e.g. theme.js) for logic.

## Classes

- `u-app`
- `u-app__nav`
- `u-app__brand`
- `u-app__brand-dark`
- `u-app__brand-light`
- `u-nav`
- `u-app__desktop-nav`
- `u-app__mobile-nav`
- `u-sr`
- `u-app__utility`
- `u-app__utility-label`
- `u-icon-button`
- `u-workspace`
- `u-page-header`
- `u-page-title`
- `u-dot`
- `u-stack`

## Markup

```html
<div class="u-app">
  <aside class="u-app__nav" aria-label="Workflows">
    <a class="u-app__brand" href="#" aria-label="Uniform Design">
      <img
        class="u-app__brand-dark"
        src="../dist/svg/uniform-wordmark-on-dark.svg"
        width="136"
        height="30"
        alt="Uniform"
      />
      <img
        class="u-app__brand-light"
        src="../dist/svg/uniform-wordmark-color.svg"
        width="136"
        height="30"
        alt="Uniform"
      />
    </a>
    <nav class="u-nav u-app__desktop-nav" aria-label="Application navigation">
      <a href="#" aria-current="page"><span>Dashboard</span></a>
      <a href="#"><span>Listings</span></a>
    </nav>
    <details class="u-app__mobile-nav">
      <summary aria-label="Menu">
        <svg
          viewBox="0 0 24 24"
          width="20"
          height="20"
          fill="none"
          stroke="currentColor"
          stroke-width="1.5"
          aria-hidden="true"
        >
          <path d="M4 6h16M4 12h16M4 18h16" />
        </svg>
        <span class="u-sr">Menu</span>
      </summary>
      <nav class="u-nav" aria-label="Mobile navigation">
        <a href="#" aria-current="page"><span>Dashboard</span></a>
        <a href="#"><span>Listings</span></a>
      </nav>
    </details>
    <div class="u-app__utility">
      <span class="u-app__utility-label">Appearance</span>
      <button type="button" class="u-icon-button" aria-label="Switch theme">
        <svg
          viewBox="0 0 24 24"
          width="20"
          height="20"
          fill="none"
          stroke="currentColor"
          stroke-width="1.5"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" />
        </svg>
      </button>
    </div>
  </aside>
  <main class="u-workspace">
    <header class="u-page-header">
      <div>
        <h1 class="u-page-title">Dashboard<span class="u-dot" aria-hidden="true"></span></h1>
      </div>
    </header>
    <div class="u-stack">
      <p>Workspace content goes here.</p>
    </div>
  </main>
</div>
```
