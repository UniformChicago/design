# Gallery (gallery)

> Show a listing's photos: a hero of the lead photo beside the next two, a swipeable strip in narrow containers, or every photo grouped by room, each opening full screen in the photo viewer.

Component. Maturity: preview. Introduced: 1.0.0. Module: site.

## Use when

You show the photos of one home together, with a lead photo, and let people open any of them full screen.

## Use instead

- `carousel` when the photos live in a small space and are stepped through one by one.
- `viewer` when one photo already chosen should fill the screen.
- `card` when the photo is only the cover of a listing tile.

## Where it lives

The photo area at the top of a listing page, grouped by room for a long listing.

## What it balances

- The lead photo sells the home, but people want to see all of them quickly.
- Many photos need grouping, or they become a wall.
- Photos load slowly, so space must be kept for them.

## Used inside

`property-detail`

## When not to use it

- For one photo in a list tile: use a card.
- For a handful of photos in a tight space: use a carousel.
- For a floor plan with points: use hotspots.

## States

- hero
- strip (narrow container)
- room groups
- loading
- failed photo
- long captions
- right to left

## Requirements

- Put each photo in a figure inside u-gallery__photos: a link (u-gallery__open) to the full-size file around an img with alt text, width and height, and an optional figcaption. Without script the link opens the file.
- Give each img width and height (or the box's --u-gallery-ratio) so nothing moves when it loads. Mark the lead photo of a page fetchpriority="high" and leave it eager; give the others loading="lazy". Add srcset and sizes to the thumbnails (sizes="(min-width: 48rem) 66vw, 100vw" for the hero's lead photo); the link points at the large file the viewer shows.
- Room groups: u-gallery--rooms holds one u-gallery__group per room, a div with role=group and aria-labelledby naming the room, so each room is announced as a group. An optional nav of jump links (u-gallery__rooms) leads to each group.
- Add data-u-viewer="<dialog id>" to open the photos in a u-viewer dialog on the same page, in order, with each room's name in the count.

## Customization

- --u-gallery-ratio
- u-gallery--rooms
- u-gallery__all (a link to every photo)
- Strings: gallery.error

## Dependencies

- design.css
- widgets.css (for the viewer)
- behaviors/core.js (for failed photos; to open photos full screen)
- behaviors/gallery.js (for failed photos)
- behaviors/viewer.js (to open photos full screen)
- UniformInteractions.mount(document)

## Limitations

- The hero layout is drawn for three photos; more take further rows. Use room groups for a full set.
- No screen-reader (VoiceOver, NVDA) or real-device pass is recorded yet.

## Classes

- `u-gallery`
- `u-gallery__photos`
- `u-gallery__open`
- `u-button`
- `u-button--quiet`
- `u-gallery__all`
- `u-gallery--rooms`
- `u-gallery__rooms`
- `u-gallery__count`
- `u-gallery__group`
- `u-gallery__heading`
- `u-hint`
- `u-viewer`
- `u-viewer__content`
- `u-icon-button`
- `u-icon-button--overlay`
- `u-viewer__close`
- `u-viewer__nav`
- `u-viewer__nav--prev`
- `u-viewer__nav--next`
- `u-viewer__caption`

## Example markup

Read `dist/catalog/gallery.markup.html` from the same installed kit, or request `get_component` with `{ id: "gallery", detail: "full" }`. Load the example only when implementing this entry.
