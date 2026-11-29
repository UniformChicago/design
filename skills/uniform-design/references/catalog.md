# Reference index

Choose an entry by purpose, then read its contract. Load markup only when implementing.

## Components

- [`activity`](components/activity.md): Display a sequence of labeled events.
- [`breadcrumbs`](components/breadcrumbs.md): Show where a page sits as links up its path, compact to one back link on a narrow screen.
- [`button`](components/button.md): Trigger an action or navigate using a correctly typed element: primary, quiet, danger, busy and icon-only.
- [`card`](components/card.md): Group one record on a surface, and show a property listing with its photo, price, facts and status.
- [`carousel`](components/carousel.md): Show photos one at a time on horizontal scroll snap, as the photo strip of a listing card or a full carousel with previous and next buttons and a count.
- [`charts`](components/charts.md): Bar, stacked bar, line and sparkline charts drawn from data as SVG, with a legend and a text alternative.
- [`choice`](components/choice.md): Choose any or one of a few options with native checkboxes and radio buttons, each inside its label.
- [`code-block`](components/code-block.md): Present selectable source or a command with optional copy actions and manual-copy recovery.
- [`combobox`](components/combobox.md): Suggest areas and addresses as the user types, from the page's datalist or the application's asynchronous search, with focus kept in the input.
- [`context-menu`](components/context-menu.md): Offer contextual actions through a native popover.
- [`date`](components/date.md): Enter a date, time or date range with the browser's native inputs, styled as fields.
- [`dialog`](components/dialog.md): Review a consequential action in a native modal dialog.
- [`empty`](components/empty.md): Explain why a collection has no content and how to proceed.
- [`facts`](components/facts.md): Display stable details including financial and property information, with the four kinds of empty value kept apart.
- [`feedback`](components/feedback.md): Explain an outcome or recovery action in a static message whose status never rests on color alone.
- [`field`](components/field.md): Collect a labeled value with hint and error text, and validate a form the GOV.UK way: an error summary on submit, errors that clear as they are fixed.
- [`file`](components/file.md): Inspect a locally selected document before application upload.
- [`gallery`](components/gallery.md): Show a listing's photos: a hero of the lead photo beside the next two, a swipeable strip in narrow containers, or every photo grouped by room, each opening full screen in the photo viewer.
- [`hotspots`](components/hotspots.md): Mark numbered points on a floor or site plan, each opening a labelled detail, with the list of points as the plan's legend.
- [`icon`](components/icon.md): Draw a Lucide or custom real estate glyph from the icon sprite in the current text color, at 16, 20 or 24.
- [`identity`](components/identity.md): Summarize a person or organization and their relationship.
- [`matrix`](components/matrix.md): Compare two to four records across rows of attributes, with every row drawn on one shared scale and the best value named in words.
- [`navbar`](components/navbar.md): Put a site's or app's main destinations in its header, with a disclosure menu on a narrow header.
- [`navigation`](components/navigation.md): Locate the current view in a side rail and let a keyboard skip past repeated navigation.
- [`pagination`](components/pagination.md): Link to the pages of a long result, with the current page marked and a compact form on phones.
- [`panel`](components/panel.md): Group related content into a readable surface.
- [`panorama`](components/panorama.md): Look around a room in a spherical 360-degree view, with native scrolling room images as a fallback.
- [`popover`](components/popover.md): Open a small non-modal panel from a button with the native popover attribute, placed next to its button.
- [`progress`](components/progress.md): Show task completion without relying on color.
- [`property`](components/property.md): Present property information without assuming listing or map services.
- [`review`](components/review.md): Review work an AI agent did on someone's behalf: approve, edit or reject with the effect stated first, see what changed, see who produced it, and undo an approval.
- [`search`](components/search.md): A search input with shared smooth corners, a search icon, a clear button and an optional submit button, legible on glass.
- [`segmented`](components/segmented.md): Pick one of two to five views or modes from a single track of segments, built from native radio buttons.
- [`select`](components/select.md): Choose one option using native keyboard and form behavior, with a styled picker where the browser supports appearance: base-select.
- [`sheet`](components/sheet.md): Slide a panel over the page: a draggable bottom sheet on a phone, a drawer on a wider screen, inline content without a script.
- [`skeleton`](components/skeleton.md): Hold the layout of content on its way with placeholder shapes, and time loading indicators so fast answers never flash.
- [`slider`](components/slider.md): Choose a value in a range with a native range input, with a 44px hit area on touch screens.
- [`stats`](components/stats.md): Show a few headline numbers with their change and the period it compares, including the four kinds of empty value.
- [`status`](components/status.md): Short labels for listing facts and record status.
- [`switch`](components/switch.md): Turn a setting on or off at once with a native checkbox exposed as a switch.
- [`table`](components/table.md): Display comparable records with column and row semantics, and fit them to a narrow screen by one of two documented choices.
- [`tabs`](components/tabs.md): Show one of several related panels at a time, named by tabs, with every panel readable in order without a script.
- [`toast`](components/toast.md): Confirm an action in a short polite notice anchored to the window, with a real Undo button.
- [`tooltip`](components/tooltip.md): Describe a control in a few words on hover and keyboard focus, without ever holding information a person needs.
- [`tour`](components/tour.md): Embed a 3D tour or walkthrough behind a poster, so nothing from the tour's site loads until the person asks.
- [`viewer`](components/viewer.md): Full-screen photo viewer in a native modal dialog: one photo at a time with a count on wider screens, a sheet of every photo grouped by room on phones.

