# Fields (field)

> Collect a labeled value with hint and error text, and validate a form the GOV.UK way: an error summary on submit, errors that clear as they are fixed.

Component. Maturity: preview. Introduced: 1.0.0. Module: core.

## Use when

You ask a person for one labeled value, such as a name, an email address, a budget or an offer price.

## Use instead

- `select` when the answer is one choice from a longer fixed list.
- `choice` when the answer is one of a few options, or several can be ticked.
- `search` when the person is looking something up, not filling in a record.
- `slider` when an approximate value on a scale is enough.

## Where it lives

Tour requests, contact forms, offer and intake forms, price-range filters and the loan inputs on a payment calculator.

## What it balances

- A visible label and hint help the person get it right, but long forms must stay short to look at.
- Errors should appear when they can be fixed, not while someone is still typing.
- People type prices and phone numbers in many ways, and the field must accept the honest ones.

## Used inside

`calculator`, `component-states`, `date`, `file`, `layout`, `map-list`, `multi-step-intake`, `property-detail`, `searchable-collection`

## When not to use it

- When a short list of options exists: pick from it instead of typing.
- For a placeholder used as the only label: the label disappears as soon as someone types.
- For secrets the page does not need to ask for, such as a full card number on a tour request.

## States

- default
- required
- invalid
- disabled
- readonly
- error summary
- busy submit
- long label

## Requirements

- Associate a visible label with each control.
- Link hint text through aria-describedby. Give each field an error element (u-field__error, id <field id>-error, hidden) holding its message; name it in aria-describedby only while it shows.
- Use aria-invalid=true only for an actual error.
- Mark a one-page form data-u-validate and call UniformInteractions.mount(document). The script adds novalidate (never put it in the markup), shows and focuses the error summary on a submit with errors, prefixes the page title, clears each error live once fixed and adds new ones only on blur or change. Error text is never a live region.
- Without JavaScript the browser validates natively; validate again on the server and re-render the form with a u-error-summary (data-u-error-summary) at the top, which the script focuses on load.
- Whole-dollar fields: type=text inputmode=numeric data-u-number="whole"; rates: inputmode=decimal data-u-number="rate". Load format.js: the value is parsed in the page locale, ambiguous text is flagged and the field's text is never rewritten.
- uniform:submit carries detail.waitUntil(promise) and detail.key; call waitUntil() to submit in script and keep the button busy (aria-busy and aria-disabled, repeat submits ignored, nothing dispatched). detail.wait is the deprecated name for the same hook. Nothing a user does cancels a pending submit; dispose releases the button and ignores the late result. A rejection releases the button, shows validation.failed and fires uniform:submit-error, keeping the key. A hidden input marked data-u-attempt-key is filled with an idempotency key and rotated after each success.
- Price range: one fieldset with a shared legend and two whole-number fields (type=text inputmode=numeric data-u-number="whole"), minimum then maximum, each with its own visible label. The kit has no range-slider pair; use this for price filters, and load format.js. See the price-range recipe.
- A form marked data-u-validate writes its busy and failure messages to its own status: the [role=status] in .u-form-footer, else the first [role=status] that no .u-field or .u-file-row owns. Put the form's status in its footer.
- u-field__control arranges a native input and u-field__affix outside its border. Hide decorative symbols from assistive technology; name units in the label or hint.
- u-field__header wraps a label and optional accessory. Keep needed hints visible with errors.

## Customization

- Label, hint and error text
- Input type and inputmode
- data-u-busy on the submit button: the status text while sending
- Strings: validation.*

## Dependencies

- design.css
- behaviors/core.js (forms with data-u-validate)
- behaviors/validation.js (forms with data-u-validate)
- format.js (fields with data-u-number)

## Limitations

- Validation reads the browser's constraint validation and the number parser; rules beyond those (cross-field checks, server lookups) are application code that calls setCustomValidity.
- A multi-step form (data-u-stepper) validates one step at a time through the validation part: the same error summary, title prefix and focus move as a one-page form.
- No screen-reader (VoiceOver, NVDA) or real-device pass is recorded yet.

## Classes

- `u-field`
- `u-field__error`
- `u-hint`
- `u-select`
- `u-choice`
- `u-form-footer`
- `u-button`

## Example markup

Read `dist/catalog/field.markup.html` from the same installed kit, or request `get_component` with `{ id: "field", detail: "full" }`. Load the example only when implementing this entry.
