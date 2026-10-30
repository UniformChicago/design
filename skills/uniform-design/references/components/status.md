# Tag and status (status)

> Label a record with a short tag; a status tag carries a colored edge and its line-icon status marker as well as its color.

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

- Color catches the eye fast, yet no one should depend on color alone.
- Agents want many statuses; buyers only need a few they can tell apart.
- A tag must be quiet enough to sit beside a price without competing with it.

## Used inside

`calculator`, `card`, `component-states`, `map-list`, `multi-step-intake`, `property-detail`, `review`, `searchable-collection`, `status-dashboard`, `table`

## When not to use it

- For a sentence: use a note.
- For a button: a tag is not clickable.
- To decorate: a tag that tells nothing new is noise.

## States

- neutral
- success
- warning
- danger
- info
- long-content

## Requirements

- Do not infer verification or authorization from a status color.
- Ledger tag: a neutral surface (--u-color-surface-raised) with a hairline border (--u-color-border), label in sentence-case sans and the normal text color. A plain u-tag has the hairline only: no edge and no marker.
- u-tag--ok, u-tag--warn, u-tag--danger and u-tag--info add a 2px edge in the status color on the inline start only (it mirrors in right-to-left text) and the shared status marker, a line icon in the status color: check in a circle, triangle with !, octagon with a cross, rounded square with i. Every status keeps its own shape, so status never rests on color alone; the words carry the meaning.
- The marker is the same drawing in .u-status, the status tag, the callout and the failed-request heading: pure CSS (a clip-path polygon on a 20-unit grid at a 2-unit stroke), no text characters, no image and no script. Its ink is centered on its optical center, not its box.
- The system solves each status color against the tag surface to WCAG AA in every brand, mode and contrast, and the line marker as a graphic at 3:1 or better. In forced colors the border stays in the text color, the edge turns to the highlight color and the marker is drawn in the text color.
- A tag never breaks inside a word: a long label wraps only between words, and a one-word tag keeps its width in a narrow table cell.
- Any other element colored by a status role needs a .u-status marker, a status icon or a trend shape beside its words; the design lint (rule status-glyph) flags one that has none.

## Customization

- Text
- Status variants (ok, warn, danger, info)

## Dependencies

- design.css

## Limitations

- A static marker: it does not update itself, and its color or wording is not proof of verification or authorization.
- A tag wider than its container wraps onto more lines; keep tags to a word or two.
- Screen reader (VoiceOver, NVDA) and real-device passes are not recorded yet.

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