## Patterns

- [`application-shell`](patterns/application-shell.md): Standard layout framework for Uniform web applications, including responsive navigation and workspace areas.
- [`calculator`](patterns/calculator.md): Estimate a monthly payment from price, down payment, rate and term, with a table of every part and the assumption behind it.
- [`component-states`](patterns/component-states.md): State examples are fixtures; only labeled interactions perform local actions.
- [`map-list`](patterns/map-list.md): Keep property selection and filtering consistent between an accessible list and a map.
- [`map-preview`](patterns/map-preview.md): A simple, read-only map embed for displaying a single property location.
- [`multi-step-intake`](patterns/multi-step-intake.md): Ask a short series of questions, one step at a time, with a review and an in-page confirmation.
- [`property-detail`](patterns/property-detail.md): One home on one page: photos, price and facts, the actions a buyer takes, and every section a decision needs, each reachable from an in-page navigation.
- [`searchable-collection`](patterns/searchable-collection.md): Combine search and status filters; announce result count; Clear restores all records and focuses search.
- [`status-dashboard`](patterns/status-dashboard.md): Lead with the one decision that cannot wait, then the figures, a ranked attention list, the next dates and who did what.

## Foundations

- [`atmosphere`](foundations/atmosphere.md): The optional animated contour background canvas.
- [`base`](foundations/base.md): Element defaults scoped to .u-root: text, links, focus and form cursors.
- [`brand-dot`](foundations/brand-dot.md): The brand dot: a drawn circle, never a typed period.
- [`corner`](foundations/corner.md): Smooth corners with a rounded fallback; components retain ownership of shape and nested geometry.
- [`glass`](foundations/glass.md): A translucent blurred surface for navigation bars, sheets and section backdrops. Frosted is the default, glass is opt-in per section, and solid is the fallback for browsers without backdrop blur, forced colors, reduced transparency and print.
- [`group-label`](foundations/group-label.md): The quiet name over a group of links or rows: sentence case, muted, no fill.
- [`layout`](foundations/layout.md): Token-driven composition: stacks, clusters, grids and sidebars that any block can sit in.
- [`media-object`](foundations/media-object.md): An icon beside a title and description: the one rule for every icon and text row.
- [`overflow`](foundations/overflow.md): A bounded native scrolling surface with focus clearance, without changing the controls inside.
- [`reset`](foundations/reset.md): Box sizing, the hidden attribute and reduced motion inside .u-root.
- [`site-shell`](foundations/site-shell.md): Sticky site header, page width and main spacing for documentation-style sites.
- [`theme`](foundations/theme.md): Semantic roles for every brand, mode and contrast level, generated into tokens.css from tokens/, and the status marker that gives each status role a shape and a glyph as well as a hue.
- [`type`](foundations/type.md): Headings, lede, eyebrow, meta, hint and code styles.
- [`utilities`](foundations/utilities.md): A deliberately small set of single-purpose classes.
