# Carousel (carousel)

> Show photos one at a time on horizontal scroll snap, as the photo strip of a listing card or a full carousel with previous and next buttons and a count.

Component. Maturity: preview. Introduced: 1.0.0. Module: site.

## Use when

You show a few photos one at a time in a small space and people swipe or step through them.

## Use instead

- `gallery` when the photos should be seen together, with a lead photo and the rest in a grid.
- `viewer` when one photo should fill the screen with zoom and a count.
- `card` when the photos are only the cover of a listing in a list.

## Where it lives

The photo strip on a listing card in search results, and the photo reel at the top of a listing page.

## What it balances

- Swiping is quick, but nothing says how many photos there are unless a count is shown.
- Photos should be large, yet the next one must hint that it is there.
- Buttons help mouse and keyboard users, but clutter a small card.

## Used inside

`property`

## When not to use it

- For a full set of photos grouped by room: use a gallery.
- For content that is not photos: use tabs or a list, since a carousel hides the rest.
- For anything that must be read: do not hide it in a slide.

## States

- first
- middle
- last
- single photo
- failed photo
- right to left

## Requirements

- The plain form is a figure.u-carousel with the images directly inside it, for a listing card.
- The full form is a section.u-carousel marked data-u-carousel with an aria-label, a focusable u-carousel__track (tabindex=0) of u-carousel__slide figures, previous and next buttons with aria-labels and hidden, and an empty hidden u-carousel__count. Without script the track swipes and scrolls with the arrow keys and the buttons stay hidden.
- The script shows the buttons and the count ("2 of 5", a polite live region), names each slide figure by its place, mirrors the arrow keys in right-to-left text and adds Home and End. A button at either end is aria-disabled and keeps focus.
- Add data-u-viewer="<dialog id>" and wrap each img in a link (u-carousel__open) to open the photos full screen.

## Customization

- --u-carousel-ratio
- Strings: carousel.slide, gallery.error

## Dependencies

- design.css
- widgets.css (for the viewer)
- behaviors/core.js
- behaviors/carousel.js
- behaviors/gallery.js (for failed photos)
- behaviors/viewer.js (to open photos full screen)
- UniformInteractions.mount(document)

## Limitations

- It never advances by itself.
- No screen-reader (VoiceOver, NVDA) or real-device pass is recorded yet.

## Classes

- `u-carousel`
- `u-carousel__track`
- `u-carousel__slide`
- `u-carousel__open`
- `u-icon-button`
- `u-icon-button--overlay`
- `u-carousel__nav`
- `u-carousel__nav--prev`
- `u-carousel__nav--next`
- `u-carousel__count`

## Markup

```html
<section
  class="u-carousel"
  data-u-carousel
  data-u-viewer="photo-viewer"
  aria-label="Photos of the sample house"
>
  <div class="u-carousel__track" tabindex="0">
    <figure class="u-carousel__slide">
      <a class="u-carousel__open" href="/design/gallery/img/house_exterior.jpg"
        ><img
          src="/design/gallery/img/house_exterior.jpg"
          alt="Front of a modern house at dusk"
          width="800"
          height="446"
      /></a>
      <figcaption>Exterior</figcaption>
    </figure>
    <figure class="u-carousel__slide">
      <a class="u-carousel__open" href="/design/gallery/img/modern_interior.jpg"
        ><img
          src="/design/gallery/img/modern_interior.jpg"
          alt="Living room with tall windows"
          width="800"
          height="446"
          loading="lazy"
      /></a>
      <figcaption>Living room</figcaption>
    </figure>
    <figure class="u-carousel__slide">
      <a class="u-carousel__open" href="/design/gallery/img/outdoor_space.jpg"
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
  <button
    type="button"
    class="u-icon-button u-icon-button--overlay u-carousel__nav u-carousel__nav--prev"
    aria-label="Previous photo"
    hidden
  >
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
      <path d="M15 18l-6-6 6-6" />
    </svg>
  </button>
  <button
    type="button"
    class="u-icon-button u-icon-button--overlay u-carousel__nav u-carousel__nav--next"
    aria-label="Next photo"
    hidden
  >
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
      <path d="M9 18l6-6-6-6" />
    </svg>
  </button>
  <p class="u-carousel__count" hidden></p>
</section>
```
