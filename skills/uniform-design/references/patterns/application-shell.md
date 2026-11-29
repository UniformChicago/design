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

## Example markup

Read `dist/catalog/application-shell.markup.html` from the same installed kit, or request `get_pattern` with `{ id: "application-shell", detail: "full" }`. Load the example only when implementing this entry.
