# Progress (progress)

> Show task completion without relying on color.

Component. Maturity: preview. Introduced: 1.0.0. Module: core.

## States

- incomplete
- complete
- reduced-motion

## Requirements

- Use accessible progress values and text.
- Respect reduced motion. For animated native progress, use optional UniformInteractions.setProgress(element, value); accessible values update immediately.
- Progress is not license approval.

## Customization

- Label
- Value
- Maximum
- Fill share of a custom bar (--u-progress, 0 to 1)

## Dependencies

- design.css
- behaviors/core.js (optional)
- behaviors/progress.js (optional)

## Limitations

- Fill animation needs UniformInteractions.setProgress; without scripts the value changes without animation.
- Progress states the user's own task, never a decision or approval.

## Classes

- `u-meter`
- `u-check`
- `u-check__status`
- `u-check__title`
- `u-check__detail`

## Markup

```html
<progress class="u-meter" aria-label="Example progress" value="40" max="100">40%</progress>
<div class="u-check" data-u-state="done">
  <span class="u-check__status" aria-hidden="true"></span>
  <span>
    <span class="u-check__title">Example document</span>
    <span class="u-check__detail">Done</span>
  </span>
</div>
<div class="u-check" data-u-state="progress">
  <span class="u-check__status" aria-hidden="true"></span>
  <span>
    <span class="u-check__title">Example step</span>
    <span class="u-check__detail">In progress</span>
  </span>
</div>
```
