# Activity timeline (activity)

> Display a sequence of labeled events.

Component. Maturity: preview. Introduced: 1.0.0. Module: app.

## Use when

People follow what happened or what is left to do.

## Use instead

- `table` when the records need sorting.

## Used inside

`status-dashboard`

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
