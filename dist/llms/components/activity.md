# Activity timeline (activity)

> Display a sequence of labeled events.

Component. Maturity: preview. Introduced: 1.0.0. Module: app.

## Use when

You show what happened to a deal or a task in the order it happened, each with its time.

## Use instead

- `table` when people need to sort, filter or compare many events by column.
- `status` when you show only the present state, not the history that led to it.

## Where it lives

The history on a listing or an offer (price changes, showings, status moves) and the to-do list of a transaction.

## What it balances

- A long history is useful, but the newest or most important event must be easy to find.
- A timestamp says when it happened; a due date says when it must happen, and mixing them misleads.
- Every event needs a label that makes sense without the others around it.

## Used inside

`status-dashboard`

## When not to use it

- For a state that holds now: show a status instead.
- For records people sort or filter: a table reads faster.
- For a feed that needs paging or grouping: the kit does not sort or page, so your code must.

## States

- populated
- empty

## Requirements

- Use real timestamps in applications and distinguish them from due dates.

## Customization

- Event labels
- Descriptions
- Times

## Dependencies

- design.css

## Limitations

- Events appear in the order the markup gives them; the kit does not sort, group or page them.
- Timestamps are text you supply; the kit does not format or localize them.

## Classes

- `u-section-heading`
- `u-activity`
- `u-task-list`
- `u-hint`
- `u-tag`
- `u-tag--ok`
- `u-tag--warn`

## Markup

```html
<h3 class="u-section-heading">Timelines</h3>
<ol class="u-activity">
  <li>
    <strong>Event completed</strong>
    <p>Uploaded the necessary forms</p>
    <small>Today, 9:00 AM</small>
  </li>
  <li>
    <strong>Event started</strong>
    <p>Initial processing</p>
    <small>Yesterday</small>
  </li>
</ol>

<h3 class="u-section-heading">Task Lists</h3>
<ul class="u-task-list">
  <li>
    <div>
      <strong>Complete application</strong>
      <p class="u-hint">Required before next steps</p>
    </div>
    <span class="u-tag u-tag--ok">Done</span>
  </li>
  <li>
    <div>
      <strong>Sign agreements</strong>
      <p class="u-hint">Awaiting signature</p>
    </div>
    <span class="u-tag u-tag--warn">Pending</span>
  </li>
</ul>
```
