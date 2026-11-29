# Skeleton and loading (skeleton)

> Hold the layout of content on its way with placeholder shapes, and time loading indicators so fast answers never flash.

Component. Maturity: preview. Introduced: 1.0.0. Module: app.

## Use when

Content is on its way and you hold its place so the page does not jump.

## Use instead

- `progress` when a task has a known or ongoing amount of work to report.
- `empty` when the content arrived and there is nothing in it.
- `status` when loading is one state among others, such as offline.

## Where it lives

A results list while it loads, a listing page before its photos arrive, a table fetching rows.

## What it balances

- Placeholder shapes calm the wait, but a fast answer should never flash them.
- They must match the real content, or the page still jumps.
- They are decoration, so the wait is also told in words.

## Used inside

`component-states`, `status-dashboard`

## When not to use it

- For work with a count or steps: use progress.
- For content that has loaded and is empty.
- For a wait that lasts a moment: show nothing.

## States

- loading
- loaded
- error
- reduced-motion
- fast
- slow
- arriving

## Requirements

- Skeletons are decorative (aria-hidden="true") and take the shape of the content: u-skeleton (a line, --u-skeleton-size tall), u-skeleton--text with one span per line, u-skeleton--block (16:9), u-skeleton--avatar for profile placeholders; u-skeleton--circle for circular artwork. The region they fill carries aria-busy="true".
- UniformInteractions.loading(region, work, options) sets aria-busy at once, shows the indicator ([data-u-loading], written hidden) only after 400 ms (delay), writes one status message to the region's role="status" element (at most once every 3 seconds), removes a skeleton the moment the work settles and keeps any other indicator at least 500 ms (minimum) once shown. It resolves with the work's value once the indicator is gone.
- The sweep and the arrival animate transform and opacity only, and both stop under reduced motion: the content just appears, with no movement and no layout shift.
- Arrival: content that replaces a skeleton comes in with one fade and rise (opacity and a small translateY, the enter easing and the slow duration). Put data-u-arrive on the element that holds the content and its direct children arrive 50 ms apart, up to the sixth; the rest arrive with the sixth. The indicator, hidden elements and the status line are left out, and children are counted by position, so keep the indicator and heading outside the marked element for an even rhythm. UniformInteractions.loading() sets the mark on the region (or options.arrive) when a skeleton was shown and the work settles, so content swapped in right after the promise resolves arrives animated; a fast answer that never showed a skeleton does not animate. UniformInteractions.arrive(element) plays or replays it by hand; a button with data-u-arrive-replay="<id>" replays it for that id. Without JavaScript, write data-u-arrive in server-rendered markup and it plays once on load. The script removes the mark when the animation ends, or after one second.

## Customization

- --u-skeleton-size
- Shapes
- delay
- minimum
- message (or string loading.busy)
- data-u-arrive
- options.arrive (element to mark)
- UniformInteractions.arrive(element)

## Dependencies

- design.css
- behaviors/core.js (for the timing, the automatic arrival and the replay button)
- behaviors/loading.js (for the timing, the automatic arrival and the replay button)

## Limitations

- The caller swaps the content in; the kit does not fetch.
- Screen reader (VoiceOver, NVDA) and real-device passes are not recorded yet.

## Classes

- `u-panel`
- `u-section-heading`
- `u-hint`
- `u-stack`
- `u-skeleton`
- `u-skeleton--block`
- `u-skeleton--text`
- `u-button`
- `u-button--quiet`

## Markup

```html
<section class="u-panel" aria-labelledby="skeleton-title" aria-busy="true">
  <h3 id="skeleton-title" class="u-section-heading">Recent activity</h3>
  <p class="u-hint" role="status">Loading…</p>
  <div class="u-stack" data-u-loading aria-hidden="true">
    <div class="u-skeleton u-skeleton--block"></div>
    <div class="u-skeleton u-skeleton--text"><span></span><span></span><span></span></div>
  </div>
</section>
<section class="u-panel" aria-labelledby="arrive-title">
  <h3 id="arrive-title" class="u-section-heading">Latest messages</h3>
  <div class="u-stack" id="arrive-demo" data-u-arrive>
    <p>Offer accepted on 14 Maple Court.</p>
    <p>Inspection moved to Thursday at 10:00.</p>
    <p>New photos added to 9 Harbor Lane.</p>
  </div>
  <button class="u-button u-button--quiet" type="button" data-u-arrive-replay="arrive-demo">Replay</button>
</section>
```
