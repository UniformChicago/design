# Empty state (empty)

> Explain why a collection has no content and how to proceed.

Component. Maturity: preview. Introduced: 1.0.0. Module: core.

## Use when

There are no records, results or notifications.

## Use instead

- `feedback` when the situation is an error.

## Used inside

`component-states`, `map-list`, `searchable-collection`, `status-dashboard`

## States

- initial
- filtered-empty
- error
- long-content

## Requirements

- Distinguish no data from no matching results and failed requests.
- For a failed request use u-empty--failure: say what failed and offer a retry action; the heading carries the danger status marker (octagon x) and the danger color, so the failure never rests on color alone. Add role="alert" only when the failure appears after the user acted.
- An optional svg.u-icon (aria-hidden) sits above the heading.

## Customization

- Heading
- Explanation
- Action
- Failure variant (u-empty--failure)

## Dependencies

- design.css

## Limitations

- The kit chooses no copy or action for you: the heading, explanation and action must say which situation applies (nothing yet, no matches, or a failed request).
- Retrying after a failed request is application code; the failure variant only presents the retry action.
- Screen reader (VoiceOver, NVDA) and real-device passes are not recorded yet.

## Classes

- `u-empty`
- `u-heading`
- `u-empty--failure`
- `u-button`

## Markup

```html
<div class="u-empty">
  <p class="u-heading">No documents yet</p>
  <p>Upload the pre-approval letter to start.</p>
</div>

<div class="u-empty u-empty--failure">
  <p class="u-heading">Documents could not be loaded</p>
  <p>The request did not finish. Check your connection and try again.</p>
  <button class="u-button" type="button">Try again</button>
</div>
```
