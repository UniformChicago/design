# Slider (slider)

> Choose a value in a range with a native range input.

Component. Maturity: preview. Introduced: 1.0.0. Module: widgets.

## States

- default
- focus
- disabled

## Requirements

- Use a native input type=range inside a labelled u-field.
- Show the chosen value as text next to the control when it matters.

## Customization

- Range limits
- Step

## Dependencies

- design.css
- widgets.css
- interactions.js
- UniformInteractions.mount(document)

## Limitations

- The filled track needs interactions.js; without it the track shows a neutral fill.

## Classes

- `u-field`
- `u-slider`

## Markup

```html
<div class="u-field">
  <label for="slider-demo">Estimated amount</label>
  <input type="range" id="slider-demo" class="u-slider" min="0" max="100" value="50" />
</div>
```
