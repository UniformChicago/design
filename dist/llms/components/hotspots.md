# Image hotspots (hotspots)

> Mark numbered points on a floor or site plan, each opening a labelled detail, with the list of points as the plan's legend.

Component. Maturity: preview. Introduced: 1.0.0. Module: site.

## Use when

You mark points on a floor plan or site plan and each point has a short note.

## Use instead

- `gallery` when you show photos, not a plan.
- `facts` when the details apply to the whole home, not to places on it.
- `tour` when you walk people through a page or feature in order.

## Where it lives

A floor plan with rooms marked, a lot map with the garage and well, a site plan of a new build.

## What it balances

- Markers need to be close to the spot, but not cover each other.
- The list is the real content, and the markers are a help.
- The plan is a picture, so the positions do not flip for right-to-left text.

## When not to use it

- For a map of homes: use the map pattern.
- For photos: use a gallery.
- For many close points: they overlap, so group them in the list.

## States

- closed
- point open
- near an edge
- long labels
- no script (list only)
- right to left

## Requirements

- A figure.u-hotspots marked data-u-hotspots holds the plan in u-hotspots__media (an img with alt text, width and height) and an ol.u-hotspots__list of u-hotspots__item points, each with a u-hotspots__label and an optional u-hotspots__detail.
- Each point sets data-u-x and data-u-y: its position in percent of the image's width and height (0 to 100). Positions are physical and do not mirror in right-to-left text, because the image does not.
- Without script the list beneath the image is the content. The script adds a numbered marker button per point (named "<label>, point <n>") that opens the point's detail beside it; Escape or the close button returns focus to the marker. The list stays as the legend and marks the open point.

## Customization

- Strings: hotspots.marker, hotspots.close

## Dependencies

- design.css
- behaviors/core.js
- behaviors/popover.js
- behaviors/hotspots.js
- UniformInteractions.mount(document)

## Limitations

- Markers do not avoid each other; points closer than the marker size overlap.
- No screen-reader (VoiceOver, NVDA) or real-device pass is recorded yet.

## Classes

- `u-hotspots`
- `u-hotspots__media`
- `u-hotspots__list`
- `u-hotspots__item`
- `u-hotspots__label`
- `u-hotspots__detail`
- `u-hint`

## Markup

```html
<figure class="u-hotspots" data-u-hotspots aria-labelledby="plan-caption">
  <div class="u-hotspots__media">
    <img
      src="/design/gallery/img/floor_plan.svg"
      alt="Floor plan of a one-bedroom unit: living room and entry on the left, kitchen and bedroom on the right"
      width="800"
      height="520"
    />
  </div>
  <ol class="u-hotspots__list">
    <li class="u-hotspots__item" data-u-x="30" data-u-y="33">
      <span class="u-hotspots__label">Living room</span>
      <span class="u-hotspots__detail">5.2 × 4.1 m, two windows facing south</span>
    </li>
    <li class="u-hotspots__item" data-u-x="70" data-u-y="40">
      <span class="u-hotspots__label">Kitchen</span>
      <span class="u-hotspots__detail">Island with seating for three; gas range</span>
    </li>
    <li class="u-hotspots__item" data-u-x="22" data-u-y="76">
      <span class="u-hotspots__label">Bathroom</span>
      <span class="u-hotspots__detail">Tub and a single vanity</span>
    </li>
    <li class="u-hotspots__item" data-u-x="46" data-u-y="78">
      <span class="u-hotspots__label">Entry</span>
      <span class="u-hotspots__detail">Coat closet beside the front door</span>
    </li>
    <li class="u-hotspots__item" data-u-x="75" data-u-y="74">
      <span class="u-hotspots__label">Bedroom</span>
      <span class="u-hotspots__detail">4.0 × 3.6 m with a built-in wardrobe</span>
    </li>
  </ol>
  <figcaption id="plan-caption" class="u-hint">
    Sample floor plan, not to scale. The numbers on the plan open each point.
  </figcaption>
</figure>
```
