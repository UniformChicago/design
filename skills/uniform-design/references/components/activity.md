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

## Example markup

Read `dist/catalog/activity.markup.html` from the same installed kit, or request `get_component` with `{ id: "activity", detail: "full" }`. Load the example only when implementing this entry.
