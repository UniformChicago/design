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

## Markup

```html
<div class="u-gallery" data-u-viewer="photo-viewer" role="group" aria-label="Photos of the sample house">
  <div class="u-gallery__photos">
    <figure>
      <a class="u-gallery__open" href="/design/gallery/img/house_exterior.jpg"
        ><img
          src="/design/gallery/img/house_exterior.jpg"
          alt="Front of a modern house at dusk"
          width="800"
          height="446"
          fetchpriority="high"
      /></a>
      <figcaption>Exterior</figcaption>
    </figure>
    <figure>
      <a class="u-gallery__open" href="/design/gallery/img/modern_interior.jpg"
        ><img
          src="/design/gallery/img/modern_interior.jpg"
          alt="Living room with tall windows"
          width="800"
          height="446"
          loading="lazy"
      /></a>
      <figcaption>Living room</figcaption>
    </figure>
    <figure>
      <a class="u-gallery__open" href="/design/gallery/img/outdoor_space.jpg"
        ><img
          src="/design/gallery/img/outdoor_space.jpg"
          alt="Covered patio beside a lawn"
          width="800"
          height="446"
          loading="lazy"
      /></a>
      <figcaption>Outdoor space</figcaption>
    </figure>
  </div>
  <a class="u-button u-button--quiet u-gallery__all" href="#gallery-rooms">All 4 photos</a>
</div>
<div class="u-gallery u-gallery--rooms" id="gallery-rooms" data-u-viewer="photo-viewer">
  <nav aria-label="Rooms">
    <ul class="u-gallery__rooms">
      <li>
        <a href="#room-exterior">Exterior <span class="u-gallery__count">2</span></a>
      </li>
      <li>
        <a href="#room-living">Living room <span class="u-gallery__count">1</span></a>
      </li>
      <li>
        <a href="#room-outdoor">Outdoor space <span class="u-gallery__count">1</span></a>
      </li>
    </ul>
  </nav>
  <div class="u-gallery__group" id="room-exterior" role="group" aria-labelledby="room-exterior-name">
    <h3 class="u-gallery__heading">
      <span id="room-exterior-name">Exterior</span> <span class="u-gallery__count">2 photos</span>
    </h3>
    <div class="u-gallery__photos">
      <figure>
        <a class="u-gallery__open" href="/design/gallery/img/house_exterior.jpg"
          ><img
            src="/design/gallery/img/house_exterior.jpg"
            alt="Front of a modern house at dusk"
            width="800"
            height="446"
            loading="lazy"
        /></a>
        <figcaption>Front</figcaption>
      </figure>
      <figure>
        <a class="u-gallery__open" href="/design/gallery/img/apartment_exterior.jpg"
          ><img
            src="/design/gallery/img/apartment_exterior.jpg"
            alt="Side of the house with balconies"
            width="800"
            height="446"
            loading="lazy"
        /></a>
        <figcaption>Side</figcaption>
      </figure>
    </div>
  </div>
  <div class="u-gallery__group" id="room-living" role="group" aria-labelledby="room-living-name">
    <h3 class="u-gallery__heading">
      <span id="room-living-name">Living room</span> <span class="u-gallery__count">1 photo</span>
    </h3>
    <div class="u-gallery__photos">
      <figure>
        <a class="u-gallery__open" href="/design/gallery/img/modern_interior.jpg"
          ><img
            src="/design/gallery/img/modern_interior.jpg"
            alt="Living room with tall windows"
            width="800"
            height="446"
            loading="lazy"
        /></a>
        <figcaption>Toward the garden</figcaption>
      </figure>
    </div>
  </div>
  <div class="u-gallery__group" id="room-outdoor" role="group" aria-labelledby="room-outdoor-name">
    <h3 class="u-gallery__heading">
      <span id="room-outdoor-name">Outdoor space</span> <span class="u-gallery__count">1 photo</span>
    </h3>
    <div class="u-gallery__photos">
      <figure>
        <a class="u-gallery__open" href="/design/gallery/img/outdoor_space.jpg"
          ><img
            src="/design/gallery/img/outdoor_space.jpg"
            alt="Covered patio beside a lawn"
            width="800"
            height="446"
            loading="lazy"
        /></a>
        <figcaption>Patio</figcaption>
      </figure>
    </div>
  </div>
</div>
<p class="u-hint">AI-generated sample photos of a fictional property.</p>
<dialog id="photo-viewer" class="u-viewer" aria-label="Photos">
  <div class="u-viewer__content">
    <button
      type="button"
      data-u-dialog-close
      class="u-icon-button u-icon-button--overlay u-viewer__close"
      aria-label="Close photos"
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
        <path d="M18 6L6 18M6 6l12 12" />
      </svg>
    </button>
    <button
      type="button"
      class="u-icon-button u-icon-button--overlay u-viewer__nav u-viewer__nav--prev"
      aria-label="Previous photo"
      hidden
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
        <path d="M15 18l-6-6 6-6" />
      </svg>
    </button>
    <img
      src="/design/gallery/img/modern_interior.jpg"
      alt="Living room with tall windows"
      width="800"
      height="446"
    />
    <button
      type="button"
      class="u-icon-button u-icon-button--overlay u-viewer__nav u-viewer__nav--next"
      aria-label="Next photo"
      hidden
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
        <path d="M9 18l6-6-6-6" />
      </svg>
    </button>
    <div class="u-viewer__caption">Living room · AI-generated sample photo</div>
  </div>
</dialog>
```
