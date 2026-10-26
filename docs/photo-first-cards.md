# Photo-first map and list cards

Layout rules for result cards in the map-and-list pattern and the gallery. The photo gets the room, the
details stay compact, and no listing information or control is removed or made smaller. The markup and the
public API do not change with these rules; they are plain CSS in the component sources.

## Gallery cards

Source: `components/src/map-card.css`.

- **Photo.** Full-width, 4:3.
- **Details.** Inset by `space-4`, with compact text spacing.
- **Captions.** Photo captions are bounded in height.
- **Equal height.** Cards in a row stretch to the tallest content in the row, so full location copy is never
  truncated. A shorter card keeps some space below its details, so the bottoms of a row stay aligned.
- **Compact cards.** The explicit **Compact cards** option stays a thumbnail layout, with tightened spacing.

## List cards

Source: `components/src/map.css`.

- **Photo width.** 32% of the content width, bounded to 180px at least and 320px at most.
- **Crop.** 16:10 landscape.
- **Metadata rows.** Tightly grouped; only the final row absorbs spare height from the photo.
- **Narrow containers.** At 30em and below the photo sits above the details at full width.

## Photo viewer handle

Source: `components/src/viewer.css`.

On a phone the viewer's grab handle is a pill centered in its strip, with equal `space-2` margins above and
below.

## Details sheet and task rows

- The map details sheet is a flex column, so the margins of the sticky dismiss control do not collapse into
  the handle bar and consume its bottom gap.
- Dashboard task labels use flex alignment on every pointer type, with native checkbox margins reset. A task
  row centers its label against the trailing tag, which can be taller and would otherwise leave extra space
  below the label.

## Unchanged

Selection buttons, context menus, focus behavior and the media scripts are not affected by these rules. Cards
do not implement swipe galleries; a multi-photo behavior added later should keep vertical page scrolling,
keyboard access and card selection working.

`dist/` is generated from the sources above; change the sources, not the built files.

## Checking a change

Check gallery, list and compact modes at desktop and phone widths, with long location text, in both themes,
with selection and context actions. `gallery/index.html` shows the cards.
