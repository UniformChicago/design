# Photo viewer (viewer)

> Full-screen photo viewer in a native modal dialog.

Component. Maturity: preview. Introduced: 1.0.0. Module: widgets.

## States

- closed
- open

## Requirements

- Use a native dialog opened with data-u-dialog-open.
- Keep a visible close control and a caption for each photo.
- On phones the viewer is a sheet on CSS scroll snap with a visible grab handle and close control: the browser's own scroll physics drag, reverse and spring it back, and the script only opens, closes and places it. Photos keep the system long-press save and share menu.

## Customization

- Photos
- Captions

## Dependencies

- design.css
- widgets.css
- behaviors/core.js
- behaviors/viewer.js
- UniformInteractions.mount(document)

## Limitations

- Dismissing past the snap threshold closes the dialog with a short exit animation; real-device feel (momentum, rubber-banding) is verified by hand.

## Classes

- `u-button`
- `u-viewer`
- `u-viewer__content`
- `u-viewer__close`
- `u-viewer__caption`

## Markup

```html
<button type="button" class="u-button" data-u-dialog-open="photo-viewer" hidden>Open photos</button>
<dialog id="photo-viewer" class="u-viewer" aria-label="Photos">
  <div class="u-viewer__content">
    <button type="button" data-u-dialog-close class="u-viewer__close" aria-label="Close">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
        <path d="M18 6L6 18M6 6l12 12" />
      </svg>
    </button>
    <img
      src="/design/gallery/img/modern_interior.jpg"
      alt="Living room with large windows"
      width="640"
      height="400"
    />
    <div class="u-viewer__caption">Living room · AI-generated sample photo</div>
  </div>
</dialog>
```
