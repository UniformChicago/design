# Slider (slider)

> Choose a value in a range with a native range input, with a 44px hit area on touch screens.

Component. Maturity: preview. Introduced: 1.0.0. Module: widgets.

## Use when

People choose one value along a range and an approximate value is good enough.

## Use instead

- `field` when people must type an exact number, such as a price range.
- `select` when the values are a short list of fixed steps.
- `calculator` when the sliders feed a result you want to show whole.

## Where it lives

A mortgage down-payment share, a commute time, the search radius around a place.

## What it balances

- Dragging is quick, but it cannot give an exact number.
- A thumb is small, so touch screens get a larger hit area.
- The chosen value must be written beside it, not only drawn.

## Used inside

`calculator`

## When not to use it

- For a price range: use two number fields.
- For an exact amount: use a field.
- For a choice among named options: use a select or choice.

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

- The filled track and live text readout need interactions.js. Author the associated output hidden so it appears only when synchronized; without script, the native range remains usable and announces its current value.
- No screen-reader (VoiceOver, NVDA) or real-device pass is recorded yet.

## Classes

- `u-field`
- `u-slider`

## Markup

```html
<div class="u-field">
  <label for="slider-demo">Estimated amount <output for="slider-demo" hidden>50</output></label>
  <input type="range" id="slider-demo" class="u-slider" min="0" max="100" value="50" />
</div>
<div class="u-field">
  <label for="slider-disabled">Down payment (locked)</label>
  <input type="range" id="slider-disabled" class="u-slider" min="0" max="100" value="20" disabled />
</div>
```
