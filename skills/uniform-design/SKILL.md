---
name: uniform-design
description: Build web pages and application screens with the Uniform Design kit, a plain-CSS system of u-* components, patterns and --u-* tokens. Use when creating or changing UI in a project that uses @uniformchicago/design, when choosing a component or pattern, when checking markup against the kit, or when generating a brand theme.
license: Apache-2.0
metadata:
  package: "@uniformchicago/design"
  catalog-version: "0.3.3"
---

# Uniform Design

Uniform Design is plain CSS: `u-*` classes, `--u-*` tokens and native HTML. Components work without JavaScript and under a strict content security policy. Every component and pattern is a contract in the catalog with exact markup, so build from the contract and do not invent class names.

## Start a page

The one canonical skeleton for a page that uses the kit: the root elements, which stylesheets to link and when, which scripts to load and when to mount them.

- Root: `<html lang="en">` (add `data-u-theme="light"` or `"dark"` only to force a mode; without it the page follows the device's setting; `data-u-brand` picks a brand) and `<body class="u-root">`. The kit styles only what sits inside a `.u-root` element.
- Stylesheets: link `design.css` in every page. It holds the tokens, the base styles, the layout primitives, the core, app and site components and the font faces (keep its `fonts/` folder beside it). Add another stylesheet only for the entries named under Stylesheets below.
- Scripts are optional: a page with no `data-u-*` behavior attribute needs none. Option 1: `interactions.js`, one file with every behavior (about 106 KB before compression), the simplest choice. Option 2: `behaviors/core.js` followed by only the parts you use (each entry's Dependencies name its parts, for example `behaviors/dialog.js`); load the core first. Load every script with `defer` so they run in order after the page is parsed.
- Mount: neither option starts itself. Call `UniformInteractions.mount(document)` once from an external file loaded with `defer` after the kit scripts (the kit runs under a strict policy: no inline scripts, no inline styles). Skip it when you use no behavior. After you replace part of the page, call `UniformInteractions.mount(element)` on the new element. Standalone scripts an entry names (`format.js` for `data-u-number` fields, `charts.js`, `calculator.js`, `map-list.js`) are separate files that load beside the above.
- Fastest route: `npx @uniformchicago/design init <folder>` writes this page with the kit's files copied beside it, and `npx @uniformchicago/design add <id>` prints an entry's markup with its exact link and script lines.

### Stylesheets

`design.css` always. Add another only when the page uses one of its entries (an entry's Dependencies list the exact files):

- `widgets.css`: `carousel`, `charts`, `context-menu`, `gallery`, `matrix`, `slider`, `viewer`, `calculator`, `map-list`, `searchable-collection`
- `maplibre-gl.css`: `map-list`
- `map.css`: `map-list`, `map-preview`, `property-detail`

### A complete minimal page

It loads `behaviors/core.js` and the dialog part, mounts them from `main.js`, and gives the dialog's opener a script-free fallback.

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Open house</title>
    <link rel="stylesheet" href="uniform/design.css" />
    <script src="uniform/behaviors/core.js" defer></script>
    <script src="uniform/behaviors/dialog.js" defer></script>
    <script src="main.js" defer></script>
  </head>
  <body class="u-root">
    <a class="u-skip" href="#main">Skip to content</a>
    <main id="main" class="u-center u-stack">
      <h1 class="u-page-title">Open house<span class="u-dot" aria-hidden="true"></span></h1>
      <p class="u-lede">Sunday, 1 to 3 pm.</p>
      <section id="tour-details" class="u-panel">
        <h2 class="u-section-heading">Request a tour</h2>
        <p>Tours last thirty minutes. Reply to the confirmation to change the time.</p>
        <button type="button" class="u-button" data-u-dialog-open="tour-dialog" hidden>
          Review the request
        </button>
        <noscript><a class="u-button" href="mailto:tours@example.com">Email to request a tour</a></noscript>
      </section>
      <dialog id="tour-dialog" class="u-dialog" aria-labelledby="tour-dialog-title">
        <header class="u-overlay__header">
          <h2 id="tour-dialog-title" class="u-overlay__title">Send the request?</h2>
        </header>
        <p>The agent replies within one business day.</p>
        <footer class="u-overlay__footer">
          <button type="button" class="u-button u-button--quiet" data-u-dialog-close autofocus>Cancel</button>
          <button type="button" class="u-button" data-u-dialog-close="confirmed">Send</button>
        </footer>
      </dialog>
    </main>
  </body>
</html>
```

`main.js`:

```js
UniformInteractions.mount(document);
```

## Workflow

1. **Find the closest recipe.** Search the catalog (`list_design` with a query, or the lists below). Prefer a pattern: `get_recipe` returns the pattern, its components, dependencies, rules and verification in one call.
2. **Use the markup as given.** Copy the entry's markup, replace the content and ids, and keep the roles, states and ARIA. Do not rename classes or restructure the elements.
3. **Load only the stylesheets the entry lists.** `design.css` covers core, app and site; widgets and map are separate modules. Add a script only when the entry says it needs one, and mount it from an external file.
4. **Tokens only.** Every color, size, radius and duration comes from a `--u-*` custom property. Never write a hex value or a literal color. Meaning colors (focus, success, warning, danger, info, charts) belong to the system; a brand never sets them.
5. **Strings are drop-in.** Kit scripts take their text from the string catalog (`UniformStrings`). Do not hard-code user-visible text in scripts; format numbers, currency and dates with `Intl` or `UniformFormat`. Markup text is yours.
6. **State lives in ARIA or `data-u-state`,** never in a class. Use `textContent` for user-controlled values.
7. **Validate.** Follow Verify your page below: `design lint` and `design doctor` on the files you wrote, or `validate_markup` and `doctor` through MCP. Fix every finding using the rule and line it returns. These are bounded static checks; they are not an accessibility audit.
8. **Theme with the function, not by hand.** For a brand, call `generate_theme` (or `createTheme` from `@uniformchicago/design/theme`). It solves every role pair to the contrast policy and returns the stylesheet, a report and a share state. Never edit generated brand files or hard-code brand colors.

## Verify your page

Two commands check the files you wrote. Until the package is published to npm, run them as `node <path-to-kit>/cli/design.mjs lint <files>` and `node <path-to-kit>/cli/design.mjs doctor <files>` (`<path-to-kit>` is the kit's folder, for example `node_modules/@uniformchicago/design`). After it is published, `npx @uniformchicago/design lint <files>` and `npx @uniformchicago/design doctor <files>` do the same. Fix every finding before you finish.

- `design lint <files or folders>`: the design lint. It reports unknown `u-*` classes and tokens, inline styles, literal colors, button types, field labels, glass placement and chart honesty, with `file:line [rule]`. It is static: it reads source text and never renders the page, so a clean run does not certify accessibility or behavior. Exit codes: 0 no findings, 1 findings, 2 usage error (for example a path that does not exist).
- `design doctor <files or folders>`: the setup scan. It reports unknown classes, pre-1.0 names, stylesheets and scripts an entry needs that nothing loads, missing setup calls such as `UniformInteractions.mount(document)`, the map's policy, and duplicate ids. Pass several files in one run (`design doctor index.html main.js`) or a folder. It also reads the same-origin `<script src>` files an HTML page loads (relative paths, read-only), so a mount call in `main.js` counts. Options: `--json`, `--ignore <glob>`. Exit codes: 0 no errors (warnings and notes may remain), 1 errors, 2 usage error.
- MCP: `validate_markup` checks one fragment; the `doctor` tool's `files` argument (`{ path, content }` for each file) is the MCP form of `design doctor <files>`. Pass the text of every file, including the script files, because the tool does not follow `<script src>`.

Then open the page in a browser at phone and desktop width, in light and dark, and check empty, error and loading states, with scripts on and off.

## Tools

When the MCP server is connected (from a checkout of the kit: `node /path/to/design/mcp/stdio.mjs`; `npx -y @uniformchicago/design mcp` works once the package is published), these read-only tools are available: `list_design`, `get_component`, `get_pattern`, `get_recipe`, `validate_markup`, `get_tokens`, `get_usage_rules`, `generate_theme`, `doctor`. Without it, read the files under [references/](references/rules.md) and `dist/catalog/index.json` in the installed package. Load only the selected `dist/catalog/<id>.json` contract, then `dist/catalog/<id>.markup.html` for markup.

## Rules

- Use semantic --u-* variables and documented u-* classes.
- Use the native element that supplies the required semantics.
- Use textContent for user-controlled values.
- Do not assume a preview component is certified or stable.
- Keep application policy and server authorization out of the design package.
- Pages follow the device's light or dark setting; set data-u-theme to force a mode for an element and everything inside it.
- Status uses a meaning role (success, warning, danger, info) with its u-status marker and words, never color alone.

Details, attributes and the verification statement: [references/rules.md](references/rules.md). Token names: [references/tokens.md](references/tokens.md).

## Components

- [`activity`](references/components/activity.md): Display a sequence of labeled events.
- [`breadcrumbs`](references/components/breadcrumbs.md): Show where a page sits as links up its path, compact to one back link on a narrow screen.
- [`button`](references/components/button.md): Trigger an action or navigate using a correctly typed element: primary, quiet, danger, busy and icon-only.
- [`card`](references/components/card.md): Group one record on a surface, and show a property listing with its photo, price, facts and status.
- [`carousel`](references/components/carousel.md): Show photos one at a time on horizontal scroll snap, as the photo strip of a listing card or a full carousel with previous and next buttons and a count.
- [`charts`](references/components/charts.md): Bar, stacked bar, line and sparkline charts drawn from data as SVG, with a legend and a text alternative.
- [`choice`](references/components/choice.md): Choose any or one of a few options with native checkboxes and radio buttons, each inside its label.
- [`combobox`](references/components/combobox.md): Suggest areas and addresses as the user types, from the page's datalist or the application's asynchronous search, with focus kept in the input.
- [`context-menu`](references/components/context-menu.md): Offer contextual actions through a native popover.
- [`date`](references/components/date.md): Enter a date, time or date range with the browser's native inputs, styled as fields.
- [`dialog`](references/components/dialog.md): Review a consequential action in a native modal dialog.
- [`empty`](references/components/empty.md): Explain why a collection has no content and how to proceed.
- [`facts`](references/components/facts.md): Display stable details including financial and property information, with the four kinds of empty value kept apart.
- [`feedback`](references/components/feedback.md): Explain an outcome or recovery action in a static message whose status never rests on color alone.
- [`field`](references/components/field.md): Collect a labeled value with hint and error text, and validate a form the GOV.UK way: an error summary on submit, errors that clear as they are fixed.
- [`file`](references/components/file.md): Inspect a locally selected document before application upload.
- [`gallery`](references/components/gallery.md): Show a listing's photos: a hero of the lead photo beside the next two, a swipeable strip in narrow containers, or every photo grouped by room, each opening full screen in the photo viewer.
- [`hotspots`](references/components/hotspots.md): Mark numbered points on a floor or site plan, each opening a labelled detail, with the list of points as the plan's legend.
- [`icon`](references/components/icon.md): Draw a Lucide or custom real estate glyph from the icon sprite in the current text color, at 16, 20 or 24.
- [`identity`](references/components/identity.md): Summarize a person or organization and their relationship.
- [`matrix`](references/components/matrix.md): Compare two to four records across rows of attributes, with every row drawn on one shared scale and the best value named in words.
- [`navbar`](references/components/navbar.md): Put a site's or app's main destinations in its header, with a disclosure menu on a narrow header.
- [`navigation`](references/components/navigation.md): Locate the current view in a side rail and let a keyboard skip past repeated navigation.
- [`pagination`](references/components/pagination.md): Link to the pages of a long result, with the current page marked and a compact form on phones.
- [`panel`](references/components/panel.md): Group related content into a readable surface.
- [`panorama`](references/components/panorama.md): Look around a room in a spherical 360-degree view, with native scrolling room images as a fallback.
- [`popover`](references/components/popover.md): Open a small non-modal panel from a button with the native popover attribute, placed next to its button.
- [`progress`](references/components/progress.md): Show task completion without relying on color.
- [`property`](references/components/property.md): Present property information without assuming listing or map services.
- [`review`](references/components/review.md): Review work an AI agent did on someone's behalf: approve, edit or reject with the effect stated first, see what changed, see who produced it, and undo an approval.
- [`search`](references/components/search.md): A search input in a pill with a search icon, a clear button and an optional submit button, legible on glass.
- [`segmented`](references/components/segmented.md): Pick one of two to five views or modes from a single track of segments, built from native radio buttons.
- [`select`](references/components/select.md): Choose one option using native keyboard and form behavior, with a styled picker where the browser supports appearance: base-select.
- [`sheet`](references/components/sheet.md): Slide a panel over the page: a draggable bottom sheet on a phone, a drawer on a wider screen, inline content without a script.
- [`skeleton`](references/components/skeleton.md): Hold the layout of content on its way with placeholder shapes, and time loading indicators so fast answers never flash.
- [`slider`](references/components/slider.md): Choose a value in a range with a native range input, with a 44px hit area on touch screens.
- [`stats`](references/components/stats.md): Show a few headline numbers with their change and the period it compares, including the four kinds of empty value.
- [`status`](references/components/status.md): Label a record with a short tag; a status tag carries a colored edge and its line-icon status marker as well as its color.
- [`switch`](references/components/switch.md): Turn a setting on or off at once with a native checkbox exposed as a switch.
- [`table`](references/components/table.md): Display comparable records with column and row semantics, and fit them to a narrow screen by one of two documented choices.
- [`tabs`](references/components/tabs.md): Show one of several related panels at a time, named by tabs, with every panel readable in order without a script.
- [`toast`](references/components/toast.md): Confirm an action in a short polite notice anchored to the window, with a real Undo button.
- [`tooltip`](references/components/tooltip.md): Describe a control in a few words on hover and keyboard focus, without ever holding information a person needs.
- [`tour`](references/components/tour.md): Embed a 3D tour or walkthrough behind a poster, so nothing from the tour's site loads until the person asks.
- [`viewer`](references/components/viewer.md): Full-screen photo viewer in a native modal dialog: one photo at a time with a count on wider screens, a sheet of every photo grouped by room on phones.

## Patterns

- [`application-shell`](references/patterns/application-shell.md): Standard layout framework for Uniform web applications, including responsive navigation and workspace areas.
- [`calculator`](references/patterns/calculator.md): Estimate a monthly payment from price, down payment, rate and term, with a table of every part and the assumption behind it.
- [`component-states`](references/patterns/component-states.md): State examples are fixtures; only labeled interactions perform local actions.
- [`map-list`](references/patterns/map-list.md): Keep property selection and filtering consistent between an accessible list and a map.
- [`map-preview`](references/patterns/map-preview.md): A simple, read-only map embed for displaying a single property location.
- [`multi-step-intake`](references/patterns/multi-step-intake.md): Ask a short series of questions, one step at a time, with a review and an in-page confirmation.
- [`property-detail`](references/patterns/property-detail.md): One home on one page: photos, price and facts, the actions a buyer takes, and every section a decision needs, each reachable from an in-page navigation.
- [`searchable-collection`](references/patterns/searchable-collection.md): Combine search and status filters; announce result count; Clear restores all records and focuses search.
- [`status-dashboard`](references/patterns/status-dashboard.md): Lead with the one decision that cannot wait, then the figures, a ranked attention list, the next dates and who did what.

## Foundations

- [`atmosphere`](references/foundations/atmosphere.md): The optional animated contour background canvas.
- [`base`](references/foundations/base.md): Element defaults scoped to .u-root: text, links, focus and form cursors.
- [`brand-dot`](references/foundations/brand-dot.md): The brand dot: a drawn circle, never a typed period.
- [`glass`](references/foundations/glass.md): A translucent blurred surface for navigation bars, sheets and section backdrops. Frosted is the default, glass is opt-in per section, and solid is the fallback for browsers without backdrop blur, forced colors, reduced transparency and print.
- [`group-label`](references/foundations/group-label.md): The quiet name over a group of links or rows: sentence case, muted, no fill.
- [`layout`](references/foundations/layout.md): Token-driven composition: stacks, clusters, grids and sidebars that any block can sit in.
- [`media-object`](references/foundations/media-object.md): An icon beside a title and description: the one rule for every icon and text row.
- [`reset`](references/foundations/reset.md): Box sizing, the hidden attribute and reduced motion inside .u-root.
- [`site-shell`](references/foundations/site-shell.md): Sticky site header, page width and main spacing for documentation-style sites.
- [`theme`](references/foundations/theme.md): Semantic roles for every brand, mode and contrast level, generated into tokens.css from tokens/, and the status marker that gives each status role a shape and a glyph as well as a hue.
- [`type`](references/foundations/type.md): Headings, lede, eyebrow, meta, hint and code styles.
- [`utilities`](references/foundations/utilities.md): A deliberately small set of single-purpose classes.

Components and patterns are previews unless an entry says otherwise. Do not describe a preview as certified or stable.
