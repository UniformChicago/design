# Quality checklists

Every component is held to these before it is called stable. Each item is a test, a lint rule or a recorded device check; an item with no check is a gap to report, not a pass.

## Depth: every state and input

- [ ] Right defaults with zero configuration; data in through markup or a documented API.
- [ ] States: loading, empty, error, partial, offline, long content, right-to-left, 200% and 400% zoom.
- [ ] Input: mouse, touch, keyboard, screen reader; hover styles only behind `(any-hover: hover)`.
- [ ] Sizes and densities, at every container width it can sit in (container queries, not the viewport).
- [ ] Works without JavaScript; enhancement never hides content that the no-script page shows.
- [ ] Every user-visible string in script comes from the string catalog, so any language drops in.
- [ ] A copy-paste CDN snippet, and the measured gzip weight in the catalog.

## Polish: it feels native

- [ ] Pressed (`:active`) and touch states; no sticky hover on touch.
- [ ] Finger-tracking gestures where a gesture exists; safe areas; scroll containment.
- [ ] No layout shift; animation touches only transform and opacity; 60fps on a mid-range phone.
- [ ] Feedback appears where the user acted.
- [ ] A real-device pass on an iPhone and an Android phone.

## Accessibility

- [ ] axe clean in both themes, forced colors and increased contrast.
- [ ] Keyboard path and focus order; focus always visible; focus trapped only in modal dialogs.
- [ ] Targets at least 44px on coarse pointers.
- [ ] VoiceOver (macOS and iOS) and NVDA passes recorded.

## Honesty

- [ ] Drawn values equal their labels; assumptions are labeled next to the result.
- [ ] Docs and badges claim only what a test verifies.

## Public API (frozen at 1.0)

- [ ] Classes `u-block`, `u-block__element`, `u-block--modifier`; the block is registered in the catalog fragment.
- [ ] State in ARIA or `data-u-state`; kit attributes `data-u-*`; properties `--u-*`; events `uniform:*`.
- [ ] Every override point (custom property) is listed in the catalog.
- [ ] Every save that creates or triggers something is retry-safe: an idempotency key per attempt, rotated after success.
