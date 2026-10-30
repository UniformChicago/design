# Photo viewer (viewer)

> Full-screen photo viewer in a native modal dialog: one photo at a time with a count on wider screens, a sheet of every photo grouped by room on phones.

Component. Maturity: preview. Introduced: 1.0.0. Module: widgets.

## Use when

People open a listing's photos full screen, one at a time or as a sheet on a phone.

## Use instead

- `gallery` when the photos are shown on the page and need no full-screen view.
- `carousel` when people swipe a few photos in place.
- `dialog` when the full-screen content is not photos.

## Where it lives

The photos of a listing opened from its gallery, grouped by room, with a count.

## What it balances

- Big photos sell the home, but they cover the page and need an easy way out.
- A swipe feels natural, and arrow keys and buttons must do the same.
- On a phone a list of every photo beats paging one at a time.

## Contains

`icon`, `button`

## Used inside

`property-detail`

## When not to use it

- For one small image: leave it on the page.
- For video or a tour: use the tour.
- For non-photo content: use a dialog.

## States

- closed
- open
- first
- last
- loading
- failed photo
- phone sheet
- dismissing
- right to left

## Requirements

- Use a native dialog.u-viewer with an aria-label, a u-viewer__content holding a close button (u-icon-button u-icon-button--overlay u-viewer__close), the photo img, previous and next buttons (u-icon-button u-icon-button--overlay u-viewer__nav--prev and --next, with aria-labels, hidden) and a u-viewer__caption.
- Open it from a gallery or carousel marked data-u-viewer="<dialog id>", whose photos are links to their full-size files, or call UniformInteractions.openViewer(dialog, photos, { index, opener }) with photos as { src, alt, caption, group, width, height }. A plain dialog can still be opened with data-u-dialog-open.
- Wider screens: previous and next, the arrow keys (mirrored in right-to-left text), Home and End, Escape, and a sideways finger drag that the photo follows (transform only). The count ("3 of 12", or "Kitchen, 3 of 12") is a status line in primary text on the frosted glass. Opened by a tap or click, focus goes to the dialog, so no ring shows on the close control; from the keyboard it goes to the close control. Closing returns focus to the photo that opened it.
- On phones the viewer is a sheet on CSS scroll snap with a grab handle centered in a bar at its top and the close control at the bar's end; the bar sticks while the photos scroll under it, so neither control ever sits on a photo. The browser's own scroll physics drag, reverse and spring it back, and the script only opens, places and closes it: it opens with the chosen photo just under the bar (under its room's heading when it is the room's first), adding room after the last photo when needed. Each room is a labelled group. Photos keep the system long-press save and share menu.

## Customization

- Photos
- Captions
- Strings: viewer.count, viewer.countGroup, viewer.caption, viewer.error

## Dependencies

- design.css
- widgets.css
- behaviors/core.js
- behaviors/viewer.js
- UniformInteractions.mount(document)

## Limitations

- Dismissing past the snap threshold closes the dialog with a short exit animation; real-device feel (momentum, rubber-banding) is verified by hand.
- No screen-reader (VoiceOver, NVDA) or real-device pass is recorded yet.

## Classes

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
