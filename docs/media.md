# Media

The gallery (with room groups), the carousel, the full-screen photo viewer, image hotspots for floor and site plans, and the tour embed. Each works without JavaScript: every photo is a link to its full-size file, the hotspot list is the content, and the tour's control is a link to the tour's own page. The behavior parts in `interactions.js` add what HTML cannot do.

Markup for each lives in the catalog (`dist/catalog.json`, the `markup` of each entry: `gallery`, `carousel`, `viewer`, `hotspots`, `tour`) and in `site/examples/`. Each entry carries `weight`, the measured gzip bytes of its own CSS and behavior code.

## Load

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@uniformchicago/design/dist/design.css" />
<!-- The photo viewer: -->
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@uniformchicago/design/dist/widgets.css" />
<script src="https://cdn.jsdelivr.net/npm/@uniformchicago/design/dist/strings.js"></script>
<script src="https://cdn.jsdelivr.net/npm/@uniformchicago/design/dist/interactions.js"></script>
<script>
  addEventListener("DOMContentLoaded", () => UniformInteractions.mount(document));
</script>
```

Or load only the parts you use after `behaviors/core.js`: `behaviors/gallery.js`, `behaviors/carousel.js`, `behaviors/viewer.js`, `behaviors/hotspots.js`, `behaviors/tour.js` (see [distribution](distribution.md)). Pin a version and add Subresource Integrity from `dist/cdn.json`.

## Components

| Component      | Classes                                                                                             | Script                           | Notes                                                                                                                                                                                                                     |
| -------------- | --------------------------------------------------------------------------------------------------- | -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Gallery        | `u-gallery`, `__photos`, `__open`, `__all`, `--rooms`, `__rooms`, `__group`, `__heading`, `__count` | for failed photos and the viewer | A hero from a 45rem container, a swipeable strip below it (with `data-u-viewer`, the next photo peeks in). `__all` is a solid chip over the photo. Room groups are `role="group"` with `aria-labelledby` naming the room. |
| Carousel       | `u-carousel`, `__track`, `__slide`, `__open`, `__nav--prev`, `__nav--next`, `__count`               | for buttons, count and keys      | `data-u-carousel`. The plain form (images directly in a `figure.u-carousel`) is the listing card's photo strip.                                                                                                           |
| Photo viewer   | `u-viewer`, `__content`, `__close`, `__nav`, `__caption`, `__count`, `__stack`                      | yes                              | A native modal dialog. Opened by `data-u-viewer` on a gallery or carousel, or by `UniformInteractions.openViewer()`.                                                                                                      |
| Image hotspots | `u-hotspots`, `__media`, `__list`, `__item`, `__label`, `__detail`                                  | for markers                      | `data-u-hotspots`; each item's `data-u-x` and `data-u-y` are percent of the image. Points never mirror: the plan does not.                                                                                                |
| Tour embed     | `u-tour`, `__frame`, `__poster`, `__load`, `__label`, `__play`, `__note`                            | for the in-page frame            | `data-u-tour` (embed URL) and `data-u-tour-title` on the link. Nothing from the tour's site loads until the person starts it.                                                                                             |

## Images

- **No layout shift.** Give every `img` its `width` and `height`; each photo box also has its ratio before the image arrives (`--u-gallery-ratio`, `--u-carousel-ratio`, `--u-tour-ratio`, 4:3, 4:3 and 16:9 by default). A photo that fails keeps its box, and the gallery part writes `gallery.error` in it.
- **Responsive files.** Give thumbnails a `srcset` and `sizes`: the hero's lead photo takes about two thirds of its container from 45rem (`sizes="(min-width: 48rem) 66vw, 100vw"`), a room photo about a quarter (`sizes="(min-width: 40rem) 25vw, 50vw"`). The photo link's `href` is the large file the viewer shows.
- **Priority.** The first photo a page shows (the hero's lead photo) is `fetchpriority="high"` and never `loading="lazy"`; every other photo is `loading="lazy"`.

## Photo viewer

On wider screens the viewer shows one photo on the frosted glass material: previous and next buttons (opaque discs with the same strong edge as the close control, so they hold their shape over a light backdrop), the arrow keys (in right-to-left text the left arrow goes forward), Home and End, Escape to close, and a sideways finger drag that the photo follows (transform only) and that settles on the next photo or springs back. The count ("3 of 12", or "Kitchen, 3 of 12" in a gallery with rooms) is a status line in primary text; the glass carries no muted text. Closing returns focus to the photo that opened it.

On phones the viewer is a sheet on CSS scroll snap. The grab handle is centered in a bar at the sheet's top, at least a coarse target tall, with the close control at its end; the bar sticks to the top while the photos scroll under it, so the handle and the close control never sit on a photo. The browser's own scroll physics drag the sheet, coast and spring it back; settling on the dismissed position closes it. Photos are grouped by room, each room a labelled group, and the sheet opens with the chosen photo just under the bar (under its room's heading when it is the room's first photo), with room added after the last photo when it is needed, so a photo near the end opens there too.

Opened by a tap or a click, the viewer focuses the dialog itself, so no focus ring appears on a control nobody touched; Tab reaches the controls. Opened from the keyboard, focus goes to the close control and its ring shows.

`UniformInteractions.openViewer(dialog, photos, { index, opener })` opens the viewer from data, with `photos` as `{ src, alt, caption, group, width, height }`; it returns `false` when the dialog is not mounted. Each photo shown dispatches `uniform:viewer-change` with `{ index, total }`.

## Tour embed and CSP

The poster is your own image and the control is a link to the tour's page, so a page with a tour loads nothing from the tour's site until the person starts it. With the script, a plain click swaps in the iframe (titled by `data-u-tour-title`) in the same box and moves focus into it; a modified click (new tab) is left to the browser. While the frame loads the poster stays with a status line (`tour.loading`); offline nothing loads and the line says so (`tour.offline`); after 20 seconds still loading it points at the plain link (`tour.slow`), because a page cannot see a frame's load errors. Only `http:` and `https:` embed URLs load.

The frame has no `sandbox` attribute. A tour player needs scripts, its own origin (for its storage and requests), fullscreen and the device-motion sensors, and a sandbox that allows `allow-scripts` together with `allow-same-origin` gives no isolation from the tour's own origin: the cross-origin boundary already keeps the frame out of your page, and `allow` lists the only features it gets. Add a sandbox yourself only for a provider documented to work under it.

Allow the tour's origin and nothing else:

```
Content-Security-Policy: frame-src https://tours.example.com
```

## Strings

`viewer.count`, `viewer.countGroup`, `viewer.caption`, `viewer.error`, `gallery.error`, `carousel.slide`, `hotspots.marker`, `hotspots.close`, `tour.loading`, `tour.offline`, `tour.slow`, `tour.title`. Override any of them per language with `UniformStrings.add(locale, { key: text })` or for one mount with `mount(scope, { strings })`; numbers are formatted for the page's language.

## Not verified yet

No screen-reader pass (VoiceOver on macOS and iOS, NVDA) and no real-device pass (iPhone, Android) is recorded for these components. The finger tracking of the viewer's photo is exercised with Chromium touch input only; WebKit and Firefox are covered by the portable checks.
