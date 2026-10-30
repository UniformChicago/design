# Empty state (empty)

> Explain why a collection has no content and how to proceed.

Component. Maturity: preview. Introduced: 1.0.0. Module: core.

## Use when

A list or area has nothing to show and the person needs to know why and what to do next.

## Use instead

- `skeleton` when the content is still loading and will appear.
- `feedback` when the page has a result or a problem, but the area is not empty.
- `toast` when a quick message after an action is enough.

## Where it lives

A saved homes list with no homes, a search with no matching listings, or a list that failed to load.

## What it balances

- No data, no matching results and a failed request are different, and each needs its own words.
- An empty area should help, but must not scold.
- A failure needs a retry; an empty list may need a way to begin.

## Contains

`button`, `icon`

## Used inside

`component-states`, `map-list`, `searchable-collection`, `status-dashboard`

## When not to use it

- For content that is loading: use a skeleton.
- For a notice above content that exists: use feedback.
- When a page is only slightly empty: show the content that there is.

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
