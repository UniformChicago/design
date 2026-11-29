# Tour embed (tour)

> Embed a 3D tour or walkthrough behind a poster, so nothing from the tour's site loads until the person asks.

Component. Maturity: preview. Introduced: 1.0.0. Module: site.

## Use when

You embed a 3D tour or walkthrough from another site and want nothing loaded until asked.

## Use instead

- `gallery` when the photos are your own stills.
- `carousel` when people swipe through a few photos.
- `viewer` when people open photos full screen.

## Where it lives

A listing page's walkthrough, shown behind a poster photo with a note on where it comes from.

## What it balances

- The poster keeps the page fast and private, but the tour needs one more tap.
- The tour comes from another site, so your policy must allow it.
- A slow tour must say so, because the page cannot see its errors.

## Used inside

`property-detail`

## When not to use it

- For your own photos: use a gallery.
- For a video you host.
- When the tour's site cannot be named in your security policy.

## States

- poster
- loading
- loaded
- slow
- offline
- no script (link)

## Requirements

- A figure.u-tour holds a u-tour__frame with your own poster image (u-tour__poster, alt="" when the link names it) and a link, u-tour__load, to the tour's own page, marked data-u-tour="<embed URL>" and data-u-tour-title naming the frame. Without script the link opens the tour's page.
- With the script a plain click swaps in the iframe in the same box and moves focus into it; only http and https embed URLs load. A figcaption (u-tour__note) says where the tour comes from and keeps a plain link to it.
- Allow the tour's origin in your Content Security Policy: frame-src https://<tour host>. Nothing else is needed: the poster is your own, and the kit adds no script, style or connection of its own.

## Customization

- --u-tour-ratio
- Strings: tour.* (loading, offline, slow, title)

## Dependencies

- design.css
- behaviors/core.js
- behaviors/tour.js
- UniformInteractions.mount(document)

## Limitations

- A frame's load errors are not visible to the page, so a tour that fails shows tour.slow after 20 seconds instead of an error.
- No screen-reader (VoiceOver, NVDA) or real-device pass is recorded yet.

## Classes

- `u-tour`
- `u-tour__frame`
- `u-tour__poster`
- `u-tour__load`
- `u-tour__label`
- `u-tour__play`
- `u-tour__note`

## Example markup

Read `dist/catalog/tour.markup.html` from the same installed kit, or request `get_component` with `{ id: "tour", detail: "full" }`. Load the example only when implementing this entry.
