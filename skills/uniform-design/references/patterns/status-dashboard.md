# Status dashboard (status-dashboard)

> Lead with the one decision that cannot wait, then the figures, a ranked attention list, the next dates and who did what.

Pattern. Maturity: preview. Introduced: 1.0.0. Module: app.

## Use when

Task counts, progress and what needs attention sit together on one overview page.

## Use instead

- `progress` when you track a single task, not a whole day of work.
- `stats` when you need only a few figures, not the whole overview.

## Where it lives

The first screen of the agent portal: the one decision waiting, then open deals and showings today, the ranked list of what is overdue, the next dates and what happened since yesterday.

## What it balances

- The one decision that cannot wait must come before the numbers.
- Figures must come from the records and say when they were computed, never be typed in.
- Empty, first-day, loading and failed views are all real and each needs a design.

## Contains

`stats`, `review`, `activity`, `skeleton`, `empty`, `status`, `identity`, `sheet`

## When not to use it

- For a public page: dashboards are for signed-in people with their own data.
- When there is nothing to decide: a plain list of figures needs less.
- As a place for charts alone: use charts, where the data is the point.

## Components

- `review`
- `stats`
- `status`
- `activity`
- `panel`
- `empty`
- `skeleton`
- `segmented`

## States

- today
- all-clear
- first-day
- loading
- error
- approved
- rejected

## Requirements

- Lead with the hero action: the drafted work, what it changes (u-diff) and a review bar (u-review) whose Approve, Edit and Reject each state their effect. On a phone it comes first too.
- Deciding the hero collapses it into the activity as one entry ("You approved"), ticks the review count down and shows a calm "Nothing needs you" panel; Undo, offered by the review toast, puts it all back. Only opacity animates, and not under reduced motion.
- Figures are u-stats, each with a unit and an "as of" time, and are computed from the records (site/data/draftline.mjs deriveMetrics), never typed in.
- Rank what needs attention and give each item its due date as a ledger tag. Show the next three dates as a calendar and the activity with u-provenance and an actor marker.
- Every state has a view: empty (all clear), first day (a setup checklist and zero values), loading (busy stats and a skeleton) and error (a retry and the last updated time).
- Replace example copy and persistence with application-owned data and policy.

## Customization

- Content
- Data bindings
- Composition using documented components

## Dependencies

- design.css
- behaviors/core.js
- behaviors/toast.js
- behaviors/review.js
- behaviors/sheet.js
- UniformInteractions.mount(document)

## Limitations

- Example controllers are examples; the kit does not send, apply or undo anything: the page's uniform:review listener does.

## Classes

- `u-page-header`
- `u-page-title`
- `u-dot`
- `u-lede`
- `u-dashboard`
- `u-panel`
- `u-panel--warning`
- `u-hero-action`
- `u-hero-action__head`
- `u-section-heading`
- `u-hero-action__message`
- `u-hero-action__to`
- `u-hero-action__subject`
- `u-provenance`
- `u-provenance__who`
- `u-provenance__time`
- `u-diff`
- `u-diff__field`
- `u-diff__name`
- `u-diff__before`
- `u-diff__del`
- `u-sr`
- `u-diff__after`
- `u-diff__ins`
- `u-review`
- `u-review__title`
- `u-review__actions`
- `u-review__action`
- `u-button`
- `u-review__effect`
- `u-button--quiet`
- `u-button--danger`
- `u-review__status`
- `u-panel--success`
- `u-stats`
- `u-stat`
- `u-stat__note`
- `u-columns`
- `u-dashboard__queue`
- `u-dashboard__item`
- `u-hint`
- `u-tag`
- `u-tag--warn`
- `u-tag--info`
- `u-dashboard__calendar`
- `u-dashboard__date`
- `u-activity`
- `u-dashboard__entry`
- `u-avatar`
- `u-dashboard__actor`
- `u-dashboard__actor--agent`
- `u-dashboard__setup`
- `u-stack`
- `u-skeleton`
- `u-skeleton--block`
- `u-skeleton--text`
- `u-empty`
- `u-empty--failure`
- `u-heading`
- `u-dashboard__footer`
- `u-segmented`
- `u-segmented__track`
- `u-segmented__option`
- `u-segmented__input`
- `u-segmented__label`
- `u-provenance__source`
- `u-sheet`
- `u-overlay__header`
- `u-overlay__title`
- `u-field`
- `u-overlay__footer`

## Example markup

Read `dist/catalog/status-dashboard.markup.html` from the same installed kit, or request `get_pattern` with `{ id: "status-dashboard", detail: "full" }`. Load the example only when implementing this entry.
