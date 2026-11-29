# Actions and form controls

Buttons, the segmented control, fields, select, checkbox and radio, switch, slider, dates, file selection, the search field and the combobox. Every one is the native element, styled; the scripts in `interactions.js` only add what HTML cannot do (the error summary, combobox suggestions, the search clear button, linked date ranges, the slider fill). Each works without JavaScript.

Markup for each lives in the catalog (`dist/catalog.json`, the `markup` of each entry) and in `site/examples/`. Each entry also carries `weight`: the measured gzip bytes of its own CSS and behavior code, as shipped.

## Load

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@uniformchicago/design/dist/design.css" />
<!-- Only for sliders: -->
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@uniformchicago/design/dist/widgets.css" />
<!-- Only for validation, the combobox, the search clear button, date ranges and the slider fill: -->
<script src="https://cdn.jsdelivr.net/npm/@uniformchicago/design/dist/strings.js"></script>
<script src="https://cdn.jsdelivr.net/npm/@uniformchicago/design/dist/format.js"></script>
<script src="https://cdn.jsdelivr.net/npm/@uniformchicago/design/dist/interactions.js"></script>
<script>
  addEventListener("DOMContentLoaded", () => UniformInteractions.mount(document));
</script>
```

Pin a version and add Subresource Integrity from `dist/cdn.json`. Icons (`u-icon`) come from `icons.svg`, which must be served from your own origin (see [icons](icons.md)).

## Components

| Component          | Classes                                                               | Script                   | Notes                                                                                                                                                                                                                                                    |
| ------------------ | --------------------------------------------------------------------- | ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Button             | `u-button`, `--quiet`, `--danger`                                     | no                       | Busy: `aria-busy="true"` and `aria-disabled="true"`, never `disabled`, with a nearby `role="status"` line.                                                                                                                                               |
| Icon button        | `u-icon-button`, `--overlay`                                          | no                       | `aria-label` on the button, `aria-hidden` on the icon. 44px square.                                                                                                                                                                                      |
| Segmented control  | `u-segmented`, `__track`, `__option`, `__input`, `__label`, `--block` | no                       | A fieldset of native radios: Tab enters at the choice, arrow keys move and select.                                                                                                                                                                       |
| Field              | `u-field`, `u-field__error`, `u-error-summary`                        | for validation           | See [validation](#validation).                                                                                                                                                                                                                           |
| Select             | `u-select` in `u-field`                                               | no                       | The styled picker uses `appearance: base-select` inside `@supports`; other browsers show the native menu.                                                                                                                                                |
| Checkbox and radio | `u-choice`, `u-choice-group`, `--stack`, `u-choice__hint`             | no                       | The native control inside its label; groups are fieldsets with a legend.                                                                                                                                                                                 |
| Switch             | `u-switch`, `__input`, `__track`                                      | no                       | `<input type="checkbox" role="switch">`: toggles and submits without script. Use it only for settings that apply at once.                                                                                                                                |
| Slider             | `u-slider`                                                            | for the filled track     | A native range input; 44px hit area on a coarse pointer.                                                                                                                                                                                                 |
| Date and range     | `u-date-range`, `__fields`                                            | for linked min and max   | Native date inputs. A range sits side by side from 26rem of container width. Linked limits only tighten the author's `min` and `max`. Safari on iOS shows today's date in an empty date input; that is the native control, and the value is still empty. |
| File selection     | `data-u-file` on a file input                                         | yes                      | Checks metadata only; the server validates every file.                                                                                                                                                                                                   |
| Search field       | `u-search`, `__icon`, `__input`, `__clear`                            | for the clear button     | Legible on `u-glass` (frosted or clear) over photos and maps.                                                                                                                                                                                            |
| Combobox           | `u-combobox` with `data-u-combobox`                                   | yes; datalist without it | See [combobox](#combobox).                                                                                                                                                                                                                               |

Every control keeps a 44px target on a coarse pointer at both densities (`data-u-density="compact"` included), shows its focus ring, has a visible state in forced colors, and mirrors in right-to-left text.

## Validation

Mark a one-page form `data-u-validate`. The script follows the GOV.UK pattern:

- It adds `novalidate` when it mounts. Never put `novalidate` in the markup: without the script the browser's own validation runs, and the server validates again and re-renders the form with a `u-error-summary` at its top (`data-u-error-summary`, a heading and a list of links to the fields). The script focuses a summary the server rendered.
- On a submit with errors the summary always shows, even for one error, and takes focus; the page title gets the `validation.title` prefix ("Error: …").
- After that first submit an error clears as soon as its field is valid, while the user types; a new error is added only when the field is left or changed.
- Error text is never a live region. Each field's error element (`u-field__error`, id `<field id>-error`, `hidden` in the markup) holds the authored message; the script names it in the field's `aria-describedby` only while it shows, and prefixes a visually hidden "Error:".
- Numeric fields: whole amounts are `type="text" inputmode="numeric" data-u-number="whole"`, rates `inputmode="decimal" data-u-number="rate"`. With `format.js` loaded the value is parsed in the page locale (`lang`): text that could mean two numbers ("450.000" on an English page) is flagged and asked about, and the text the user typed is never rewritten. Without `format.js` these fields get only the browser's own checks; debug mode (`?u-debug`) reports that.
- Double submits: a valid submit dispatches `uniform:submit` with `detail.key` and `detail.waitUntil(promise)` (`detail.wait` is its deprecated name). Call `waitUntil()` to send the form yourself; the submit button is busy (`aria-busy`, `aria-disabled`, focus kept, repeat submits ignored) and the form's `role="status"` element shows the button's `data-u-busy` text until the promise settles. A rejection shows `validation.failed` and dispatches `uniform:submit-error`. Without `waitUntil()` the browser submits, and the form stays busy until the page is left, so a second press never sends a second request; coming back through the back-forward cache releases it. A form whose submit does not leave the page (a download, a 204 response) must call `waitUntil()` with a promise that settles when it is done. A hidden input marked `data-u-attempt-key` is filled with an idempotency key and rotated after each success, so a retry of the same attempt carries the same key.

A multi-step form (`data-u-stepper`) validates one step at a time through the validation part, so a failed step shows the same error summary, title prefix and focus move as a one-page form, and the last step fires `uniform:submit` with `detail.waitUntil()`. `data-u-validate` is optional there. Give the form `method="post"`: lead data never belongs in a URL.

## Combobox

```html
<form class="u-combobox" data-u-combobox action="/search">
  <label for="area">Area or address</label>
  <div class="u-search">
    <input class="u-search__input" id="area" name="area" type="search" list="area-list" autocomplete="off" />
    <button class="u-button" type="submit">Search</button>
  </div>
  <input type="hidden" name="area-id" data-u-combobox-value />
  <datalist id="area-list"><option value="Lincoln Park">Neighborhood</option></datalist>
