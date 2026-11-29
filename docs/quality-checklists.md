# Quality checklists

The design direction (`docs/direction.md`) is the lens for every review below. Every component is held to these before it is called stable. Each item is a test, a lint rule or a recorded device check; an item with no check is a gap to report, not a pass.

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

## Consistency: one source per pattern

- [ ] Corners follow the [radius assignments](tokens.md#shape-and-elevation) and [shared corner policy](corners.md). Use the shared shape/scale, guard native `corner-shape`, and keep a working rounded fallback. Scale finite token radii once before border/inset arithmetic; clamp derived inner radii at zero. Keep zero edges square and true circles round. Components own paired geometry and glass receives their resolved radius. Pages use supported customization points and may own flush media joins. Inspect smooth and fallback silhouettes, nested borders, clipping and focus at phone/desktop sizes in both themes; smooth nesting is an optical approximation. `tests/unit/motion-state.test.mjs` checks radius assignments and shared segmented geometry.

- [ ] Reuses the kit's shared piece wherever one exists; a component styles only its own position and layout, never a second version of a shared shape.
- [ ] Icon-only controls (close, dismiss, previous, next, toolbar) are `.u-icon-button`: a 44px rounded square with the text-button radius and a 20px icon at a 2px stroke, with `u-icon-button--overlay` over photos and maps. Use the shared corner primitive. Avatars and timeline markers also use it; genuine circular artwork and native thumb geometry remain round. `tests/icon-buttons.spec.mjs` fails on drift.
- [ ] Status color always carries a glyph; status tags are ledger: hairline, colored inline-start edge, line-icon marker (one shared drawing in `theme.css`, ink centered on its optical center, `tests/status-marker.spec.mjs` fails on drift); phone sheets centre their grab handle in a bar inside the sheet.
- [ ] Waiting is the kit's one busy spinner and one busy pulse (`base.css`: `u-busy-spin`, `u-busy-pulse`, one opacity range, reduced motion handled once); a component names its element there and never declares its own loop. `tests/unit/busy.test.mjs` fails on a copy.
- [ ] "You are here" is one marker: `--u-current-size` and `--u-current-color` (brand, never a status role), a vertical edge on side navigation and a flush block-end edge of the same thickness on tabs, navbar and pagination, driven by `aria-current` or `aria-selected`; a breadcrumb's current item is weight only. `tests/current-marker.spec.mjs` fails on drift.
- [ ] An icon beside a title and description is `.u-media`: the icon is top-aligned to the title's first line (its centre is that line's centre, within 1px), the icon column is the icon size plus one space step, and the description sits under the title at the title's start. A page never draws its own icon row. `tests/media-object.spec.mjs` fails on drift.
- [ ] A name over a group of links or rows is `.u-group-label`: sentence case, muted, no fill, no monospace, one computed style everywhere; `u-eyebrow` stays for the line above a page title, and the docs sidebar is one flat level of groups. `tests/group-label.spec.mjs` fails on drift.
- [ ] A new shared rule lands with its drift test and a line here.

## Presentation: every block earns its place

- [ ] Each block speaks its audience's language: no token names, numeric deltas, pair counts, file paths, build notes or internal labels ("fixture", "pattern", "preview") in a page meant for buyers, sellers, agents or brand owners.
- [ ] A result comes first as one plain sentence; the evidence (tables, counts, technical detail) sits behind a closed disclosure, shown open only when something needs attention.
- [ ] Screen space follows value: a demo outweighs its code (code is a closed "Show HTML" disclosure with a visible copy control), and no panel restates what the page already shows.
- [ ] One honesty note per page ("Example data", "AI-generated sample"), never repeated on every row.

## Pages: no page is secondary

- [ ] Its purpose and first action are clear within five seconds, and its main task completes end to end with feedback where the person acted.
- [ ] Empty, loading, error and success states exist; it works without JavaScript, follows the device's light or dark setting, and holds at 320, 390, 1280 and 1600 px.
- [ ] It sits in the site's shell with a way back, and its demo content uses the shared example dataset.
- [ ] A product review covers it, page by page, at the end of every build stage.

## Craft: how it looks rendered

Judged on screenshots at 390, 768 and 1440 px in both themes (`docs/visual-gate.md`). Each line is a rule id the critic cites.

