# Progress (progress)

> Show task completion without relying on color.

Component. Maturity: preview. Introduced: 1.0.0. Module: core.

## Use when

A task has measurable steps or a known share complete.

## Use instead

- `skeleton` when only the wait is unknown.

## States

- incomplete
- complete
- indeterminate
- reduced-motion

## Requirements

- Use accessible progress values and text.
- A .u-progress with role="progressbar" and no aria-valuenow is indeterminate: a short bar travels along the track (a half-strength full bar under reduced motion). Pair it with UniformInteractions.loading() so it appears only after 400 ms and stays at least 500 ms.
- Respect reduced motion. For animated native progress, use optional UniformInteractions.setProgress(element, value); accessible values update immediately.
- Progress is not license approval.

## Customization

- Label
- Value
- Maximum
- Fill share of a custom bar (--u-progress, 0 to 1)
- Indeterminate (omit aria-valuenow)

## Dependencies

- design.css
- behaviors/core.js (optional)
- behaviors/progress.js (optional)

## Limitations

- Fill animation needs UniformInteractions.setProgress; without scripts the value changes without animation.
- Progress states the user's own task, never a decision or approval.
- Screen reader (VoiceOver, NVDA) and real-device passes are not recorded yet.

## Classes

- `u-stack`
- `u-meter`
- `u-progress`
- `u-check`
- `u-check__status`
- `u-check__title`
- `u-check__detail`

## Markup

```html
<div class="u-stack">
  <progress class="u-meter" aria-label="Example progress" value="40" max="100">40%</progress>
  <div
    class="u-progress"
    role="progressbar"
    aria-label="Example upload"
    aria-valuemin="0"
    aria-valuemax="100"
    aria-valuenow="65"
  >
    <span></span>
  </div>
  <div class="u-progress" role="progressbar" aria-label="Example import, time unknown"><span></span></div>
</div>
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
