# Document selection (file)

> Inspect a locally selected document before application upload.

Component. Maturity: preview. Introduced: 1.0.0. Module: core.

## Use when

People choose a file from their device and you check its name, type and size before it is sent.

## Use instead

- `field` when the answer is typed text, not a document.
- `button` when your page starts an upload or an action and does not read a chosen file.

## Where it lives

Uploading a signed document, a proof of funds or a photo to an offer or a profile.

## What it balances

- Early checks save time, but only the server can truly trust a file.
- Errors need to be announced, not only shown.
- Files are large, so the page must not read them.

## Contains

`field`

## When not to use it

- As the only check: the server must validate and authorize the file.
- For checking a file's contents: the controller reads only its name, declared type and size; the server must verify the file.
- For uploading many files: it checks only the first one.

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

- The controller checks only the first selected file. It takes the types the input's accept attribute names (extensions, MIME types, wildcards such as image/*) up to data-u-max-bytes; without them, a PDF of at most 5 MiB. The browser-declared type is not proof of contents.
- It never uploads or reads file contents; the server must validate and authorize every file.
- No screen-reader (VoiceOver, NVDA) or real-device pass is recorded yet.

## Classes

- `u-field`
- `u-file-row`
- `u-button`
- `u-button--quiet`

## Markup

```html
<form>
  <div class="u-field">
    <label for="example-file">Pre-approval letter (PDF)</label>
    <input
      id="example-file"
      type="file"
      accept="application/pdf,.pdf"
      data-u-file
      aria-describedby="example-file-status"
    />
    <span id="example-file-status" role="status" class="u-file-row" data-u-state="needed">No file selected.</span>
  </div>
  <button class="u-button u-button--quiet" type="reset">Clear selection</button>
</form>
```
