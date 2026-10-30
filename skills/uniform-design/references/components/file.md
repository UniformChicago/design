# Document selection (file)

> Inspect a locally selected document before application upload.

Component. Maturity: preview. Introduced: 1.0.0. Module: core.

## Use when

A person attaches documents or photos.

## States

- empty
- selected
- invalid
- disabled

## Requirements

- This controller validates metadata only, never file contents.
- Applications must validate and authorize files on the server.
- Announce selection and errors.

## Customization

- Label
- Help

## Dependencies

- design.css
- behaviors/core.js
- behaviors/file.js
- UniformInteractions.mount(document)

## Limitations

- The controller checks only the first selected file, and accepts only PDF files of at most 5 MB; the browser-declared type is not proof of contents.
- It never uploads or reads file contents; the server must validate and authorize every file.
- No screen-reader (VoiceOver, NVDA) or real-device pass is recorded yet.

## Classes

- `u-field`
- `u-file-row`

## Markup

```html
<div class="u-field">
  <label for="example-file">Pre-approval letter (PDF)</label>
  <input
    id="example-file"
    type="file"
    accept="application/pdf,.pdf"
    data-u-file
    aria-describedby="example-file-status"
  />
  <span id="example-file-status" role="status" class="u-file-row" data-u-state="needed"
    >No file selected.</span
  >
</div>
```