</form>
```

- Without the script it is a datalist input that submits.
- With it, focus never leaves the input: Down and Up move `aria-activedescendant` through the suggestions (Alt+Down opens without moving), Enter picks, Escape closes or else empties the field, Tab closes. A pick dispatches `uniform:combobox-select` with `{ value, label }` and fills `data-u-combobox-value`.
- Suggestions come from the datalist (up to ten, matched ignoring case and accents), or from your search:

```js
document.addEventListener("uniform:combobox-search", (event) => {
  const { query, signal, respond } = event.detail;
  respond(
    fetch(`/api/areas?q=${encodeURIComponent(query)}`, { signal }).then((r) => r.json()), // [{ value, label, detail }]
  );
});
```

- A request waits for typing to pause (250 ms); the loading line appears only when a reply takes longer than 400 ms; a reply to an older query is dropped and its request aborted. No matches, a failed request and being offline each show a line in the popup, and every result is announced through a `role="status"` line. `respond()` hands back the results, not completion, so it is not the `waitUntil()` hook of the other async events; a new input, Escape and dispose abort the request, and a late reply is dropped. See [async events](async-events.md).

## Strings

The scripts' words are in the string catalog (`validation.*`, `combobox.*`, `file.*`; see [languages](i18n.md)). Labels, hints, error messages and button text are your markup.

## Not yet verified

No VoiceOver, NVDA or real-device pass is recorded for these components; their catalog maturity stays `preview` until one is.
