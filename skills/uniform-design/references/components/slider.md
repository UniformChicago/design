# Slider (slider)

> Choose a value in a range with a native range input, with a 44px hit area on touch screens.

Component. Maturity: preview. Introduced: 1.0.0. Module: widgets.

## Use when

An approximate value on a scale is enough.

## Use instead

- `field` when the exact value matters.

## Used inside

`calculator`

## States

- default
- hover
- pressed
- focus
- disabled
- right-to-left

## Requirements

- Use a native input type=range inside a labelled u-field.
- Show the chosen value as text next to the control when it matters, and keep it equal to the input's value.
- For a price range use two whole-number fields under one legend (the field entry's price-range recipe), not two sliders: a native range input has one thumb and gives no way to type an exact price.

## Customization

- Range limits
- Step
- --u-slider-progress (set by the script)

## Dependencies

- design.css
- widgets.css
- behaviors/core.js
- behaviors/slider.js
- UniformInteractions.mount(document)

## Limitations

- The filled track needs interactions.js; without it the track shows a neutral fill.
- No screen-reader (VoiceOver, NVDA) or real-device pass is recorded yet.

## Classes

- `u-field`
- `u-slider`

## Markup

```html
<div class="u-field">
  <label for="slider-demo">Estimated amount</label>
  <input type="range" id="slider-demo" class="u-slider" min="0" max="100" value="50" />
</div>
<div class="u-field">
  <label for="slider-disabled">Down payment (locked)</label>
  <input type="range" id="slider-disabled" class="u-slider" min="0" max="100" value="20" disabled />
</div>
```
