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

## Customization

- Label, hint and error text
- Input type and inputmode
- data-u-busy on the submit button: the status text while sending
- Strings: validation.*

## Dependencies

- design.css
- behaviors/core.js (forms marked data-u-validate)
- behaviors/validation.js (forms marked data-u-validate)
- format.js (fields marked data-u-number)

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

## Markup

```html
<form data-u-validate action="#forms">
  <input type="hidden" name="attempt" data-u-attempt-key />
  <div class="u-field">
    <label for="ex-deal">Transaction</label>
    <input id="ex-deal" name="deal" type="text" required placeholder="e.g. 412 Cedar Lane" />
    <span class="u-field__error" id="ex-deal-error" hidden>Enter the property address.</span>
  </div>
  <div class="u-field">
    <label for="ex-price">Offer price</label>
    <input
      id="ex-price"
      name="price"
      type="text"
      inputmode="numeric"
      data-u-number="whole"
      required
      aria-describedby="ex-price-hint"
    />
    <span class="u-hint" id="ex-price-hint">Whole dollars, such as 645,000.</span>
    <span class="u-field__error" id="ex-price-error" hidden>Enter the offer price.</span>
  </div>
  <div class="u-field">
    <label for="ex-rate">Interest rate (%)</label>
    <input id="ex-rate" name="rate" type="text" inputmode="decimal" data-u-number="rate" />
  </div>
  <div class="u-field">
    <label for="ex-category">Category</label>
    <span class="u-select">
      <select id="ex-category" name="category" aria-describedby="ex-category-hint">
        <option>agreement</option>
        <option>disclosure</option>
      </select>
    </span>
    <span class="u-hint" id="ex-category-hint">Uploads stay in your inbox until finalized.</span>
  </div>
  <div class="u-field">
    <label for="ex-notes">Notes</label>
    <textarea id="ex-notes" name="notes" rows="3"></textarea>
  </div>
  <label class="u-choice"
    ><input type="checkbox" name="terms" id="ex-terms" required /> I have read the disclosure</label
  >
  <span class="u-field__error" id="ex-terms-error" hidden>Confirm that you have read the disclosure.</span>
  <div class="u-form-footer">
    <span class="u-hint" role="status"></span>
    <button class="u-button" type="submit" data-u-busy="Sending your offer…">Send offer</button>
  </div>
</form>
```

## Recipe: A field showing its error

The default field keeps its error element hidden. A field in error sets aria-invalid="true", removes hidden from the error span and names it in aria-describedby after the hint.

```html
<div class="u-field">
  <label for="offer-price">Offer price</label>
  <input
    id="offer-price"
    name="price"
    type="text"
    inputmode="numeric"
    data-u-number="whole"
    aria-describedby="offer-price-hint"
  />
  <span class="u-hint" id="offer-price-hint">Whole dollars, such as 645,000.</span>
  <span class="u-field__error" id="offer-price-error" hidden>Enter the offer price.</span>
</div>
<div class="u-field">
  <label for="offer-price-2">Offer price</label>
  <input
    id="offer-price-2"
    name="price"
    type="text"
    inputmode="numeric"
    data-u-number="whole"
    aria-invalid="true"
    aria-describedby="offer-price-2-hint offer-price-2-error"
  />
  <span class="u-hint" id="offer-price-2-hint">Whole dollars, such as 645,000.</span>
  <span class="u-field__error" id="offer-price-2-error">Enter the offer price.</span>
</div>
```

## Recipe: Price range

Recommended price filter: two whole-number fields under one legend. It is two text inputs, not a slider pair, because people type exact prices and the number parser reads their locale.

```html
<fieldset class="u-stack">
  <legend>Price</legend>
  <div class="u-cluster">
    <div class="u-field">
      <label for="price-min">Minimum</label>
      <input id="price-min" name="price-min" type="text" inputmode="numeric" data-u-number="whole" />
    </div>
    <div class="u-field">
      <label for="price-max">Maximum</label>
      <input id="price-max" name="price-max" type="text" inputmode="numeric" data-u-number="whole" />
    </div>
  </div>
</fieldset>
```
