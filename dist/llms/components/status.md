# Tag and status (status)

> Short labels for listing facts and record status.

Component. Maturity: preview. Introduced: 1.0.0. Module: core.

## Use when

You label a home or record with a short state, such as Active, Pending or Sold.

## Use instead

- `feedback` when the message needs a full sentence or an action.
- `facts` when the state is one fact among many in a list of details.
- `progress` when the state is a share of a task done, not a label.

## Where it lives

The corner of a listing card, a row in a deals table, a line in the activity feed and the header of a listing page.

## What it balances

- Keep status readable without relying on color.
- Use short labels that remain secondary to the record itself.

## Used inside

`calculator`, `card`, `component-states`, `map-list`, `multi-step-intake`, `property-detail`, `review`, `searchable-collection`, `status-dashboard`, `table`

## When not to use it

- For an action: use a button or link.

## States

- neutral
- success
- warning
- danger
- info
- long-content

## Requirements

- Add a status modifier to the same element as `u-tag`. Its edge and marker are supplied automatically.
- Write the status in the label, such as Active or Pending. The built-in marker is decorative; color is not the only way to read the status.

## Customization

- `u-tag`: a plain label, such as Corner lot.
- `u-tag--neutral`: a muted edge without an icon, such as Sold.
- `u-tag--ok`: a success marker, such as Active.
- `u-tag--warn`: a warning marker, such as Pending.
- `u-tag--danger`: a danger marker, such as Withdrawn.
- `u-tag--info`: an information marker, such as Under contract.

## Dependencies

- design.css

## Limitations

- Tags do not update themselves. Your application changes the label and modifier when the record changes.
- Keep labels short. Long labels wrap between words; an oversized single word may be clipped.
- A status label does not establish verification or authorization.
- VoiceOver, NVDA and real-device checks have not been recorded.

## Classes

- `u-tag`
- `u-tag--info`
- `u-tag--neutral`
- `u-tag--ok`
- `u-tag--warn`
- `u-tag--danger`

## Markup

```html
<span class="u-tag u-tag--info">Coming soon</span>
<span class="u-tag">Corner lot</span>
<span class="u-tag u-tag--neutral">Sold</span>
<span class="u-tag u-tag--ok">Active</span>
<span class="u-tag u-tag--warn">Pending</span>
<span class="u-tag u-tag--danger">Withdrawn</span>
<span class="u-tag u-tag--info">Under contract</span>
```
