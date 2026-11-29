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

## Example markup

Read `dist/catalog/hotspots.markup.html` from the same installed kit, or request `get_component` with `{ id: "hotspots", detail: "full" }`. Load the example only when implementing this entry.
