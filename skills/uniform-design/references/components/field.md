# Fields (field)

> Collect a labeled value with help and error feedback.

Component. Maturity: preview. Introduced: 1.0.0. Module: core.

## States

- default
- required
- invalid
- disabled
- readonly

## Requirements

- Associate a visible label with each control.
- Link help and error text through aria-describedby.
- Use aria-invalid=true only for an actual error.

## Customization

- Label
- Help text
- Input type
- Validation message

## Dependencies

- design.css

## Limitations

- The kit styles invalid state and error text but does not validate values; validation is native or application code.
- Outside the multi-step form, focus is not moved to the first invalid field.

## Classes

- `u-field`
- `u-select`
- `u-hint`

## Markup

```html
<div class="u-field">
  <label for="ex-deal">Transaction</label>
  <input id="ex-deal" type="text" placeholder="e.g. 100 Example St" />
</div>
<div class="u-field">
  <label for="ex-category">Category</label>
  <span class="u-select">
    <select id="ex-category" aria-describedby="ex-category-hint">
      <option>agreement</option>
      <option>disclosure</option>
    </select>
  </span>
  <span class="u-hint" id="ex-category-hint">Uploads stay in your inbox until finalized.</span>
</div>
<div class="u-field">
  <label for="ex-file">File</label>
  <input id="ex-file" type="file" />
</div>
```