- [ ] **align**: block edges sit on the page grid and share left and right edges with their neighbours; no element is offset by a stray margin or a page-local grid.
- [ ] **rhythm**: vertical gaps come from one spacing scale; sibling blocks have equal gaps, and nothing is cramped against a border or sprawls with dead space.
- [ ] **density**: a card, row or panel carries only what its job needs; repeated items share one compact size, and a screen is neither a wall of controls nor mostly empty.
- [ ] **hierarchy**: the first, second and third things the eye reaches are the intended ones; one primary action per view; headings step down in size and weight without skipping.
- [ ] **rhythm-primitives**: children of a layout primitive (stack, cluster, sidebar, grid) and of a panel carry no block margin of their own, so the gap is the only space: a heading and a tag in a cluster share a vertical center, a page header in a stack sits one stack gap above the next block, and a panel has no extra space above its first child or below its last (`tests/composition-rhythm.spec.mjs`). Follow [composition ownership](composition-ownership.md): explicit prose boundaries, shared field anatomy and numeric cells; page CSS must not repair component internals.
- [ ] **finish-rows**: card and list rows end flush (no ragged last row, no 3 + 2 rows of different widths), and equal items have equal heights.
- [ ] **finish-media**: images fill their frame (no letterboxing, gray bands or a plan used as a photo) and keep one aspect ratio per row.
- [ ] **finish-text**: no mid-word wraps, orphaned single words, truncated labels without a reason, or doubled gaps in "3 bd" style runs; identifiers stay on one line.
- [ ] **finish-icons**: an icon centers on its title's first line, icon columns are one width, and copy buttons sit in the same corner of every code block.
- [ ] **finish-anchoring**: tags, badges and floating controls attach to an edge of their container; sticky bars have an opaque background and never show content through them.
- [ ] **presentation**: the language fits the audience (no token names, file paths or build notes for a buyer or agent), the result comes first as one plain sentence, and evidence sits behind a disclosure.
- [ ] **mobile-reach**: primary actions are in thumb reach, tap targets are at least 44 px, sticky bars and sheets leave the content readable, and the page never scrolls sideways.
- [ ] **theme**: dark and light both keep text readable, borders visible and images from glaring; nothing is invisible in one theme.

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

## Behavior parts

A behavior that `UniformInteractions.mount()` runs lives in its own file, `interactions/parts/<name>.js`, so components never share a behavior source. To add one, run `npm run new-component -- <id> --behavior` (or create the file and list it yourself): the fragment's `"behavior": ["interactions/parts/<id>.js"]` makes it the owner, and `npm run lint:api` and the build fail when a part is unowned or owned twice. Like `css`, `behavior` names source files: it is a contributor rule, and the build leaves it out of the shipped `catalog.json`. The build (`build/behaviors.mjs`) places every part, each in its own block, into `interactions/core.js` to make `dist/interactions.js`: the shipped parts first, in a fixed order, then new ones by file name. Never edit another part to add yours.

The same sources also ship one file each: `dist/behaviors/core.js` (the core without parts) and `dist/behaviors/<name>.js` per part, which hands its body to the core when it loads, so a page loads the core and only the parts it uses (see `docs/distribution.md`). A new part gets its file, its `cdn.json` hash and its place in the catalog's `dependencies` with no further edit: the fragment's `"interactions.js"` line (with any condition) becomes `behaviors/core.js` and `behaviors/<name>.js` in the shipped catalog. An entry that uses a part it does not own names it in that line's condition: `"interactions.js (popover part, for placement)"`. Give the part its own line in `scripts/budgets.mjs` (its measured gzip size plus about 10%); until then it is held to the part ceiling there.

A part that needs a standalone script (such as `format.js`) or another part declares it on a whole-line comment of its own, one per need, with an optional condition: `// requires: format.js (fields marked data-u-number)` or `// requires: popover`. The build fails when a part uses a `Uniform*` global that a standalone script defines, or an `api.<name>` that another part adds, without declaring it, when a declared need does not exist, and when parts require each other in a cycle. The catalog lists what a part requires with it.

A part uses three calls and the core's `root`, `guard` and `translate`:

- `strings({ "<id>.<key>": "English" })` registers its English defaults (plural forms as `{ one, other }`).
- `register(name, selector, setup, undo)` runs `setup(element, { scope, options, listen, cleanups })` for each match on mount, guarded under `name`. `listen(target, event, fn)` adds a listener that `dispose()` removes; push any other teardown to `cleanups`. If setup throws, its listeners are removed and `undo(element)` restores the script-free state.
- `api.<name> = fn` adds a function to `UniformInteractions`.

- [ ] The part works on any number of matches and on a second `mount()` after `dispose()`, and sets `data-u-ready` only as the last step of a setup that succeeded.
- [ ] It does not depend on the order parts load or mount in, and it uses another part only through `api` and a `// requires:` line.
- [ ] It uses only `root`, `guard`, `translate`, `strings`, `register` and `api` from the core, so it works the same inside `dist/interactions.js` and as `dist/behaviors/<name>.js` after `behaviors/core.js`, including when loaded after `mount()`.
- [ ] It has its own line in `scripts/budgets.mjs`.
- [ ] Its whole-line comments stay in the source; the build removes them with a parser (`build/strip-comments.mjs`, which also checks the code is unchanged) because `dist/interactions.js` and each `dist/behaviors/` file have a gzip budget.
