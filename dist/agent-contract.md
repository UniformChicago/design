# Uniform Design agent contract

Package version: 0.3.3. Schema: 1.1.0.

Read catalog.json for machine-readable contracts and exact markup. These are preview contracts.

- Use semantic --u-* variables and documented u-* classes.
- Use the native element that supplies the required semantics.
- Use textContent for user-controlled values.
- Do not assume a preview component is certified or stable.
- Keep application policy and server authorization out of the design package.
- Pages follow the device's light or dark setting; set data-u-theme to force a mode for an element and everything inside it.
- Status uses a meaning role (success, warning, danger, info) with its u-status marker and words, never color alone.
- Use the shared corner policy: components own their shape; custom surfaces use u-corner. Scale nominal radius tokens once through --u-corner-scale before nesting adjustments. Preserve genuine circles and flush edges; use the round or square variants when appropriate.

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
        <button type="button" class="u-button" data-u-dialog-open="tour-dialog" hidden>Review the request</button>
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

## activity: Activity timeline

Display a sequence of labeled events.

### Use when

You show what happened to a deal or a task in the order it happened, each with its time.

### Use instead

- `table` when people need to sort, filter or compare many events by column.
- `status` when you show only the present state, not the history that led to it.

### Where it lives

The history on a listing or an offer (price changes, showings, status moves) and the to-do list of a transaction.

### What it balances

- A long history is useful, but the newest or most important event must be easy to find.
- A timestamp says when it happened; a due date says when it must happen, and mixing them misleads.
- Every event needs a label that makes sense without the others around it.

### Used inside

`status-dashboard`

### When not to use it

- For a state that holds now: show a status instead.
- For records people sort or filter: a table reads faster.
- For a feed that needs paging or grouping: the kit does not sort or page, so your code must.

Maturity: preview. States: populated, empty.

- Use real timestamps in applications and distinguish them from due dates.

Dependencies: design.css.

Customization: Event labels, Descriptions, Times.

Limitations: Events appear in the order the markup gives them; the kit does not sort, group or page them. Timestamps are text you supply; the kit does not format or localize them.

```html
<h3 class="u-section-heading">Timelines</h3>
<ol class="u-activity">
  <li>
    <strong>Event completed</strong>
    <p>Uploaded the necessary forms</p>
    <small>Today, 9:00 AM</small>
  </li>
  <li>
    <strong>Event started</strong>
    <p>Initial processing</p>
    <small>Yesterday</small>
  </li>
</ol>

<h3 class="u-section-heading">Task Lists</h3>
<ul class="u-task-list">
  <li>
    <div>
      <strong>Complete application</strong>
      <p class="u-hint">Required before next steps</p>
    </div>
    <span class="u-tag u-tag--ok">Done</span>
  </li>
  <li>
    <div>
      <strong>Sign agreements</strong>
      <p class="u-hint">Awaiting signature</p>
    </div>
    <span class="u-tag u-tag--warn">Pending</span>
  </li>
</ul>
```

## breadcrumbs: Breadcrumbs

Show where a page sits as links up its path, compact to one back link on a narrow screen.

### Use when

People are several levels deep and need to see the path and climb back up one level.

### Use instead

- `navigation` when the destinations are the app's main sections, shown as a side rail.
- `navbar` when the destinations are the site's top-level pages in the header.
- `tabs` when the choices are views of the same page, not places above it.

### Where it lives

A listing page under its city and neighborhood, or a document inside a transaction folder.

### What it balances

- The whole path helps orientation, but a phone has room for one step up.
- The last item names where you are, so the page heading must say the same thing.
- The trail is written by the page, not read from where the person came from.

### When not to use it

- For switching between sections of an app: use navigation or a navbar.
- For a flat site with one level: a plain back link is enough.
- For steps in a flow: a progress indicator shows order better.

Maturity: preview. States: default, current, compact, long-content, right-to-left.

- Use <nav class="u-breadcrumbs" aria-label="Breadcrumb"> around an <ol> of links; the last item is the current page with aria-current="page".
- Separators are drawn chevrons that turn with the writing direction and are never read aloud; do not type separator characters.
- Below 30rem of its own width only the parent shows, as a back link with a leading chevron, so the page heading must name the current page.

Dependencies: design.css.

Customization: Links, Labels.

Limitations: The trail is written by the page; the kit does not read the URL. Screen reader (VoiceOver, NVDA) and real-device passes are not recorded yet.

```html
<nav class="u-breadcrumbs" aria-label="Breadcrumb">
  <ol>
    <li><a href="#home">Home</a></li>
    <li><a href="#listings">Listings</a></li>
    <li><a href="#area">Example area</a></li>
    <li><a aria-current="page">Example listing</a></li>
  </ol>
</nav>
```

## button: Actions

Trigger an action or navigate using a correctly typed element: primary, quiet, danger, busy and icon-only.

### Use when

Someone needs to do something now, such as save, send or confirm, or to follow a clear call to action.

### Use instead

- `switch` when it turns one setting on or off and stays that way.
- `segmented` when it picks one view out of a few.
- `navbar` when it only moves to another page: use a link, as the header navigation does.
- `context-menu` when there are several secondary actions for one item and no room for each.

### Where it lives

Save a search, request a showing, submit an offer, retry a failed load: every action a person takes in the product.

### What it balances

- One main action per view must stand out, yet every action must stay reachable.
- A busy or blocked button should say why, but stay focusable so people can find out.
- An icon alone saves space but hides the meaning from anyone who cannot guess it.

### Used inside

`code-block`, `component-states`, `dialog`, `empty`, `map-list`, `multi-step-intake`, `property-detail`, `review`, `search`, `searchable-collection`, `sheet`, `site-shell`, `table`, `toast`, `viewer`

### When not to use it

- For going to another page: use a link, not a button.
- For a setting that stays on or off: use a switch.
- For a destructive action with no confirmation: pair it with a dialog first.

Maturity: preview. States: default, hover, pressed, focus, quiet, danger, disabled, busy, long label.

- Use a button for actions and an anchor for navigation.
- Set type=button outside submission actions.
- Keep a visible label or accessible name; an icon button (u-icon-button) takes aria-label and an aria-hidden icon. It is a 44px rounded square with a 20px icon; over a photo or map add u-icon-button--overlay for a solid fill and rim. Every close, previous, next and zoom button is this one component.
- Explain a disabled action next to it, or prefer aria-disabled with an explanation so the button stays focusable.
- Busy: keep the button focusable with aria-busy="true" and aria-disabled="true" (not the disabled attribute), ignore repeat activations while busy, and explain the state in a nearby role=status element.
- Use u-button--danger for destructive actions and say what is destroyed in the label.

Dependencies: design.css.

Customization: Variants: u-button--quiet, u-button--danger, u-icon-button, u-icon-button--overlay, Density: data-u-density="compact" on any container, Labels and icons (u-icon).

Limitations: CSS styles the busy state but cannot stop repeat activations; ignore them in script, as UniformInteractions does for forms marked data-u-validate and for multi-step forms. No screen-reader (VoiceOver, NVDA) or real-device pass is recorded yet.

```html
<div class="u-cluster">
  <a class="u-button" href="#buttons">Request a tour</a>
  <button class="u-button u-button--quiet" type="button">Share listing</button>
  <button class="u-button u-button--danger" type="button">Delete draft</button>
  <button class="u-icon-button" type="button" aria-label="Save to favorites">
    <svg class="u-icon u-icon--20" aria-hidden="true"><use href="dist/icons.svg#u-icon-heart" /></svg>
  </button>
</div>
<div class="u-cluster">
  <button class="u-button" type="button" aria-busy="true" aria-disabled="true" aria-describedby="buttons-status">
    Saving…
  </button>
  <span class="u-hint" id="buttons-status" role="status">Saving your changes.</span>
  <button class="u-button" type="button" disabled>Submit</button>
  <span class="u-hint">Submit is available once every section is complete.</span>
</div>
```

## card: Card and listing card

Group one record on a surface, and show a property listing with its photo, price, facts and status.

### Use when

You show one home or one record as a tile that people scan in a list and open with a single tap.

### Use instead

- `facts` when the home is already open and its details need a plain list, not a tile.
- `table` when people compare many records by column and sort them.
- `panel` when you group a few lines of text that are not a record, such as a note or a checklist.

### Where it lives

Search results, saved homes, map lists and similar listings: places where buyers scan homes.

### What it balances

- The photo sells the home, but the price and status must still read when the photo is missing.
- The whole tile is one target, yet save and menu buttons must keep their own taps.
- Every tile in a row should look alike, while listings differ in how much they have to say.

### Contains

`status`

### Used inside

`layout`, `map-list`, `property-detail`

### When not to use it

- For a home that is already open: use its detail page and a facts list.
- For comparing numbers across many homes: a table reads faster.
- As a button: a card with no link or action is just a panel.

Maturity: preview. States: default, selected, saved, unavailable, loading, image-failed, long-content, horizontal.

- Use an article.u-card with optional u-card__media and a u-card__body. Pick the title heading level for the page outline; u-card__title keeps its type at any level.
- A listing reads photo, price and status, facts, linked title, then neighborhood. Put price and status in u-card__head and one written fact per u-card__facts li. Unknown prices are words, not zero; format.js is optional.
- Use one u-card__link inside the title. Its cover makes the whole card the link. Independent controls need u-card__action to sit above that cover; photo controls belong in u-card__tools. Never nest buttons or links inside the title link.
- The media ratio is --u-card-ratio, default 4 / 3. An img needs meaningful alt, width, height and loading="lazy". A missing or failed photo can use u-card__placeholder with an optional aria-hidden svg.u-card__placeholder-art and a real text label. Replacing the placeholder keeps the reserved box.
- Status is a u-tag.u-card__status below the photo: Active uses u-tag--ok, Pending u-tag--warn, Under contract u-tag--info, others a plain tag. u-card__sample applies only to sample or AI-generated photos: put its label outside the image or use a page footnote. With real photographs use no tag. Placeholders need no sample label.
- Selected is data-u-state="selected" plus visible u-card__selected text. Saved is aria-pressed="true" on a u-card__action whose accessible Save name stays unchanged. Unavailable is data-u-state="unavailable" plus a tag explaining why; its title link remains usable. Loading is aria-busy="true" with a Loading title.
- Your application owns state changes: update saved state after settlement, retain it on failure and announce the error. Selection is independent of saving. Replace loading content and clear aria-busy when ready; ignore late results for a replaced or removed record. The example shows static specimens, not persistence.
- u-card--horizontal targets a photo width of 32% between 180px and 320px. Beside details, its image fills the full row height; narrow containers wrap details below a 16:10 photo. Supply listing-photo.webp (your image); the docs sample is not bundled. Loading and failed-photo examples use placeholders.

Dependencies: design.css, icons.svg (only for icon actions), format.js (only to format a price).

Customization: Content, --u-card-ratio (default 4 / 3), u-card--horizontal, data-u-density on an ancestor (body padding).

Limitations: The static card has no save service, image-error handler or mount/dispose lifecycle. Your application supplies persistence, async recovery and media replacement. A card has one primary destination. Independent actions remain controls above its link cover; unavailable is not disabled.

```html
<!-- Supply your listing-photo.webp and property URL. The docs preview uses an AI-generated sample; no photo is bundled in the package. Your application owns saving/loading. -->
<div data-card-examples>
  <article class="u-card">
    <div class="u-card__media">
      <img
        src="listing-photo.webp"
        alt="AI-generated architectural illustration of a residential building"
        width="480"
        height="320"
        loading="lazy"
      />
      <div class="u-card__tools">
        <button
          type="button"
          class="u-icon-button u-icon-button--overlay u-card__action"
          aria-label="Save The Charcoal &amp; Brick Rowhouse"
          aria-pressed="false"
        >
          <svg class="u-icon" aria-hidden="true"><use href="dist/icons.svg#u-icon-bookmark" /></svg>
        </button>
      </div>
    </div>
    <div class="u-card__body">
      <div class="u-card__head">
        <p class="u-card__price">$765,000</p>
        <span class="u-tag u-card__status u-tag--ok">Active</span>
      </div>
      <ul class="u-card__facts">
        <li>3 <abbr title="bedrooms">bd</abbr></li>
        <li>2.5 <abbr title="bathrooms">ba</abbr></li>
        <li>2,100 sq ft</li>
      </ul>
      <h3 class="u-card__title">
        <a class="u-card__link" href="#card-listing-destination">The Charcoal &amp; Brick Rowhouse</a>
      </h3>
      <p class="u-card__meta">Canal District</p>
      <span class="u-card__sample">AI-generated sample</span>
    </div>
  </article>
  <template data-card-case="selected">
    <article class="u-card" data-u-state="selected">
      <div class="u-card__media">
        <img
          src="listing-photo.webp"
          alt="AI-generated architectural illustration of a residential building"
          width="480"
          height="320"
          loading="lazy"
        />
        <div class="u-card__tools">
          <button
            type="button"
            class="u-icon-button u-icon-button--overlay u-card__action"
            aria-label="Save The Charcoal &amp; Brick Rowhouse"
            aria-pressed="false"
          >
            <svg class="u-icon" aria-hidden="true"><use href="dist/icons.svg#u-icon-bookmark" /></svg>
          </button>
        </div>
      </div>
      <div class="u-card__body">
        <div class="u-card__head">
          <p class="u-card__price">$765,000</p>
          <span class="u-tag u-card__status u-tag--ok">Active</span>
        </div>
        <ul class="u-card__facts">
          <li>3 <abbr title="bedrooms">bd</abbr></li>
          <li>2.5 <abbr title="bathrooms">ba</abbr></li>
          <li>2,100 sq ft</li>
        </ul>
        <h3 class="u-card__title">
          <a class="u-card__link" href="#card-listing-destination">The Charcoal &amp; Brick Rowhouse</a>
        </h3>
        <p class="u-card__meta">Canal District <span class="u-card__selected">· Selected</span></p>
        <span class="u-card__sample">AI-generated sample</span>
      </div>
    </article>
  </template>
  <template data-card-case="saved">
    <article class="u-card">
      <div class="u-card__media">
        <img
          src="listing-photo.webp"
          alt="AI-generated architectural illustration of a residential building"
          width="480"
          height="320"
          loading="lazy"
        />
        <div class="u-card__tools">
          <button
            type="button"
            class="u-icon-button u-icon-button--overlay u-card__action"
            aria-label="Save The Charcoal &amp; Brick Rowhouse"
            aria-pressed="true"
          >
            <svg class="u-icon" aria-hidden="true"><use href="dist/icons.svg#u-icon-bookmark" /></svg>
          </button>
        </div>
      </div>
      <div class="u-card__body">
        <div class="u-card__head">
          <p class="u-card__price">$765,000</p>
          <span class="u-tag u-card__status u-tag--ok">Active</span>
        </div>
        <ul class="u-card__facts">
          <li>3 <abbr title="bedrooms">bd</abbr></li>
          <li>2.5 <abbr title="bathrooms">ba</abbr></li>
          <li>2,100 sq ft</li>
        </ul>
        <h3 class="u-card__title">
          <a class="u-card__link" href="#card-listing-destination">The Charcoal &amp; Brick Rowhouse</a>
        </h3>
        <p class="u-card__meta">Canal District</p>
        <span class="u-card__sample">AI-generated sample</span>
      </div>
    </article>
  </template>
  <template data-card-case="unavailable">
    <article class="u-card" data-u-state="unavailable">
      <div class="u-card__media">
        <img
          src="listing-photo.webp"
          alt="AI-generated architectural illustration of a residential building"
          width="480"
          height="320"
          loading="lazy"
        />
        <div class="u-card__tools">
          <button
            type="button"
            class="u-icon-button u-icon-button--overlay u-card__action"
            aria-label="Save The Charcoal &amp; Brick Rowhouse"
            aria-pressed="false"
          >
            <svg class="u-icon" aria-hidden="true"><use href="dist/icons.svg#u-icon-bookmark" /></svg>
          </button>
        </div>
      </div>
      <div class="u-card__body">
        <div class="u-card__head">
          <p class="u-card__price">$765,000</p>
          <span class="u-tag u-card__status">Off market</span>
        </div>
        <ul class="u-card__facts">
          <li>3 <abbr title="bedrooms">bd</abbr></li>
          <li>2.5 <abbr title="bathrooms">ba</abbr></li>
          <li>2,100 sq ft</li>
        </ul>
        <h3 class="u-card__title">
          <a class="u-card__link" href="#card-listing-destination">The Charcoal &amp; Brick Rowhouse</a>
        </h3>
        <p class="u-card__meta">Canal District</p>
        <span class="u-card__sample">AI-generated sample</span>
      </div>
    </article>
  </template>
  <template data-card-case="loading">
    <article class="u-card" aria-busy="true">
      <div class="u-card__media">
        <div class="u-card__placeholder">
          <svg class="u-card__placeholder-art" viewBox="0 0 96 64" aria-hidden="true">
            <path d="M12 54V26L48 8l36 18v28H12Z M36 54V36h24v18 M22 30h10v10H22Z M64 30h10v10H64Z" /></svg
          ><span>Loading photo…</span>
        </div>
      </div>
      <div class="u-card__body">
        <h3 class="u-card__title">Loading listing…</h3>
        <p class="u-card__meta">Details will appear here.</p>
      </div>
    </article>
  </template>
  <template data-card-case="image-failed">
    <article class="u-card">
      <div class="u-card__media">
        <div class="u-card__placeholder">
          <svg class="u-card__placeholder-art" viewBox="0 0 96 64" aria-hidden="true">
            <path d="M12 54V26L48 8l36 18v28H12Z M36 54V36h24v18 M22 30h10v10H22Z M64 30h10v10H64Z" /></svg
          ><span>Photo unavailable</span>
        </div>
        <div class="u-card__tools">
          <button
            type="button"
            class="u-icon-button u-icon-button--overlay u-card__action"
            aria-label="Save The Charcoal &amp; Brick Rowhouse"
            aria-pressed="false"
          >
            <svg class="u-icon" aria-hidden="true"><use href="dist/icons.svg#u-icon-bookmark" /></svg>
          </button>
        </div>
      </div>
      <div class="u-card__body">
        <div class="u-card__head">
          <p class="u-card__price">$765,000</p>
          <span class="u-tag u-card__status u-tag--ok">Active</span>
        </div>
        <ul class="u-card__facts">
          <li>3 <abbr title="bedrooms">bd</abbr></li>
          <li>2.5 <abbr title="bathrooms">ba</abbr></li>
          <li>2,100 sq ft</li>
        </ul>
        <h3 class="u-card__title">
          <a class="u-card__link" href="#card-listing-destination">The Charcoal &amp; Brick Rowhouse</a>
        </h3>
        <p class="u-card__meta">Canal District</p>
      </div>
    </article>
  </template>
  <template data-card-case="long-content">
    <article class="u-card">
      <div class="u-card__media">
        <img
          src="listing-photo.webp"
          alt="AI-generated architectural illustration of a residential building"
          width="480"
          height="320"
          loading="lazy"
        />
        <div class="u-card__tools">
          <button
            type="button"
            class="u-icon-button u-icon-button--overlay u-card__action"
            aria-label="Save The Charcoal &amp; Brick Rowhouse"
            aria-pressed="false"
          >
            <svg class="u-icon" aria-hidden="true"><use href="dist/icons.svg#u-icon-bookmark" /></svg>
          </button>
        </div>
      </div>
      <div class="u-card__body">
        <div class="u-card__head">
          <p class="u-card__price">$765,000</p>
          <span class="u-tag u-card__status u-tag--ok">Active</span>
        </div>
        <ul class="u-card__facts">
          <li>3 <abbr title="bedrooms">bd</abbr></li>
          <li>2.5 <abbr title="bathrooms">ba</abbr></li>
          <li>2,100 sq ft</li>
        </ul>
        <h3 class="u-card__title">
          <a class="u-card__link" href="#card-listing-destination"
            >The Charcoal &amp; Brick Rowhouse — courtyard entrance beyond the north pedestrian walkway</a
          >
        </h3>
        <p class="u-card__meta">Canal District</p>
        <span class="u-card__sample">AI-generated sample</span>
      </div>
    </article>
  </template>
  <template data-card-case="horizontal">
    <article class="u-card u-card--horizontal">
      <div class="u-card__media">
        <img
          src="listing-photo.webp"
          alt="AI-generated architectural illustration of a residential building"
          width="480"
          height="320"
          loading="lazy"
        />
        <div class="u-card__tools">
          <button
            type="button"
            class="u-icon-button u-icon-button--overlay u-card__action"
            aria-label="Save The Charcoal &amp; Brick Rowhouse"
            aria-pressed="false"
          >
            <svg class="u-icon" aria-hidden="true"><use href="dist/icons.svg#u-icon-bookmark" /></svg>
          </button>
        </div>
      </div>
      <div class="u-card__body">
        <div class="u-card__head">
          <p class="u-card__price">$765,000</p>
          <span class="u-tag u-card__status u-tag--ok">Active</span>
        </div>
        <ul class="u-card__facts">
          <li>3 <abbr title="bedrooms">bd</abbr></li>
          <li>2.5 <abbr title="bathrooms">ba</abbr></li>
          <li>2,100 sq ft</li>
        </ul>
        <h3 class="u-card__title">
          <a class="u-card__link" href="#card-listing-destination">The Charcoal &amp; Brick Rowhouse</a>
        </h3>
        <p class="u-card__meta">Canal District</p>
        <span class="u-card__sample">AI-generated sample</span>
      </div>
    </article>
  </template>
  <span id="card-listing-destination" class="u-sr"
    >Example listing destination. Use your property URL in a real site.</span
  >
</div>
```

## carousel: Carousel

Show photos one at a time on horizontal scroll snap, as the photo strip of a listing card or a full carousel with previous and next buttons and a count.

### Use when

You show a few photos one at a time in a small space and people swipe or step through them.

### Use instead

- `gallery` when the photos should be seen together, with a lead photo and the rest in a grid.
- `viewer` when one photo should fill the screen with zoom and a count.
- `card` when the photos are only the cover of a listing in a list.

### Where it lives

The photo strip on a listing card in search results, and the photo reel at the top of a listing page.

### What it balances

- Swiping is quick, but nothing says how many photos there are unless a count is shown.
- Photos should be large, yet the next one must hint that it is there.
- Buttons help mouse and keyboard users, but clutter a small card.

### Used inside

`property`

### When not to use it

- For a full set of photos grouped by room: use a gallery.
- For content that is not photos: use tabs or a list, since a carousel hides the rest.
- For anything that must be read: do not hide it in a slide.

Maturity: preview. States: first, middle, last, single photo, failed photo, right to left.

- The plain form is a figure.u-carousel with the images directly inside it, for a listing card.
- The full form is a section.u-carousel marked data-u-carousel with an aria-label, a focusable u-carousel__track (tabindex=0) of u-carousel__slide figures, previous and next buttons with aria-labels and hidden, and an empty hidden u-carousel__count. Without script the track swipes and scrolls with the arrow keys and the buttons stay hidden.
- The script shows the buttons and the count ("2 of 5", a polite live region), names each slide figure by its place, mirrors the arrow keys in right-to-left text and adds Home and End. A button at either end is aria-disabled and keeps focus.
- Add data-u-viewer="<dialog id>" and wrap each img in a link (u-carousel__open) to open the photos full screen.

Dependencies: design.css, widgets.css (for the viewer), behaviors/core.js, behaviors/carousel.js, behaviors/gallery.js (for failed photos), behaviors/viewer.js (to open photos full screen), UniformInteractions.mount(document).

Customization: --u-carousel-ratio, Strings: carousel.slide, gallery.error.

Limitations: It never advances by itself. No screen-reader (VoiceOver, NVDA) or real-device pass is recorded yet.

```html
<section
  class="u-carousel"
  data-u-carousel
  data-u-viewer="photo-viewer"
  aria-label="Photos of the sample house"
>
  <div class="u-carousel__track" tabindex="0">
    <figure class="u-carousel__slide">
      <a class="u-carousel__open" href="/design/gallery/img/house_exterior.jpg"
        ><img
          src="/design/gallery/img/house_exterior.jpg"
          alt="Front of a modern house at dusk"
          width="800"
          height="446"
      /></a>
      <figcaption>Exterior</figcaption>
    </figure>
    <figure class="u-carousel__slide">
      <a class="u-carousel__open" href="/design/gallery/img/modern_interior.jpg"
        ><img
          src="/design/gallery/img/modern_interior.jpg"
          alt="Living room with tall windows"
          width="800"
          height="446"
          loading="lazy"
      /></a>
      <figcaption>Living room</figcaption>
    </figure>
    <figure class="u-carousel__slide">
      <a class="u-carousel__open" href="/design/gallery/img/outdoor_space.jpg"
        ><img
          src="/design/gallery/img/outdoor_space.jpg"
          alt="Covered patio beside a lawn"
          width="800"
          height="446"
          loading="lazy"
      /></a>
      <figcaption>Outdoor space</figcaption>
    </figure>
  </div>
  <button
    type="button"
    class="u-icon-button u-icon-button--overlay u-carousel__nav u-carousel__nav--prev"
    aria-label="Previous photo"
    hidden
  >
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
      <path d="M15 18l-6-6 6-6" />
    </svg>
  </button>
  <button
    type="button"
    class="u-icon-button u-icon-button--overlay u-carousel__nav u-carousel__nav--next"
    aria-label="Next photo"
    hidden
  >
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
      <path d="M9 18l6-6-6-6" />
    </svg>
  </button>
  <p class="u-carousel__count" hidden></p>
</section>
```

## charts: Charts

Bar, stacked bar, line and sparkline charts drawn from data as SVG, with a legend and a text alternative.

### Use when

You show how a few numbers compare or change over time, and people read the shape before the digits.

### Use instead

- `table` when exact values matter more than the shape.
- `stats` when one number and its change tell the whole story.
- `matrix` when you compare two to four homes across several attributes.
- `progress` when you show one task moving toward a finish.

### Where it lives

Price history of a home, median price by month for a neighborhood, a small trend beside a market number.

### What it balances

- A chart shows the shape at a glance, but cannot say each value as clearly as text.
- Color separates series, yet it can never be the only cue.
- A missing value must show as unknown, never as zero.
- Labels need room, so at a narrow width some must give way.

### When not to use it

- For one figure with its change: use stats.
- For exact lookup or sorting: use a table.
- For more than eight named series: split it into several charts to preserve individual names.

Maturity: preview. States: default, empty, thinned-labels, data-table, forced-colors, long-labels.

- Draw from data with charts.js: UniformCharts.draw(element, { type, title, labels, series }) for live data, or UniformCharts.render(spec) to write static SVG at build time. The rendered markup works without JavaScript.
- Types are bar, stacked and line; add spark: true to a line for a compact sparkline with its first, last, highest and lowest points labeled. Eight named series; additional series are summed into a neutral Other series (unknown inputs remain unknown); bars start at zero and take no negative values.
- A value of null is unknown, never zero: a line breaks with no vertex, a bar is not drawn, and a dash labeled Unknown (a title inside the text) stands where the mark would be; the aria-label and the data table say Unknown, and the scale comes from the known values. A stacked chart refuses null, since its total would be invented. With no known value at all the chart shows its No data state.
- The chart declares its scale in data-u-domain and data-u-range, and every value text carries data-u-states, the number it states. The lint (lintDesign, rule chart-honesty) checks these and nothing else: every rect and circle carries a numeric data-u-value inside the domain; each bar is as tall as its value, starts at zero and ends where its value puts it (a stacked bar on the sum of the segments below it); each point is at the y its value gives; every line vertex lies inside the plot and each point sits on a vertex of its own line; each value text states the value of the mark under it (a stack's total) and its digits read as that number to within one unit of the last digit; a mark may be missing only where a value text states data-u-states="unknown" (null). It does not check axis labels, colors, legends or the text alternative.
- Marks are scaled with the chart; text is drawn outside the scaled plot, so labels and values stay at the label type size at every width. Numbers are truncated to the digits shown, never rounded up, so a compact label reads 1.9K for 1,999.
- Labels never overlap. Each value or category text that would touch a more important one at a narrow width carries data-u-min, the chart's own width in rem (12 to 48, or 99 for never) below which the stylesheet does not draw it; the most important text (the largest value, the ends) is always drawn, and the rest thin out evenly as the chart narrows. The thinning is decided from the data when the chart is drawn, so it is the same in static markup and with scripts off. The aria-label states every value, and so does the data table.
- Add table: true to the spec for a data table in a native disclosure (details.u-chart__data) after the chart: the same numbers in a named, keyboard-reachable region, readable by table navigation. The summary is the control; it is focusable without scripts.
- Forced colors: series retain fill/outline or line-dash cues alongside the named legend and optional data table, and the legend carries the series name in text. Series colors are the chart roles, which the color engine keeps apart from each other and from the status roles under simulated color-vision deficiencies at the floors in tokens/system.json; a plot area never uses a status color.
- The svg is role img with an aria-label that states every value. Give each chart a visible caption that names the unit and the period.
- Label series with a legend; color is never the only cue. Series colors are tokens, never status colors; to change them set --u-series-1 to --u-series-8 and --u-series-other on the chart and on its legend.
- Format numbers with the spec format option (Intl.NumberFormat options); the locale comes from the nearest lang attribute. Override the built-in words with the strings option.

Dependencies: design.css, widgets.css, charts.js (only to draw from live data).

Customization: Data, Labels, Number format, --u-series-1, --u-series-2, --u-series-3, --u-series-4, --u-series-5, --u-series-6, --u-series-7, --u-series-8, --u-series-other, --u-chart-width.

Limitations: Eight named series plus Other and about a dozen categories; stacked bars label the total, not each segment. Hover details and zoom are not provided; every value is in the aria-label and, with table: true, in the data table. Thinning hides text by the chart's width, not by what is beside it on the page; at 12rem or narrower a chart keeps only its most important labels. The status-versus-chart color distance under simulated color-vision deficiencies has a no-regression floor, not a comfortable margin: the minimum measured chart/status gap exceeds the declared floor but can still look close for some deficiencies. Charts therefore never draw status colors and never rely on color alone. Plots are drawn left to right in every writing direction, as time axes usually are; the surrounding text, the data table and the comparison matrix follow the page direction.

```html
<div class="u-stack">
  <figure class="u-stack">
    <svg
      class="u-bar-chart"
      role="img"
      aria-label="Monthly commission revenue, thousands of dollars: Jan Revenue 40; Feb Revenue 75; Mar Revenue 55; Apr Revenue 90; May Revenue 60; Jun Revenue 50"
      data-u-domain="0 90"
      data-u-range="18 156"
    >
      <svg viewBox="0 0 320 180">
        <path class="u-bar-chart__axis" d="M8 156H312"></path>
        <rect
          class="u-bar-chart__bar"
          data-u-series="1"
          data-u-value="40"
          data-u-label="Revenue: Jan"
          x="15.6"
          y="94.67"
          width="35.47"
          height="61.33"
        ></rect>
        <rect
          class="u-bar-chart__bar"
          data-u-series="1"
          data-u-value="75"
          data-u-label="Revenue: Feb"
          x="66.27"
          y="41"
          width="35.47"
          height="115"
        ></rect>
        <rect
          class="u-bar-chart__bar"
          data-u-series="1"
          data-u-value="55"
          data-u-label="Revenue: Mar"
          x="116.93"
          y="71.67"
          width="35.47"
          height="84.33"
        ></rect>
        <rect
          class="u-bar-chart__bar"
          data-u-series="1"
          data-u-value="90"
          data-u-label="Revenue: Apr"
          x="167.6"
          y="18"
          width="35.47"
          height="138"
        ></rect>
        <rect
          class="u-bar-chart__bar"
          data-u-series="1"
          data-u-value="60"
          data-u-label="Revenue: May"
          x="218.27"
          y="64"
          width="35.47"
          height="92"
        ></rect>
        <rect
          class="u-bar-chart__bar"
          data-u-series="1"
          data-u-value="50"
          data-u-label="Revenue: Jun"
          x="268.93"
          y="79.33"
          width="35.47"
          height="76.67"
        ></rect>
      </svg>
      <text class="u-bar-chart__label" x="10.42%" y="86.67%">Jan</text>
      <text class="u-bar-chart__label" x="26.25%" y="86.67%" data-u-min="16">Feb</text>
      <text class="u-bar-chart__label" x="42.08%" y="86.67%">Mar</text>
      <text class="u-bar-chart__label" x="57.92%" y="86.67%" data-u-min="16">Apr</text>
      <text class="u-bar-chart__label" x="73.75%" y="86.67%" data-u-min="16">May</text>
      <text class="u-bar-chart__label" x="89.58%" y="86.67%">Jun</text>
      <text class="u-bar-chart__value" x="10.42%" y="52.59%" data-u-states="40">40</text>
      <text class="u-bar-chart__value" x="26.25%" y="22.78%" data-u-states="75">75</text>
      <text class="u-bar-chart__value" x="42.08%" y="39.82%" data-u-states="55">55</text>
      <text class="u-bar-chart__value" x="57.92%" y="10%" data-u-states="90">90</text>
      <text class="u-bar-chart__value" x="73.75%" y="35.56%" data-u-states="60">60</text>
      <text class="u-bar-chart__value" x="89.58%" y="44.07%" data-u-states="50">50</text>
    </svg>
    <details class="u-chart__data">
      <summary>Data table</summary>
      <div
        class="u-table"
        role="region"
        tabindex="0"
        aria-label="Monthly commission revenue, thousands of dollars"
      >
        <table>
          <caption class="u-sr">
            Monthly commission revenue, thousands of dollars
          </caption>
          <thead>
            <tr>
              <th scope="col">Category</th>
              <th scope="col" class="u-table__num">Revenue</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Jan</th>
              <td class="u-table__num">40</td>
            </tr>
            <tr>
              <th scope="row">Feb</th>
              <td class="u-table__num">75</td>
            </tr>
            <tr>
              <th scope="row">Mar</th>
              <td class="u-table__num">55</td>
            </tr>
            <tr>
              <th scope="row">Apr</th>
              <td class="u-table__num">90</td>
            </tr>
            <tr>
              <th scope="row">May</th>
              <td class="u-table__num">60</td>
            </tr>
            <tr>
              <th scope="row">Jun</th>
              <td class="u-table__num">50</td>
            </tr>
          </tbody>
        </table>
      </div>
    </details>
    <figcaption class="u-hint">
      Commission revenue by month, thousands of dollars. Bars start at zero.
    </figcaption>
  </figure>
  <figure class="u-stack">
    <svg
      class="u-bar-chart u-bar-chart--stacked"
      role="img"
      aria-label="Listings by quarter: Q1 Active 12, Pending 5, Closed 8; Q2 Active 15, Pending 7, Closed 9; Q3 Active 11, Pending 6, Closed 12; Q4 Active 18, Pending 9, Closed 10"
      data-u-domain="0 37"
      data-u-range="18 156"
      data-u-stack=""
    >
      <svg viewBox="0 0 320 180">
        <path class="u-bar-chart__axis" d="M8 156H312"></path>
        <rect
          class="u-bar-chart__bar"
          data-u-series="1"
          data-u-value="12"
          data-u-label="Active: Q1"
          x="19.4"
          y="111.24"
          width="53.2"
          height="44.76"
        ></rect>
        <rect
          class="u-bar-chart__bar"
          data-u-series="1"
          data-u-value="15"
          data-u-label="Active: Q2"
          x="95.4"
          y="100.05"
          width="53.2"
          height="55.95"
        ></rect>
        <rect
          class="u-bar-chart__bar"
          data-u-series="1"
          data-u-value="11"
          data-u-label="Active: Q3"
          x="171.4"
          y="114.97"
          width="53.2"
          height="41.03"
        ></rect>
        <rect
          class="u-bar-chart__bar"
          data-u-series="1"
          data-u-value="18"
          data-u-label="Active: Q4"
          x="247.4"
          y="88.86"
          width="53.2"
          height="67.14"
        ></rect>
        <rect
          class="u-bar-chart__bar"
          data-u-series="2"
          data-u-value="5"
          data-u-label="Pending: Q1"
          x="19.4"
          y="92.59"
          width="53.2"
          height="18.65"
        ></rect>
        <rect
          class="u-bar-chart__bar"
          data-u-series="2"
          data-u-value="7"
          data-u-label="Pending: Q2"
          x="95.4"
          y="73.95"
          width="53.2"
          height="26.11"
        ></rect>
        <rect
          class="u-bar-chart__bar"
          data-u-series="2"
          data-u-value="6"
          data-u-label="Pending: Q3"
          x="171.4"
          y="92.59"
          width="53.2"
          height="22.38"
        ></rect>
        <rect
          class="u-bar-chart__bar"
          data-u-series="2"
          data-u-value="9"
          data-u-label="Pending: Q4"
          x="247.4"
          y="55.3"
          width="53.2"
          height="33.57"
        ></rect>
        <rect
          class="u-bar-chart__bar"
          data-u-series="3"
          data-u-value="8"
          data-u-label="Closed: Q1"
          x="19.4"
          y="62.76"
          width="53.2"
          height="29.84"
        ></rect>
        <rect
          class="u-bar-chart__bar"
          data-u-series="3"
          data-u-value="9"
          data-u-label="Closed: Q2"
          x="95.4"
          y="40.38"
          width="53.2"
          height="33.57"
        ></rect>
        <rect
          class="u-bar-chart__bar"
          data-u-series="3"
          data-u-value="12"
          data-u-label="Closed: Q3"
          x="171.4"
          y="47.84"
          width="53.2"
          height="44.76"
        ></rect>
        <rect
          class="u-bar-chart__bar"
          data-u-series="3"
          data-u-value="10"
          data-u-label="Closed: Q4"
          x="247.4"
          y="18"
          width="53.2"
          height="37.3"
        ></rect>
      </svg>
      <text class="u-bar-chart__label" x="14.37%" y="86.67%">Q1</text>
      <text class="u-bar-chart__label" x="38.13%" y="86.67%">Q2</text>
      <text class="u-bar-chart__label" x="61.88%" y="86.67%">Q3</text>
      <text class="u-bar-chart__label" x="85.63%" y="86.67%">Q4</text>
      <text class="u-bar-chart__value" x="14.37%" y="34.87%" data-u-states="25">25</text>
      <text class="u-bar-chart__value" x="38.13%" y="22.43%" data-u-states="31">31</text>
      <text class="u-bar-chart__value" x="61.88%" y="26.58%" data-u-states="29">29</text>
      <text class="u-bar-chart__value" x="85.63%" y="10%" data-u-states="37">37</text>
    </svg>
    <ul class="u-legend">
      <li><span class="u-legend__swatch" data-u-series="1"></span>Active</li>
      <li><span class="u-legend__swatch" data-u-series="2"></span>Pending</li>
      <li><span class="u-legend__swatch" data-u-series="3"></span>Closed</li>
    </ul>
    <figcaption class="u-hint">
      Listings by quarter, stacked by status. Each stack is labeled with its total.
    </figcaption>
  </figure>
  <figure class="u-stack">
    <svg
      class="u-sparkline u-sparkline--plot"
      role="img"
      aria-label="Visits and inquiries by month: Jan Visits 120, Inquiries 30; Feb Visits 150, Inquiries 42; Mar Visits 135, Inquiries 38; Apr Visits 180, Inquiries 55; May Visits 210, Inquiries 61; Jun Visits 190, Inquiries 52"
      data-u-domain="0 210"
      data-u-range="18 156"
    >
      <svg viewBox="0 0 320 180">
        <path class="u-sparkline__axis" d="M8 156H312"></path>
        <path
          class="u-sparkline__line"
          data-u-series="1"
          d="M8 77.14L68.8 57.43L129.6 67.29L190.4 37.71L251.2 18L312 31.14"
        ></path>
        <circle
          class="u-sparkline__point"
          data-u-series="1"
          data-u-value="120"
          data-u-label="Visits: Jan"
          cx="8"
          cy="77.14"
          r="3"
        ></circle>
        <circle
          class="u-sparkline__point"
          data-u-series="1"
          data-u-value="150"
          data-u-label="Visits: Feb"
          cx="68.8"
          cy="57.43"
          r="3"
        ></circle>
        <circle
          class="u-sparkline__point"
          data-u-series="1"
          data-u-value="135"
          data-u-label="Visits: Mar"
          cx="129.6"
          cy="67.29"
          r="3"
        ></circle>
        <circle
          class="u-sparkline__point"
          data-u-series="1"
          data-u-value="180"
          data-u-label="Visits: Apr"
          cx="190.4"
          cy="37.71"
          r="3"
        ></circle>
        <circle
          class="u-sparkline__point"
          data-u-series="1"
          data-u-value="210"
          data-u-label="Visits: May"
          cx="251.2"
          cy="18"
          r="3"
        ></circle>
        <circle
          class="u-sparkline__point"
          data-u-series="1"
          data-u-value="190"
          data-u-label="Visits: Jun"
          cx="312"
          cy="31.14"
          r="3"
        ></circle>
        <path
          class="u-sparkline__line"
          data-u-series="2"
          d="M8 136.29L68.8 128.4L129.6 131.03L190.4 119.86L251.2 115.91L312 121.83"
        ></path>
        <circle
          class="u-sparkline__point"
          data-u-series="2"
          data-u-value="30"
          data-u-label="Inquiries: Jan"
          cx="8"
          cy="136.29"
          r="3"
        ></circle>
        <circle
          class="u-sparkline__point"
          data-u-series="2"
          data-u-value="42"
          data-u-label="Inquiries: Feb"
          cx="68.8"
          cy="128.4"
          r="3"
        ></circle>
        <circle
          class="u-sparkline__point"
          data-u-series="2"
          data-u-value="38"
          data-u-label="Inquiries: Mar"
          cx="129.6"
          cy="131.03"
          r="3"
        ></circle>
        <circle
          class="u-sparkline__point"
          data-u-series="2"
          data-u-value="55"
          data-u-label="Inquiries: Apr"
          cx="190.4"
          cy="119.86"
          r="3"
        ></circle>
        <circle
          class="u-sparkline__point"
          data-u-series="2"
          data-u-value="61"
          data-u-label="Inquiries: May"
          cx="251.2"
          cy="115.91"
          r="3"
        ></circle>
        <circle
          class="u-sparkline__point"
          data-u-series="2"
          data-u-value="52"
          data-u-label="Inquiries: Jun"
          cx="312"
          cy="121.83"
          r="3"
        ></circle>
      </svg>
      <text class="u-sparkline__label" x="2.5%" y="86.67%">Jan</text>
      <text class="u-sparkline__label" x="21.5%" y="86.67%" data-u-min="12">Feb</text>
      <text class="u-sparkline__label" x="40.5%" y="86.67%">Mar</text>
      <text class="u-sparkline__label" x="59.5%" y="86.67%" data-u-min="12">Apr</text>
      <text class="u-sparkline__label" x="78.5%" y="86.67%" data-u-min="12">May</text>
      <text class="u-sparkline__label" x="97.5%" y="86.67%">Jun</text>
      <text class="u-sparkline__value" x="2.5%" y="42.86%" data-u-states="120">Low 120</text>
      <text class="u-sparkline__value" x="78.5%" y="10%" data-u-states="210">High 210</text>
      <text class="u-sparkline__value" x="97.5%" y="17.3%" data-u-states="190" data-u-min="20">190</text>
      <text class="u-sparkline__value" x="2.5%" y="75.72%" data-u-states="30">Low 30</text>
      <text class="u-sparkline__value" x="78.5%" y="64.39%" data-u-states="61">High 61</text>
      <text class="u-sparkline__value" x="97.5%" y="67.68%" data-u-states="52" data-u-min="16">52</text>
    </svg>
    <ul class="u-legend">
      <li><span class="u-legend__swatch" data-u-series="1"></span>Visits</li>
      <li><span class="u-legend__swatch" data-u-series="2"></span>Inquiries</li>
    </ul>
    <figcaption class="u-hint">Visits and inquiries by month. The vertical scale starts at zero.</figcaption>
  </figure>
  <figure class="u-stack">
    <p class="u-meta">52 views in week 11, up from 10 in week 1</p>
    <svg
      class="u-sparkline"
      role="img"
      aria-label="Weekly views: Week 1 Views 10; Week 2 Views 18; Week 3 Views 14; Week 4 Views 28; Week 5 Views 24; Week 6 Views 44; Week 7 Views 34; Week 8 Views 48; Week 9 Views 40; Week 10 Views 46; Week 11 Views 52"
      data-u-domain="10 52"
      data-u-range="22 46"
    >
      <svg viewBox="0 0 240 56">
        <path
          class="u-sparkline__line"
          data-u-series="1"
          d="M20 46L40 41.43L60 43.71L80 35.71L100 38L120 26.57L140 32.29L160 24.29L180 28.86L200 25.43L220 22"
        ></path>
        <circle
          class="u-sparkline__point"
          data-u-series="1"
          data-u-value="10"
          data-u-label="Views: Week 1"
          cx="20"
          cy="46"
          r="3"
        ></circle>
        <circle
          class="u-sparkline__point"
          data-u-series="1"
          data-u-value="52"
          data-u-label="Views: Week 11"
          cx="220"
          cy="22"
          r="3"
        ></circle>
      </svg>
      <text class="u-sparkline__value" x="8.33%" y="82.14%" data-u-states="10">Low 10</text>
      <text class="u-sparkline__value" x="91.67%" y="39.29%" data-u-states="52">High 52</text>
    </svg>
    <figcaption class="u-hint">
      Weekly views. The first, last, highest and lowest points are labeled.
    </figcaption>
  </figure>
</div>
```

## choice: Checkbox and radio

Choose any or one of a few options with native checkboxes and radio buttons, each inside its label.

### Use when

People pick any number of options from a short list, or exactly one from a few, and all options should stay in view.

### Use instead

- `segmented` when one choice switches the view or the sort of what is on screen.
- `select` when there are many options and showing them all would crowd the form.
- `switch` when one setting turns on or off right away.

### Where it lives

Filters such as property types or must-have features, and answers on an intake form such as how you want to be contacted.

### What it balances

- Showing every option helps people compare, but a long list takes over the page.
- A big tappable label is easier to hit than a small box.
- Several options are one question, so the group needs one name and one error.

### Used inside

`calculator`, `multi-step-intake`

### When not to use it

- For more than about seven options: use a select or a combobox.
- For an immediate on or off setting: use a switch.
- For a view or sort that changes the page at once: segmented reads better.

Maturity: preview. States: default, checked, indeterminate, focus, disabled, invalid, long labels.

- Wrap each native input in a label (u-choice) so the words are part of the hit area.
- Group related choices in a fieldset (u-choice-group) with a legend.
- Put a group's error text in the fieldset and name it in the fieldset's aria-describedby while it shows.
- Use u-choice-group--plain when the fieldset sits inside an existing form or panel and does not need a second frame. Keep its native legend, label hit areas, hints and error messages.

Dependencies: design.css.

Customization: u-choice-group--stack (one per line), u-choice__hint (a line under one choice), Density: data-u-density="compact".

Limitations: The box and circle are the browser's own, tinted with accent-color; their exact drawing differs by browser. No screen-reader (VoiceOver, NVDA) or real-device pass is recorded yet.

```html
<fieldset class="u-choice-group">
  <legend>Property type</legend>
  <label class="u-choice"><input type="checkbox" name="choice-type" value="house" checked /> House</label>
  <label class="u-choice"><input type="checkbox" name="choice-type" value="condo" /> Condo</label>
  <label class="u-choice"><input type="checkbox" name="choice-type" value="townhouse" /> Townhouse</label>
  <label class="u-choice"><input type="checkbox" name="choice-type" value="land" disabled /> Land</label>
</fieldset>
<fieldset class="u-choice-group u-choice-group--stack">
  <legend>Financing</legend>
  <label class="u-choice"><input type="radio" name="choice-financing" value="mortgage" checked /> Mortgage</label>
  <span class="u-choice__hint">Pre-approval letter attached.</span>
  <label class="u-choice"><input type="radio" name="choice-financing" value="cash" /> Cash</label>
  <label class="u-choice"><input type="radio" name="choice-financing" value="other" /> Something else</label>
</fieldset>
```

## code-block: Code examples

Present selectable source or a command with optional copy actions and manual-copy recovery.

### Use when

You show source code or a command for someone to inspect and copy.

### Use instead

- `type` when code is a short inline fragment in a sentence.

### Where it lives

Documentation examples, install commands and source snippets beside reusable components.

### What it balances

- Source must stay exact while the frame fits narrow containers.
- Copy is convenient, but source remains reachable when permission or JavaScript is unavailable.

### Contains

`button`

### When not to use it

- For editable source: use a labelled textarea or editor.
- For executing code or commands.

Maturity: preview. States: default, command, wrapped, copy success, copy failure.

- Use native pre/code, tabindex=0 and an accessible name on each scrolling pre. Keep source text escaped; decoration must not alter its textContent.
- u-code-block__bar holds a language/title and optional actions; u-code-block__caption explains prerequisites. --command is one scrolling line, --wrap explicitly wraps source, --joined is flush inside another frame.
- Copy is optional. A button with data-u-copy="source-id" is hidden until UniformInteractions.mount(document). Use a u-code-block__copy-label span for text feedback, or the kit copy icon. Without scripts the source remains selectable.
- UniformInteractions.copyCode(button, sourceElementOrText, options) returns Promise<boolean>. options supports status (live region), locale, strings and valid() for an owning application revision. Textareas copy their value; other elements copy textContent. The API opens enclosing details and selects the source if clipboard and legacy copy fail.
- Disposing a mounted copy action cancels its feedback and ignores pending completions. Repeated activation replaces prior feedback; changed source ignores stale completion.

Dependencies: design.css, behaviors/core.js (optional), behaviors/code-block.js (optional).

Customization: --u-code-block-pad: content inset, --u-code-block-max-block: optional scroll height, u-code-block--command, --wrap and --joined.

Limitations: Read-only source, not a syntax highlighter, editor or command runner. Caller-owned syntax colors must preserve contrast; clipboard permission depends on the browser. No screen-reader or real-device verification recorded.

```html
<div class="u-stack">
  <section class="u-code-block" aria-label="HTML example">
    <div class="u-code-block__bar">
      <span>HTML</span
      ><button
        class="u-button u-button--quiet u-code-block__copy"
        type="button"
        data-u-copy="code-example-html"
        hidden
      >
        <span class="u-code-block__copy-label">Copy HTML</span>
      </button>
    </div>
    <pre
      tabindex="0"
      aria-label="HTML source"
    ><code id="code-example-html">&lt;button class="u-button" type="button"&gt;Save listing&lt;/button&gt;</code></pre>
    <p class="u-code-block__caption">Use your application’s save action.</p>
  </section>
  <div class="u-code-block u-code-block--command">
    <div class="u-code-block__bar"><span>sh</span></div>
    <pre tabindex="0" aria-label="Shell command"><code>node --version</code></pre>
  </div>
</div>
```

## combobox: Combobox

Suggest areas and addresses as the user types, from the page's datalist or the application's asynchronous search, with focus kept in the input.

### Use when

People type to find an area or address and pick a suggestion, or keep what they typed.

### Use instead

- `search` when people look for results across the product, not fill in one value.
- `select` when the list is short and fixed, and people should only pick from it.
- `field` when people type free text and nothing needs suggesting.

### Where it lives

The location box on a search, an address on a form, a neighborhood filter.

### What it balances

- Suggestions save typing, yet people must still be able to enter what they mean.
- Keyboard and screen reader users need the same picking as a mouse.
- Asking a server on every key press is slow, so requests wait for a pause.

### Contains

`search`

### Used inside

`multi-step-intake`

### When not to use it

- For a short fixed list: use a select.
- For searching a whole site: use search.
- For a value that must come only from a list: check it on the server, because typed text is allowed.

Maturity: preview. States: closed, suggestions, active option, loading, no matches, error, offline.

- Wrap a label and a u-search field in an element marked data-u-combobox. Give the input a datalist (list attribute) so it suggests and submits without script.
- The script takes over: role=combobox, aria-expanded, aria-controls and aria-activedescendant on the input, a listbox popup and a role=status line. Focus never leaves the input.
- Keys follow the APG combobox: Down and Up move through suggestions (Alt+Down opens without moving), Enter picks, Escape closes or else clears, Tab closes.
- For asynchronous suggestions listen to uniform:combobox-search and call detail.respond(promise) with a list of strings or { value, label, detail }; honor detail.signal. respond() delivers the results, not completion, which is why it is not the waitUntil(promise) hook of uniform:submit and uniform:review. A new input, Escape and dispose abort the request; a rejection shows combobox.error (combobox.offline when offline), an AbortError is silent, and a reply to an older query or one that arrives after cancel or dispose is dropped. Requests wait for a 250 ms pause; the loading line shows only after 400 ms; older replies are dropped.
- A pick dispatches uniform:combobox-select with { value, label } and fills a hidden input marked data-u-combobox-value.

Dependencies: design.css, behaviors/core.js, behaviors/popover.js, behaviors/combobox.js, UniformInteractions.mount(document).

Customization: Label and placeholder, Suggestion source (datalist or uniform:combobox-search), Strings: combobox.*.

Limitations: Shows at most ten datalist suggestions; an asynchronous source decides its own count. The popup is placed below the field and is not repositioned to stay in the viewport. No screen-reader (VoiceOver, NVDA) or real-device pass is recorded yet.

```html
<form class="u-combobox" data-u-combobox action="#select">
  <label for="combobox-area">Area or address</label>
  <div class="u-search">
    <svg class="u-icon u-icon--20 u-search__icon" aria-hidden="true">
      <use href="dist/icons.svg#u-icon-map-pin" />
    </svg>
    <input
      class="u-search__input"
      id="combobox-area"
      name="area"
      type="search"
      list="combobox-area-list"
      autocomplete="off"
      aria-describedby="combobox-area-hint"
    />
    <button class="u-icon-button u-search__clear" type="button" aria-label="Clear area" disabled>
      <svg class="u-icon u-icon--20" aria-hidden="true"><use href="dist/icons.svg#u-icon-x" /></svg>
    </button>
    <button class="u-button" type="submit">Search</button>
  </div>
  <input type="hidden" name="area-id" data-u-combobox-value />
  <datalist id="combobox-area-list">
    <option value="Maple Grove Park">Neighborhood</option>
    <option value="Canal District">Neighborhood</option>
    <option value="Harbor Commons">Neighborhood</option>
    <option value="Founders Square">Neighborhood</option>
    <option value="60614">ZIP code</option>
    <option value="412 Cedar Lane">Address</option>
  </datalist>
  <span class="u-hint" id="combobox-area-hint">A neighborhood, city, ZIP code or street address.</span>
</form>
```

## context-menu: Context menu

Offer contextual actions through a native popover.

### Use when

Actions apply to one item and you want them one press away without crowding the row.

### Use instead

- `popover` when you show information or a small form, not a list of actions.
- `button` when there are one or two actions that deserve to be always visible.
- `dialog` when the action needs a decision, explanation or confirmation.
- `select` when the person picks a value for a field, not an action.

### Where it lives

A saved home or a document row: share, save to a list, hide, report.

### What it balances

- Hiding actions keeps rows clean, but hidden actions are harder to find.
- Press and hold and right-click are quick for some, unknown to others, so a visible opener must always exist.
- Menu items must be large enough to hit on touch.

### Used inside

`map-list`

### When not to use it

- For the main action of a row: show a button.
- For actions that exist only in the menu: add a visible opener and an ordinary way to do each.
- For a long or nested set of choices: use a page or a sheet.

Maturity: preview. States: closed, open, disabled, held, keyboard, right-to-left.

- Load widgets.css and context-menu.js; call UniformContextMenu.mount(root).
- Use named buttons with menuitem roles and data-u-context-action. Handle uniform:context-action on the trigger.
- Provide a visible opener and equivalent ordinary actions. Browser context menus remain available outside opted-in controls.
- A touch or pen press held for 500 ms opens the menu while the finger is still down; moving more than 10 px or lifting first cancels it. Right-click, the ContextMenu key, Shift+F10 and the visible opener keep working.
- Arrow keys, Home and End move between items; Escape closes and returns focus to the trigger; Tab closes the menu. Items are at least the coarse target tall on touch, and the focused item is outlined in forced colors.
- Shares the overlay family's surface, elevation and radius (--u-overlay-* in dialog.css). Choose a menu for actions on one item.

Dependencies: design.css, widgets.css, context-menu.js.

Customization: Actions, Labels.

Limitations: Screen reader (VoiceOver, NVDA) and real-device passes are not recorded yet.

```html
<button type="button" class="u-button" data-u-context-menu="example-context" data-u-context-open>Open actions</button>
<div id="example-context" class="u-context-menu" popover="manual" role="menu" aria-label="Listing actions">
  <button type="button" role="menuitem" tabindex="-1" data-u-context-action="review">Review offer</button>
  <button type="button" role="menuitem" tabindex="-1" disabled>Withdraw listing</button>
</div>
<p class="u-hint">Right-click the button, use Shift+F10, or open its actions directly.</p>
<p class="u-hint" id="example-context-status" role="status">No action taken.</p>
```

## date: Date and range

Enter a date, time or date range with the browser's native inputs, styled as fields.

### Use when

People enter a date, a time, or a start and end date, and the browser's picker is enough.

### Use instead

- `slider` when people pick a number in a range, not a date.
- `select` when a few fixed dates are offered.
- `field` when the date is free text, such as a rough year.

### Where it lives

Move-in date, showing time, tour dates and the open-house window.

### What it balances

- The native picker is familiar and accessible, but looks different in each browser.
- A range must refuse an end before the start without nagging.
- A date has no time zone, so a time with a zone needs your own handling.

### Contains

`field`

### When not to use it

- For choosing from a few fixed times: use a select or choice.
- For an approximate or unknown date: use a text field and explain the format.
- For a calendar of availability: this is only a field, not a booking grid.

Maturity: preview. States: empty, filled, invalid, disabled, range out of order, narrow container.

- Use input type=date (or time, datetime-local, month) inside u-field; the browser supplies the picker and the locale's order.
- A range is a fieldset (u-date-range, data-u-date-range) with a legend and two date fields in u-date-range__fields; they sit side by side when the container is at least 26rem wide.
- With interactions.js mounted (UniformInteractions.mount(document)) the end date's min follows the start and the start's max follows the end, so impossible ranges are refused by the picker and by validation; these limits only ever tighten an authored min or max.

Dependencies: design.css, behaviors/core.js (date ranges), behaviors/date.js (date ranges).

Customization: min and max, Labels, Container width decides one or two columns.

Limitations: Values are calendar dates (yyyy-mm-dd) without a time zone; a time with a zone is application data (see UniformFormat). The picker's look is the browser's own. Safari on iOS shows today's date in an empty date input; that is the native control, and the value stays empty. No screen-reader (VoiceOver, NVDA) or real-device pass is recorded yet.

```html
<div class="u-field">
  <label for="date-closing">Closing date</label>
  <input id="date-closing" name="closing" type="date" min="2026-01-01" />
</div>
<fieldset class="u-date-range" data-u-date-range>
  <legend>Open house</legend>
  <div class="u-date-range__fields">
    <div class="u-field">
      <label for="date-from">From</label>
      <input id="date-from" name="from" type="date" />
    </div>
    <div class="u-field">
      <label for="date-to">To</label>
      <input id="date-to" name="to" type="date" />
    </div>
    <span class="u-hint">The end date cannot be before the start date.</span>
  </div>
</fieldset>
```

## dialog: Confirmation dialog

Review a consequential action in a native modal dialog.

### Use when

A person must confirm, cancel or answer one question before anything else on the page can go on.

### Use instead

- `sheet` when the task is longer than a question, such as filling a short form beside the page.
- `toast` when you only report a result, such as a saved search, and nothing is asked.
- `feedback` when the message belongs in the page and should stay while people read on.

### Where it lives

Confirming a tour request, removing a saved search, withdrawing an offer or discarding an unsent message: moments where a mistaken tap costs the buyer or agent something.

### What it balances

- Stopping people protects them from a costly mistake, but every stop slows the normal path.
- The question must make sense without reading the page behind it.
- Cancel has to be as easy to reach as the confirming button.

### Contains

`button`

### Used inside

`component-states`, `property-detail`

### When not to use it

- For routine, easily undone actions: do it and offer an undo in a toast.
- For long forms or browsing a list: use a sheet, which keeps the page in view.
- For a message that needs no answer: use a note in the page.

Maturity: preview. States: closed, open, cancelled, confirmed, long-content, narrow.

- Overlay family (dialog.css): a titled overlay uses the shared header (the u-overlay__header element holding an h2.u-overlay__title, one type role, and an optional .u-icon-button.u-overlay__close at the inline end) and the shared footer (the u-overlay__footer element: a quiet secondary, then the primary at the inline end; sticky above the safe area, full width on a phone). Surface, elevation, radius, enter motion and gap come from the --u-overlay-* custom properties.
- Use showModal through the optional interaction controller.
- Provide aria-labelledby and an explicit cancel button.
- Initialize focus on the least destructive action.
- Focus is trapped by the native modal (showModal), Escape cancels, and focus returns to the opener on close. On a narrow screen (below 30em) the footer's buttons stack at full width in source order. u-dialog--wide allows 720px for longer content.
- Modal kit dialogs lock page scroll while open and the page reserves its scrollbar gutter so locking never shifts layout. Menus, popovers and tooltips never lock. Mark another modal dialog with data-u-scroll-lock to opt it in.
- Destructive: add u-dialog--danger and role="alertdialog", put the shared danger marker (.u-status, data-u-status="danger") in the title, label the primary with the verb and the object it acts on ("Delete sample") as a u-button--danger, and keep the quiet cancel as the autofocus action.
- Without a script the opener does nothing and the dialog stays closed. Mark the opener hidden (the script reveals it when it mounts) and give script-free readers a way to the same content: a <noscript> link, or an <a href="#section"> beside the button that points at an in-page section holding what the dialog would show.

Dependencies: design.css, behaviors/core.js, behaviors/dialog.js, UniformInteractions.mount(document).

Customization: Title, Description, Action labels, u-dialog--wide, u-dialog--danger.

Limitations: Opening a dialog calls showModal, so it needs UniformInteractions (or your own script); without scripts the dialog stays closed and its opener stays hidden. Screen reader (VoiceOver, NVDA) and real-device passes are not recorded yet.

```html
<div class="u-stack">
  <div>
    <h3 class="u-section-heading">Review an offer</h3>
    <p class="u-hint">Accepting an offer asks for confirmation first.</p>
  </div>
  <div class="u-actions">
    <button type="button" class="u-button" data-u-dialog-open="example-dialog">Review offer</button>
    <button type="button" class="u-button u-button--danger" data-u-dialog-open="example-dialog-danger">Delete draft</button>
  </div>
  <p class="u-hint" id="example-dialog-status" role="status">No action taken.</p>
  <noscript><p class="u-hint">Enable JavaScript to try the confirmation.</p></noscript>
</div>
<dialog id="example-dialog" class="u-dialog" aria-labelledby="example-dialog-title" aria-describedby="example-dialog-description">
  <header class="u-overlay__header">
    <h2 id="example-dialog-title" class="u-overlay__title">Accept this offer?</h2>
    <button type="button" class="u-icon-button u-overlay__close" data-u-dialog-close aria-label="Close">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12" /></svg>
    </button>
  </header>
  <p id="example-dialog-description">Accept the $638,000 counter offer on The Northfield Brick Bungalow.</p>
  <footer class="u-overlay__footer">
    <button type="button" class="u-button u-button--quiet" data-u-dialog-close autofocus>Cancel</button>
    <button type="button" class="u-button" data-u-dialog-close="confirmed">Confirm</button>
  </footer>
</dialog>
<dialog id="example-dialog-danger" class="u-dialog u-dialog--danger" role="alertdialog" aria-labelledby="example-dialog-danger-title" aria-describedby="example-dialog-danger-description">
  <header class="u-overlay__header">
    <h2 id="example-dialog-danger-title" class="u-overlay__title"><span class="u-status" data-u-status="danger" aria-hidden="true"></span>Delete this draft listing?</h2>
    <button type="button" class="u-icon-button u-overlay__close" data-u-dialog-close aria-label="Close">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12" /></svg>
    </button>
  </header>
  <p id="example-dialog-danger-description">The draft listing and its notes are removed. This cannot be undone.</p>
  <footer class="u-overlay__footer">
    <button type="button" class="u-button u-button--quiet" data-u-dialog-close autofocus>Keep draft</button>
    <button type="button" class="u-button u-button--danger" data-u-dialog-close="deleted">Delete draft</button>
  </footer>
</dialog>
```

## empty: Empty state

Explain why a collection has no content and how to proceed.

### Use when

A list or area has nothing to show and the person needs to know why and what to do next.

### Use instead

- `skeleton` when the content is still loading and will appear.
- `feedback` when the page has a result or a problem, but the area is not empty.
- `toast` when a quick message after an action is enough.

### Where it lives

A saved homes list with no homes, a search with no matching listings, or a list that failed to load.

### What it balances

- No data, no matching results and a failed request are different, and each needs its own words.
- An empty area should help, but must not scold.
- A failure needs a retry; an empty list may need a way to begin.

### Contains

`button`, `icon`

### Used inside

`component-states`, `map-list`, `searchable-collection`, `status-dashboard`

### When not to use it

- For content that is loading: use a skeleton.
- For a notice above content that exists: use feedback.
- When a page is only slightly empty: show the content that there is.

Maturity: preview. States: initial, filtered-empty, error, long-content.

- Distinguish no data from no matching results and failed requests.
- For a failed request use u-empty--failure: say what failed and offer a retry action; the heading carries the danger status marker (octagon x) and the danger color, so the failure never rests on color alone. Add role="alert" only when the failure appears after the user acted.
- An optional svg.u-icon (aria-hidden) sits above the heading.

Dependencies: design.css.

Customization: Heading, Explanation, Action, Failure variant (u-empty--failure).

Limitations: The kit chooses no copy or action for you: the heading, explanation and action must say which situation applies (nothing yet, no matches, or a failed request). Retrying after a failed request is application code; the failure variant only presents the retry action. Screen reader (VoiceOver, NVDA) and real-device passes are not recorded yet.

```html
<div class="u-empty">
  <p class="u-heading">No documents yet</p>
  <p>Upload the pre-approval letter to start.</p>
</div>

<div class="u-empty u-empty--failure">
  <p class="u-heading">Documents could not be loaded</p>
  <p>The request did not finish. Check your connection and try again.</p>
  <button class="u-button" type="button">Try again</button>
</div>
```

## facts: Labeled facts

Display stable details including financial and property information, with the four kinds of empty value kept apart.

### Use when

You list stable details of one home or deal as label and value pairs.

### Use instead

- `table` when you compare the same facts across many homes.
- `stats` when one or two figures lead the page and need emphasis.
- `property` when you describe a property as a whole block on a page.
- `card` when the home appears as a tile in a list.

### Where it lives

The details on a listing page (beds, baths, year built, taxes) and the terms of an offer.

### What it balances

- Every blank means something different: unknown, not applicable, withheld or zero.
- Short pairs scan fast, but a value often needs a unit or an estimate note.
- Two columns use width well, yet a narrow screen needs one.

### Used inside

`multi-step-intake`, `property-detail`

### When not to use it

- For many homes side by side: use a table or a matrix.
- For a figure that changes over time: use a chart.
- For prose about the home: write text, not pairs.

Maturity: preview. States: known, unknown, not-applicable, zero, withheld, estimated, long-content, stacked.

- Unknown, not applicable, withheld and zero are four different things and none is a blank. Mark the dd data-u-state="unknown", "not-applicable", "withheld" or "zero" and write the words; UniformFormat.put(dd, value, { as }) writes the words of all four (a null value is unknown, { state } names the others, a currency 0 is zero) and pairs a dash with its words for assistive technology; it returns { kind }, so set dd.dataset.uState = kind when kind is not "value".
- Keep units and estimated values explicit: put the qualifier in a u-facts__note inside the dd.
- Data in: write the dl as markup, or fill each dd with UniformFormat.put so numbers, currency and dates follow the page language.
- The list is two columns when its own width is above 28rem and one column below it; u-facts--stacked is always one column.

Dependencies: design.css, format.js (only to format values).

Customization: Labels, Values, Units, data-u-density on an ancestor (gap between pairs).

Limitations: Values are shown as written; the kit does not convert units or currencies. A pair is one dt and one dd; several dd for one dt are not laid out as a group.

```html
<dl class="u-facts">
  <dt>Property type</dt>
  <dd>Brick bungalow</dd>
  <dt>Lot</dt>
  <dd>3,750 sq ft</dd>
  <dt>Estimated value</dt>
  <dd>$640,000<span class="u-facts__note">Estimated, not an appraisal</span></dd>
  <dt>Roof replaced</dt>
  <dd data-u-state="unknown"><span aria-hidden="true">—</span><span class="u-sr">Unknown</span></dd>
  <dt>HOA fee</dt>
  <dd data-u-state="not-applicable">Not applicable</dd>
  <dt>Back taxes</dt>
  <dd data-u-state="zero"><span aria-hidden="true">$0</span><span class="u-sr">$0, none</span></dd>
  <dt>Seller's reserve</dt>
  <dd data-u-state="withheld">Withheld</dd>
</dl>
<dl class="u-facts u-facts--stacked">
  <dt>Listing agent</dt>
  <dd>Imogen Tallowby</dd>
  <dt>Brokerage</dt>
  <dd>Draftline Realty</dd>
</dl>
```

## feedback: Feedback

Explain an outcome or recovery action in a static message whose status never rests on color alone.

### Use when

You tell the person what happened or what to do next in a message that stays on the page.

### Use instead

- `toast` when a short note after an action may fade away.
- `dialog` when the person must decide before going on.
- `empty` when a whole area has nothing to show.
- `status` when you label one record with a small word.

### Where it lives

A saved search confirmation, a warning that a listing changed, an error above a form.

### What it balances

- The message must be seen, yet it should not block the work.
- The kind of message must not rest on color alone.
- A message needs a next step, or it only worries people.

### Used inside

`component-states`

### When not to use it

- For a message that disappears by itself: use a toast.
- For a choice that must be made: use a dialog.
- For a label on one record: use status.

Maturity: preview. States: informational, success, warning, error, long-content, narrow.

- Describe what happened and what the user can do next.
- Pick the variant by meaning: u-callout (info), u-callout--success, u-callout--warning or u-callout--danger. Each draws its status marker (rounded square i, circle check, triangle !, octagon x), one shared line-icon marker and a stripe in its role color; the words carry the meaning and the marker is decorative.
- Use live announcements for dynamic events only: a callout added after an action goes in a role="status" (or, for a failure the user caused, role="alert") container; a toast is the transient alternative.

Dependencies: design.css.

Customization: Message, Recovery action (u-actions), Variant.

Limitations: A callout is static: it cannot be dismissed and announces itself only if the application puts it in a live region. Screen reader (VoiceOver, NVDA) and real-device passes are not recorded yet.

```html
<p class="u-callout">Showings start Saturday at 10:00 AM.</p>
<p class="u-callout u-callout--success">Offer saved for The Northfield Brick Bungalow.</p>
<div class="u-callout u-callout--warning">
  <strong class="u-callout__lead">Two documents expire this week.</strong>
  <p>Renew them before the closing date.</p>
  <div class="u-callout__action"><a class="u-button u-button--quiet" href="#">Review documents</a></div>
</div>
<p class="u-callout u-callout--danger">The inspection report could not be attached.</p>
```

## field: Fields

Collect a labeled value with hint and error text, and validate a form the GOV.UK way: an error summary on submit, errors that clear as they are fixed.

### Use when

You ask a person for one labeled value, such as a name, an email address, a budget or an offer price.

### Use instead

- `select` when the answer is one choice from a longer fixed list.
- `choice` when the answer is one of a few options, or several can be ticked.
- `search` when the person is looking something up, not filling in a record.
- `slider` when an approximate value on a scale is enough.

### Where it lives

Tour requests, contact forms, offer and intake forms, price-range filters and the loan inputs on a payment calculator.

### What it balances

- A visible label and hint help the person get it right, but long forms must stay short to look at.
- Errors should appear when they can be fixed, not while someone is still typing.
- People type prices and phone numbers in many ways, and the field must accept the honest ones.

### Used inside

`calculator`, `component-states`, `date`, `file`, `layout`, `map-list`, `multi-step-intake`, `property-detail`, `searchable-collection`

### When not to use it

- When a short list of options exists: pick from it instead of typing.
- For a placeholder used as the only label: the label disappears as soon as someone types.
- For secrets the page does not need to ask for, such as a full card number on a tour request.

Maturity: preview. States: default, required, invalid, disabled, readonly, error summary, busy submit, long label.

- Associate a visible label with each control.
- Link hint text through aria-describedby. Give each field an error element (u-field__error, id <field id>-error, hidden) holding its message; name it in aria-describedby only while it shows.
- Use aria-invalid=true only for an actual error.
- Mark a one-page form data-u-validate and call UniformInteractions.mount(document). The script adds novalidate (never put it in the markup), shows and focuses the error summary on a submit with errors, prefixes the page title, clears each error live once fixed and adds new ones only on blur or change. Error text is never a live region.
- Without JavaScript the browser validates natively; validate again on the server and re-render the form with a u-error-summary (data-u-error-summary) at the top, which the script focuses on load.
- Whole-dollar fields: type=text inputmode=numeric data-u-number="whole"; rates: inputmode=decimal data-u-number="rate". Load format.js: the value is parsed in the page locale, ambiguous text is flagged and the field's text is never rewritten.
- uniform:submit carries detail.waitUntil(promise) and detail.key; call waitUntil() to submit in script and keep the button busy (aria-busy and aria-disabled, repeat submits ignored, nothing dispatched). detail.wait is the deprecated name for the same hook. Nothing a user does cancels a pending submit; dispose releases the button and ignores the late result. A rejection releases the button, shows validation.failed and fires uniform:submit-error, keeping the key. A hidden input marked data-u-attempt-key is filled with an idempotency key and rotated after each success.
- Price range: one fieldset with a shared legend and two whole-number fields (type=text inputmode=numeric data-u-number="whole"), minimum then maximum, each with its own visible label. The kit has no range-slider pair; use this for price filters, and load format.js. See the price-range recipe.
- A form marked data-u-validate writes its busy and failure messages to its own status: the [role=status] in .u-form-footer, else the first [role=status] that no .u-field or .u-file-row owns. Put the form's status in its footer.
- u-field__control arranges a native input and u-field__affix outside its border. Hide decorative symbols from assistive technology; name units in the label or hint.
- u-field__header wraps a label and optional accessory. Keep needed hints visible with errors.

Dependencies: design.css, behaviors/core.js (forms with data-u-validate), behaviors/validation.js (forms with data-u-validate), format.js (fields with data-u-number).

Customization: Label, hint and error text, Input type and inputmode, data-u-busy on the submit button: the status text while sending, Strings: validation.*.

Limitations: Validation reads the browser's constraint validation and the number parser; rules beyond those (cross-field checks, server lookups) are application code that calls setCustomValidity. A multi-step form (data-u-stepper) validates one step at a time through the validation part: the same error summary, title prefix and focus move as a one-page form. No screen-reader (VoiceOver, NVDA) or real-device pass is recorded yet.

```html
<form data-u-validate action="#forms">
  <input type="hidden" name="attempt" data-u-attempt-key />
  <div class="u-field">
    <label for="ex-deal">Transaction</label>
    <input id="ex-deal" name="deal" type="text" required placeholder="e.g. 412 Cedar Lane" />
    <span class="u-field__error" id="ex-deal-error" hidden>Enter the property address.</span>
  </div>
  <div class="u-field">
    <label for="ex-price">Offer price</label>
    <input
      id="ex-price"
      name="price"
      type="text"
      inputmode="numeric"
      data-u-number="whole"
      required
      aria-describedby="ex-price-hint"
    />
    <span class="u-hint" id="ex-price-hint">Whole dollars, such as 645,000.</span>
    <span class="u-field__error" id="ex-price-error" hidden>Enter the offer price.</span>
  </div>
  <div class="u-field">
    <label for="ex-rate">Interest rate (%)</label>
    <input id="ex-rate" name="rate" type="text" inputmode="decimal" data-u-number="rate" />
  </div>
  <div class="u-field">
    <label for="ex-category">Category</label>
    <span class="u-select">
      <select id="ex-category" name="category" aria-describedby="ex-category-hint">
        <option>agreement</option>
        <option>disclosure</option>
      </select>
    </span>
    <span class="u-hint" id="ex-category-hint">Uploads stay in your inbox until finalized.</span>
  </div>
  <div class="u-field">
    <label for="ex-notes">Notes</label>
    <textarea id="ex-notes" name="notes" rows="3"></textarea>
  </div>
  <label class="u-choice"
    ><input type="checkbox" name="terms" id="ex-terms" required /> I have read the disclosure</label
  >
  <span class="u-field__error" id="ex-terms-error" hidden>Confirm that you have read the disclosure.</span>
  <div class="u-form-footer">
    <span class="u-hint" role="status"></span>
    <button class="u-button" type="submit" data-u-busy="Sending your offer…">Send offer</button>
  </div>
</form>
```

## file: Document selection

Inspect a locally selected document before application upload.

### Use when

People choose a file from their device and you check its name, type and size before it is sent.

### Use instead

- `field` when the answer is typed text, not a document.
- `button` when your page starts an upload or an action and does not read a chosen file.

### Where it lives

Uploading a signed document, a proof of funds or a photo to an offer or a profile.

### What it balances

- Early checks save time, but only the server can truly trust a file.
- Errors need to be announced, not only shown.
- Files are large, so the page must not read them.

### Contains

`field`

### When not to use it

- As the only check: the server must validate and authorize the file.
- For checking a file's contents: the controller reads only its name, declared type and size; the server must verify the file.
- For uploading many files: it checks only the first one.

Maturity: preview. States: empty, selected, invalid, disabled.

- This controller validates metadata only, never file contents.
- Applications must validate and authorize files on the server.
- Announce selection and errors.

Dependencies: design.css, behaviors/core.js, behaviors/file.js, UniformInteractions.mount(document).

Customization: Label, Help.

Limitations: The controller checks only the first selected file. It takes the types the input's accept attribute names (extensions, MIME types, wildcards such as image/*) up to data-u-max-bytes; without them, a PDF of at most 5 MiB. The browser-declared type is not proof of contents. It never uploads or reads file contents; the server must validate and authorize every file. No screen-reader (VoiceOver, NVDA) or real-device pass is recorded yet.

```html
<form>
  <div class="u-field">
    <label for="example-file">Pre-approval letter (PDF)</label>
    <input
      id="example-file"
      type="file"
      accept="application/pdf,.pdf"
      data-u-file
      aria-describedby="example-file-status"
    />
    <span id="example-file-status" role="status" class="u-file-row" data-u-state="needed">No file selected.</span>
  </div>
  <button class="u-button u-button--quiet" type="reset">Clear selection</button>
</form>
```

## gallery: Gallery

Show a listing's photos: a hero of the lead photo beside the next two, a swipeable strip in narrow containers, or every photo grouped by room, each opening full screen in the photo viewer.

### Use when

You show the photos of one home together, with a lead photo, and let people open any of them full screen.

### Use instead

- `carousel` when the photos live in a small space and are stepped through one by one.
- `viewer` when one photo already chosen should fill the screen.
- `card` when the photo is only the cover of a listing tile.

### Where it lives

The photo area at the top of a listing page, grouped by room for a long listing.

### What it balances

- The lead photo sells the home, but people want to see all of them quickly.
- Many photos need grouping, or they become a wall.
- Photos load slowly, so space must be kept for them.

### Used inside

`property-detail`

### When not to use it

- For one photo in a list tile: use a card.
- For a handful of photos in a tight space: use a carousel.
- For a floor plan with points: use hotspots.

Maturity: preview. States: hero, strip (narrow container), room groups, loading, failed photo, long captions, right to left.

- Put each photo in a figure inside u-gallery__photos: a link (u-gallery__open) to the full-size file around an img with alt text, width and height, and an optional figcaption. Without script the link opens the file.
- Give each img width and height (or the box's --u-gallery-ratio) so nothing moves when it loads. Mark the lead photo of a page fetchpriority="high" and leave it eager; give the others loading="lazy". Add srcset and sizes to the thumbnails (sizes="(min-width: 48rem) 66vw, 100vw" for the hero's lead photo); the link points at the large file the viewer shows.
- Room groups: u-gallery--rooms holds one u-gallery__group per room, a div with role=group and aria-labelledby naming the room, so each room is announced as a group. An optional nav of jump links (u-gallery__rooms) leads to each group.
- Add data-u-viewer="<dialog id>" to open the photos in a u-viewer dialog on the same page, in order, with each room's name in the count.

Dependencies: design.css, widgets.css (for the viewer), behaviors/core.js (for failed photos; to open photos full screen), behaviors/gallery.js (for failed photos), behaviors/viewer.js (to open photos full screen), UniformInteractions.mount(document).

Customization: --u-gallery-ratio, u-gallery--rooms, u-gallery__all (a link to every photo), Strings: gallery.error.

Limitations: The hero layout is drawn for three photos; more take further rows. Use room groups for a full set. No screen-reader (VoiceOver, NVDA) or real-device pass is recorded yet.

```html
<div class="u-gallery" data-u-viewer="photo-viewer" role="group" aria-label="Photos of the sample house">
  <div class="u-gallery__photos">
    <figure>
      <a class="u-gallery__open" href="/design/gallery/img/house_exterior.jpg"
        ><img
          src="/design/gallery/img/house_exterior.jpg"
          alt="Front of a modern house at dusk"
          width="800"
          height="446"
          fetchpriority="high"
      /></a>
      <figcaption>Exterior</figcaption>
    </figure>
    <figure>
      <a class="u-gallery__open" href="/design/gallery/img/modern_interior.jpg"
        ><img
          src="/design/gallery/img/modern_interior.jpg"
          alt="Living room with tall windows"
          width="800"
          height="446"
          loading="lazy"
      /></a>
      <figcaption>Living room</figcaption>
    </figure>
    <figure>
      <a class="u-gallery__open" href="/design/gallery/img/outdoor_space.jpg"
        ><img
          src="/design/gallery/img/outdoor_space.jpg"
          alt="Covered patio beside a lawn"
          width="800"
          height="446"
          loading="lazy"
      /></a>
      <figcaption>Outdoor space</figcaption>
    </figure>
  </div>
  <a class="u-button u-button--quiet u-gallery__all" href="#gallery-rooms">All 4 photos</a>
</div>
<div class="u-gallery u-gallery--rooms" id="gallery-rooms" data-u-viewer="photo-viewer">
  <nav aria-label="Rooms">
    <ul class="u-gallery__rooms">
      <li>
        <a href="#room-exterior">Exterior <span class="u-gallery__count">2</span></a>
      </li>
      <li>
        <a href="#room-living">Living room <span class="u-gallery__count">1</span></a>
      </li>
      <li>
        <a href="#room-outdoor">Outdoor space <span class="u-gallery__count">1</span></a>
      </li>
    </ul>
  </nav>
  <div class="u-gallery__group" id="room-exterior" role="group" aria-labelledby="room-exterior-name">
    <h3 class="u-gallery__heading">
      <span id="room-exterior-name">Exterior</span> <span class="u-gallery__count">2 photos</span>
    </h3>
    <div class="u-gallery__photos">
      <figure>
        <a class="u-gallery__open" href="/design/gallery/img/house_exterior.jpg"
          ><img
            src="/design/gallery/img/house_exterior.jpg"
            alt="Front of a modern house at dusk"
            width="800"
            height="446"
            loading="lazy"
        /></a>
        <figcaption>Front</figcaption>
      </figure>
      <figure>
        <a class="u-gallery__open" href="/design/gallery/img/apartment_exterior.jpg"
          ><img
            src="/design/gallery/img/apartment_exterior.jpg"
            alt="Side of the house with balconies"
            width="800"
            height="446"
            loading="lazy"
        /></a>
        <figcaption>Side</figcaption>
      </figure>
    </div>
  </div>
  <div class="u-gallery__group" id="room-living" role="group" aria-labelledby="room-living-name">
    <h3 class="u-gallery__heading">
      <span id="room-living-name">Living room</span> <span class="u-gallery__count">1 photo</span>
    </h3>
    <div class="u-gallery__photos">
      <figure>
        <a class="u-gallery__open" href="/design/gallery/img/modern_interior.jpg"
          ><img
            src="/design/gallery/img/modern_interior.jpg"
            alt="Living room with tall windows"
            width="800"
            height="446"
            loading="lazy"
        /></a>
        <figcaption>Toward the garden</figcaption>
      </figure>
    </div>
  </div>
  <div class="u-gallery__group" id="room-outdoor" role="group" aria-labelledby="room-outdoor-name">
    <h3 class="u-gallery__heading">
      <span id="room-outdoor-name">Outdoor space</span> <span class="u-gallery__count">1 photo</span>
    </h3>
    <div class="u-gallery__photos">
      <figure>
        <a class="u-gallery__open" href="/design/gallery/img/outdoor_space.jpg"
          ><img
            src="/design/gallery/img/outdoor_space.jpg"
            alt="Covered patio beside a lawn"
            width="800"
            height="446"
            loading="lazy"
        /></a>
        <figcaption>Patio</figcaption>
      </figure>
    </div>
  </div>
</div>
<p class="u-hint">AI-generated sample photos of a fictional property.</p>
<dialog id="photo-viewer" class="u-viewer" aria-label="Photos">
  <div class="u-viewer__content">
    <button
      type="button"
      data-u-dialog-close
      class="u-icon-button u-icon-button--overlay u-viewer__close"
      aria-label="Close photos"
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
        <path d="M18 6L6 18M6 6l12 12" />
      </svg>
    </button>
    <button
      type="button"
      class="u-icon-button u-icon-button--overlay u-viewer__nav u-viewer__nav--prev"
      aria-label="Previous photo"
      hidden
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
        <path d="M15 18l-6-6 6-6" />
      </svg>
    </button>
    <img
      src="/design/gallery/img/modern_interior.jpg"
      alt="Living room with tall windows"
      width="800"
      height="446"
    />
    <button
      type="button"
      class="u-icon-button u-icon-button--overlay u-viewer__nav u-viewer__nav--next"
      aria-label="Next photo"
      hidden
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
        <path d="M9 18l6-6-6-6" />
      </svg>
    </button>
    <div class="u-viewer__caption">Living room · AI-generated sample photo</div>
  </div>
</dialog>
```

## hotspots: Image hotspots

Mark numbered points on a floor or site plan, each opening a labelled detail, with the list of points as the plan's legend.

### Use when

You mark points on a floor plan or site plan and each point has a short note.

### Use instead

- `gallery` when you show photos, not a plan.
- `facts` when the details apply to the whole home, not to places on it.
- `tour` when you walk people through a page or feature in order.

### Where it lives

A floor plan with rooms marked, a lot map with the garage and well, a site plan of a new build.

### What it balances

- Markers need to be close to the spot, but not cover each other.
- The list is the real content, and the markers are a help.
- The plan is a picture, so the positions do not flip for right-to-left text.

### When not to use it

- For a map of homes: use the map pattern.
- For photos: use a gallery.
- For many close points: they overlap, so group them in the list.

Maturity: preview. States: closed, point open, near an edge, long labels, no script (list only), right to left.

- A figure.u-hotspots marked data-u-hotspots holds the plan in u-hotspots__media (an img with alt text, width and height) and an ol.u-hotspots__list of u-hotspots__item points, each with a u-hotspots__label and an optional u-hotspots__detail.
- Each point sets data-u-x and data-u-y: its position in percent of the image's width and height (0 to 100). Positions are physical and do not mirror in right-to-left text, because the image does not.
- Without script the list beneath the image is the content. The script adds a numbered marker button per point (named "<label>, point <n>") that opens the point's detail beside it; Escape or the close button returns focus to the marker. The list stays as the legend and marks the open point.

Dependencies: design.css, behaviors/core.js, behaviors/popover.js, behaviors/hotspots.js, UniformInteractions.mount(document).

Customization: Strings: hotspots.marker, hotspots.close.

Limitations: Markers do not avoid each other; points closer than the marker size overlap. No screen-reader (VoiceOver, NVDA) or real-device pass is recorded yet.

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

## icon: Icon

Draw a Lucide or custom real estate glyph from the icon sprite in the current text color, at 16, 20 or 24.

### Use when

A small picture supports a word or stands for a well-known action.

### Use instead

- `status` when the icon would report a state, which needs a word and a shape.
- `button` when the icon starts an action and needs a name and a tap target.

### Where it lives

Beside nav items and facts, inside buttons, and as the marker for a status.

### What it balances

- An icon is quick to read, but its meaning is not the same for everyone.
- The same icon must look right at 16, 20 and 24.
- A picture can imply a fact it does not prove.

### Used inside

`application-shell`, `empty`, `media-object`, `property-detail`, `search`, `viewer`

### When not to use it

- On its own, if the meaning is not obvious: add a visible label.
- To carry the only meaning of a status: pair it with words.
- As a decoration: if it adds nothing, leave it out.

Maturity: preview. States: decorative, labeled, status.

- Use an svg with <use href> to a symbol in icons.svg, served from your own origin. The ids are u-icon-<name>; a custom glyph also has u-icon-<name>-20 and u-icon-<name>-16, drawn for those sizes.
- An icon beside words is decorative: aria-hidden="true". An icon that stands alone, or whose catalog entry is abstract: true, needs a visible label or role="img" with an aria-label; the design lint flags an abstract icon without one.
- Status pictograms (status-success, status-warning, status-danger, status-info, status-neutral, review-needed, review-approved, review-rejected) pair a shape with a glyph, and the words beside them carry the meaning.

Dependencies: design.css, icons.svg.

Customization: Size (u-icon--16, u-icon--20, u-icon--24, or --u-icon-size), Stroke width of Lucide and status symbols (--u-icon-stroke, in 24-grid units), Color (the text color; data-u-status colors a status pictogram).

Limitations: Custom glyphs ship at 16, 20 and 24; Lucide and status symbols ship at 24 and are scaled with an adjusted stroke at 16 and 20. The sprite is fetched as a same-origin file; an svg <use> cannot reference a cross-origin sprite, so a CDN page copies icons.svg next to its own pages. An icon never proves anything: a check mark or the status-approved pictogram records a state someone set, not a verification or an authorization.

```html
<p class="u-cluster">
  <span class="u-cluster">
    <svg class="u-icon u-icon--16" aria-hidden="true"><use href="/design/icons.svg#u-icon-house" /></svg>
    <svg class="u-icon u-icon--20" aria-hidden="true"><use href="/design/icons.svg#u-icon-house" /></svg>
    <svg class="u-icon u-icon--24" aria-hidden="true"><use href="/design/icons.svg#u-icon-house" /></svg>
    Home
  </span>
  <span class="u-cluster">
    <svg class="u-icon u-icon--16" aria-hidden="true">
      <use href="/design/icons.svg#u-icon-listing-sold-16" />
    </svg>
    <svg class="u-icon u-icon--20" aria-hidden="true">
      <use href="/design/icons.svg#u-icon-listing-sold-20" />
    </svg>
    <svg class="u-icon u-icon--24" aria-hidden="true">
      <use href="/design/icons.svg#u-icon-listing-sold" />
    </svg>
    Sold
  </span>
</p>
<p class="u-cluster">
  <svg class="u-icon" role="img" aria-label="Homeowners association">
    <use href="/design/icons.svg#u-icon-hoa" />
  </svg>
  <span>
    <svg class="u-icon u-icon--20" data-u-status="danger" aria-hidden="true">
      <use href="/design/icons.svg#u-icon-status-danger" /></svg
    >Payment failed
  </span>
</p>
```

## identity: Person or firm

Summarize a person or organization and their relationship.

### Use when

You show who a person or organization is and how they relate to this deal or page.

### Use instead

- `card` when the thing shown is a property, not a person.
- `facts` when you list details about a record, not who it is.
- `status` when you only need a small label such as Verified.

### Where it lives

The listing agent, the buyer on an offer, the lender or the title company on a transaction.

### What it balances

- A name and photo are friendly, but the relationship is what matters.
- Photos may be missing or fail, so the name has to stand alone.
- Names can be very long.

### Used inside

`property-detail`, `searchable-collection`, `status-dashboard`

### When not to use it

- To prove identity: the kit shows what it is given and verifies nothing.
- For a list of many people: use a table.
- For a bare label such as a role: use status.

Maturity: preview. States: known, pending, long-content.

- Use placeholder identity data in fixtures.
- Show role and relationship explicitly.

Dependencies: design.css.

Customization: Name, Relationship, Avatar initials, Avatar size (--u-avatar-size, default 40px; shares the standard smooth corners).

Limitations: Shows only the data it is given; it does not verify a person or organization or fetch photos. Screen reader (VoiceOver, NVDA) and real-device passes are not recorded yet.

```html
<div class="u-identity"><span class="u-avatar" aria-hidden="true">RA</span><div><strong>Rowan Ashgrove</strong><p class="u-hint">Managing broker · Draftline Realty</p></div></div>
```

## matrix: Comparison matrix

Compare two to four records across rows of attributes, with every row drawn on one shared scale and the best value named in words.

### Use when

You compare two to four homes across the same rows, and the best value in each row should be easy to see.

### Use instead

- `table` when you have more records, or you need sorting and many columns.
- `charts` when you show one measure over time or by category.
- `facts` when you describe a single home.

### Where it lives

Compare shortlisted homes by price, size, taxes and years since built before deciding.

### What it balances

- Bars show size, but each row needs its own scale from zero.
- The best value depends on the row: lower can win.
- A missing value must not look like zero.

### When not to use it

- For more than four homes: use a table.
- For values that can be negative: bars cannot show them.
- For one home: use facts.

Maturity: preview. States: default, best-marked, partial, unknown-cell, long-content, narrow.

- Draw it from data: UniformMatrix.draw(element, { title, records: ["A", "B"], rows: [{ label, values: [..], better: "higher" | "lower", max, format }] }), or UniformMatrix.render(spec) for static markup. The output is plain markup with no script behind it, so a build step can render it once and the page needs neither matrix.js nor any other script. Two to four records; a value is a number from zero up, null for unknown, or { state: "unknown" | "not-applicable" | "withheld" | "zero" }; anything else throws a RangeError.
- Each row has one scale from zero to its largest value (or row.max, to share a scale with other rows) for all of its records, so bar lengths in a row compare. The bar is a rect inside an aria-hidden svg; the value is always written beside it, and the svg states its value and maximum in data-u-value and data-u-max.
- better: "higher" or "lower" marks the best cell with the word Best, a heavier edge and data-u-best, and states which direction wins in the row header ("lower is better"). Ties for best are all marked; a row where every value is equal, or with one known value, marks none.
- An empty cell is written in words from UniformFormat.empty (Unknown, Not applicable, Withheld, or the amount and "none" for zero), muted, with data-u-state set to the kind, never a zero or an empty bar; load format.js before matrix.js. Numbers use Intl with the nearest lang (format option) and are truncated to the digits shown, never rounded up.
- The table sits in a named scroll region (role="region", tabindex="0") with the attribute column and the header sticky, so on a narrow screen the first column stays and the records scroll; keep the record names short.

Dependencies: design.css, widgets.css, matrix.js (only to draw from data in the browser or at build time), format.js (the words of an empty cell).

Customization: Data, Number format, Labels (strings option), --u-series-1.

Limitations: At most four records and no negative values; a bar is not drawn for a value above row.max (it throws). Dots on a shared axis and a diverging scale are not provided; bars start at zero. The best mark follows the direction you give; the kit does not decide what is better.

```html
<div class="u-stack">
  <div
    class="u-table u-matrix u-table--sticky-col u-table--sticky-head"
    role="region"
    tabindex="0"
    aria-label="Sample homes compared"
  >
    <table>
      <caption class="u-sr">
        Sample homes compared
      </caption>
      <thead>
        <tr>
          <th scope="col">Attribute</th>
          <th scope="col">12 Example Street</th>
          <th scope="col">48 Sample Avenue</th>
          <th scope="col">7 Placeholder Court</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <th scope="row" data-u-better="lower">
            Price, dollars<span class="u-matrix__note">lower is better</span>
          </th>
          <td>
            <span class="u-matrix__value" data-u-states="425000">$425,000</span
            ><svg
              class="u-matrix__bar"
              viewBox="0 0 100 6"
              preserveAspectRatio="none"
              aria-hidden="true"
              data-u-value="425000"
              data-u-max="512000"
            >
              <rect class="u-matrix__track" width="100" height="6"></rect>
              <rect class="u-matrix__fill" width="83.01" height="6"></rect>
            </svg>
          </td>
          <td data-u-best="">
            <span class="u-matrix__value" data-u-states="389000">$389,000</span
            ><svg
              class="u-matrix__bar"
              viewBox="0 0 100 6"
              preserveAspectRatio="none"
              aria-hidden="true"
              data-u-value="389000"
              data-u-max="512000"
            >
              <rect class="u-matrix__track" width="100" height="6"></rect>
              <rect class="u-matrix__fill" width="75.98" height="6"></rect></svg
            ><span class="u-tag u-tag--ok">Best</span>
          </td>
          <td>
            <span class="u-matrix__value" data-u-states="512000">$512,000</span
            ><svg
              class="u-matrix__bar"
              viewBox="0 0 100 6"
              preserveAspectRatio="none"
              aria-hidden="true"
              data-u-value="512000"
              data-u-max="512000"
            >
              <rect class="u-matrix__track" width="100" height="6"></rect>
              <rect class="u-matrix__fill" width="100" height="6"></rect>
            </svg>
          </td>
        </tr>
        <tr>
          <th scope="row" data-u-better="higher">
            Living area, sq ft<span class="u-matrix__note">higher is better</span>
          </th>
          <td>
            <span class="u-matrix__value" data-u-states="1800">1,800</span
            ><svg
              class="u-matrix__bar"
              viewBox="0 0 100 6"
              preserveAspectRatio="none"
              aria-hidden="true"
              data-u-value="1800"
              data-u-max="2400"
            >
              <rect class="u-matrix__track" width="100" height="6"></rect>
              <rect class="u-matrix__fill" width="75" height="6"></rect>
            </svg>
          </td>
          <td>
            <span class="u-matrix__value" data-u-states="1650">1,650</span
            ><svg
              class="u-matrix__bar"
              viewBox="0 0 100 6"
              preserveAspectRatio="none"
              aria-hidden="true"
              data-u-value="1650"
              data-u-max="2400"
            >
              <rect class="u-matrix__track" width="100" height="6"></rect>
              <rect class="u-matrix__fill" width="68.75" height="6"></rect>
            </svg>
          </td>
          <td data-u-best="">
            <span class="u-matrix__value" data-u-states="2400">2,400</span
            ><svg
              class="u-matrix__bar"
              viewBox="0 0 100 6"
              preserveAspectRatio="none"
              aria-hidden="true"
              data-u-value="2400"
              data-u-max="2400"
            >
              <rect class="u-matrix__track" width="100" height="6"></rect>
              <rect class="u-matrix__fill" width="100" height="6"></rect></svg
            ><span class="u-tag u-tag--ok">Best</span>
          </td>
        </tr>
        <tr>
          <th scope="row">Bedrooms</th>
          <td>
            <span class="u-matrix__value" data-u-states="3">3</span
            ><svg
              class="u-matrix__bar"
              viewBox="0 0 100 6"
              preserveAspectRatio="none"
              aria-hidden="true"
              data-u-value="3"
              data-u-max="6"
            >
              <rect class="u-matrix__track" width="100" height="6"></rect>
              <rect class="u-matrix__fill" width="50" height="6"></rect>
            </svg>
          </td>
          <td>
            <span class="u-matrix__value" data-u-states="3">3</span
            ><svg
              class="u-matrix__bar"
              viewBox="0 0 100 6"
              preserveAspectRatio="none"
              aria-hidden="true"
              data-u-value="3"
              data-u-max="6"
            >
              <rect class="u-matrix__track" width="100" height="6"></rect>
              <rect class="u-matrix__fill" width="50" height="6"></rect>
            </svg>
          </td>
          <td>
            <span class="u-matrix__value" data-u-states="4">4</span
            ><svg
              class="u-matrix__bar"
              viewBox="0 0 100 6"
              preserveAspectRatio="none"
              aria-hidden="true"
              data-u-value="4"
              data-u-max="6"
            >
              <rect class="u-matrix__track" width="100" height="6"></rect>
              <rect class="u-matrix__fill" width="66.67" height="6"></rect>
            </svg>
          </td>
        </tr>
        <tr>
          <th scope="row" data-u-better="lower">
            Days on market<span class="u-matrix__note">lower is better</span>
          </th>
          <td>
            <span class="u-matrix__value" data-u-states="41">41</span
            ><svg
              class="u-matrix__bar"
              viewBox="0 0 100 6"
              preserveAspectRatio="none"
              aria-hidden="true"
              data-u-value="41"
              data-u-max="41"
            >
              <rect class="u-matrix__track" width="100" height="6"></rect>
              <rect class="u-matrix__fill" width="100" height="6"></rect>
            </svg>
          </td>
          <td data-u-best="">
            <span class="u-matrix__value" data-u-states="12">12</span
            ><svg
              class="u-matrix__bar"
              viewBox="0 0 100 6"
              preserveAspectRatio="none"
              aria-hidden="true"
              data-u-value="12"
              data-u-max="41"
            >
              <rect class="u-matrix__track" width="100" height="6"></rect>
              <rect class="u-matrix__fill" width="29.27" height="6"></rect></svg
            ><span class="u-tag u-tag--ok">Best</span>
          </td>
          <td data-u-state="unknown">Unknown</td>
        </tr>
        <tr>
          <th scope="row" data-u-better="lower">
            Annual taxes, dollars<span class="u-matrix__note">lower is better</span>
          </th>
          <td>
            <span class="u-matrix__value" data-u-states="5200">$5,200</span
            ><svg
              class="u-matrix__bar"
              viewBox="0 0 100 6"
              preserveAspectRatio="none"
              aria-hidden="true"
              data-u-value="5200"
              data-u-max="7300"
            >
              <rect class="u-matrix__track" width="100" height="6"></rect>
              <rect class="u-matrix__fill" width="71.23" height="6"></rect>
            </svg>
          </td>
          <td data-u-best="">
            <span class="u-matrix__value" data-u-states="4100">$4,100</span
            ><svg
              class="u-matrix__bar"
              viewBox="0 0 100 6"
              preserveAspectRatio="none"
              aria-hidden="true"
              data-u-value="4100"
              data-u-max="7300"
            >
              <rect class="u-matrix__track" width="100" height="6"></rect>
              <rect class="u-matrix__fill" width="56.16" height="6"></rect></svg
            ><span class="u-tag u-tag--ok">Best</span>
          </td>
          <td>
            <span class="u-matrix__value" data-u-states="7300">$7,300</span
            ><svg
              class="u-matrix__bar"
              viewBox="0 0 100 6"
              preserveAspectRatio="none"
              aria-hidden="true"
              data-u-value="7300"
              data-u-max="7300"
            >
              <rect class="u-matrix__track" width="100" height="6"></rect>
              <rect class="u-matrix__fill" width="100" height="6"></rect>
            </svg>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
  <p class="u-hint">
    Sample homes, each row on one scale from zero. Best is named in words; lower or higher is better is stated
    beside each row.
  </p>
</div>
```

## navbar: Header navigation

Put a site's or app's main destinations in its header, with a disclosure menu on a narrow header.

### Use when

A site or app has a handful of main destinations to show in its header.

### Use instead

- `navigation` when you need a side rail that shows where you are in a large app.
- `breadcrumbs` when the page sits deep in a path and people want to climb up.
- `tabs` when the choices are views of one page.

### Where it lives

The header of the public site and of the app: Buy, Sell, Saved homes, Account.

### What it balances

- Every destination in view helps, but a phone has no room for them.
- The current page must be clear.
- A menu hides destinations, so keep the list short.

### When not to use it

- For menus with sub-menus: the navbar has one level only.
- For switching views on one page: use tabs.
- For many app sections: use navigation, the side rail.

Maturity: preview. States: no-script, wide, collapsed, expanded, current, long-content.

- Use <nav class="u-navbar" aria-label> holding a button.u-navbar__toggle (aria-expanded="false", aria-controls, hidden) and a ul.u-navbar__list of links; mark the current one with aria-current="page" (the shared current-item marker).
- Without a script the toggle stays hidden and the list is always visible, wrapping onto more lines. With UniformInteractions.mount(), below 36rem of the navbar's width the toggle shows and the list opens below the header as a solid panel; Escape (focus returns to the toggle), a chosen link, a press outside or focus leaving closes it.
- Place it in a positioned header (u-shell-header is sticky) so the open panel spans the header. The header may be glass; the open list is always solid.

Dependencies: design.css, behaviors/core.js (only for the narrow-header menu), behaviors/navbar.js (only for the narrow-header menu).

Customization: Destinations, Toggle label (markup).

Limitations: One level: no nested menus or mega menus. Screen reader (VoiceOver, NVDA) and real-device passes are not recorded yet.

```html
<header class="u-shell-header">
  <strong>Example site</strong>
  <nav class="u-navbar" aria-label="Main">
    <button type="button" class="u-navbar__toggle" aria-expanded="false" aria-controls="navbar-list" hidden>
      Menu
    </button>
    <ul class="u-navbar__list" id="navbar-list">
      <li><a href="#buy" aria-current="page">Buy</a></li>
      <li><a href="#rent">Rent</a></li>
      <li><a href="#sell">Sell</a></li>
      <li><a href="#about">About</a></li>
    </ul>
  </nav>
</header>
```

## navigation: Navigation

Locate the current view in a side rail and let a keyboard skip past repeated navigation.

### Use when

People work inside a large app and need to see where they are and to jump between its sections, or skip past repeated links.

### Use instead

- `navbar` when the destinations are few and belong in the header.
- `breadcrumbs` when you show the path to a page.
- `tabs` when you switch between views of one page.

### Where it lives

The side rail of the agent or investor workspace, with a skip link at the top of every page.

### What it balances

- A rail stays visible for orientation but takes width from the work.
- The current item must be unmistakable.
- Keyboard users should not tab through the rail on every page.

### Used inside

`application-shell`

### When not to use it

- For a few site pages in a header: use a navbar.
- For nested menus: the kit has none; keep the rail flat.
- For a path: use breadcrumbs.

Maturity: preview. States: default, current, pressed, long-content, right-to-left.

- Use aria-current=page for the current route and aria-current=location for the current section; aria-pressed for buttons that select an in-page preview. The current item carries the kit's one current-item marker (a 3px brand edge, the same thickness as the tabs, navbar and pagination marker, never a status color) and, in forced colors, a Highlight edge.
- Put a.u-skip ("Skip to content", linking to the main landmark's id) first in the body: it is visually hidden until focused, never moved off-screen, so a right-to-left page never scrolls sideways.
- Items are at least the density row tall, and the coarse target on touch.

Dependencies: design.css.

Customization: Destinations, Labels.

Limitations: The current item is set in markup with aria-current; the kit does not read the URL. No dropdown or nested menu; for a header use the header navigation (u-navbar), for a path breadcrumbs. Screen reader (VoiceOver, NVDA) and real-device passes are not recorded yet.

```html
<nav class="u-nav" aria-label="Draftline">
  <a href="#navigation" aria-current="page"><span>Overview</span></a>
  <a href="#navigation"><span>Listings</span></a>
  <a href="#navigation"><span>Deals</span></a>
</nav>
```

## pagination: Pagination

Link to the pages of a long result, with the current page marked and a compact form on phones.

### Use when

A result list is too long for one page and people move through it page by page.

### Use instead

- `searchable-collection` when people also filter, sort and search the same results and you want the whole pattern.
- `table` when the records fit on one screen and need only sorting.
- `navigation` when the links lead to different sections of the site, not pages of one list.

### Where it lives

The foot of search results, the sold-homes history and the agent directory: any list too long to scroll in one go.

### What it balances

- Page links give people a place and a count, but every click is a new load.
- A full row of page numbers does not fit a phone, so it gives way to "Page 3 of 12".
- The server knows which pages exist; the kit only draws what it is given.

### When not to use it

- For a short list: show it all.
- For an endless feed where position does not matter.
- To move between steps of a form: use the step pattern.

Maturity: preview. States: first, middle, last, compact, right-to-left.

- Use <nav class="u-pagination" aria-label="Pagination"> around a <ul> of links written by the server. The current page link carries aria-current="page" and the shared current-item marker.
- Previous and next are links with u-pagination__prev and u-pagination__next (rel="prev" and rel="next"); a missing one is an <a> with no href and aria-disabled="true". A gap is li.u-pagination__gap with aria-hidden="true".
- Include li.u-pagination__status ("Page 3 of 12"): below 30rem of its own width the page numbers give way to it, between previous and next.
- Every link is at least the coarse target in both directions.

Dependencies: design.css.

Customization: Links, Labels, Status text.

Limitations: The kit does not compute which pages to show; the server writes the list. Screen reader (VoiceOver, NVDA) and real-device passes are not recorded yet.

```html
<nav class="u-pagination" aria-label="Pagination">
  <ul>
    <li><a class="u-pagination__prev" href="#page-2" rel="prev">Previous</a></li>
    <li><a href="#page-1">1</a></li>
    <li><a href="#page-2">2</a></li>
    <li><a href="#page-3" aria-current="page">3</a></li>
    <li><a href="#page-4">4</a></li>
    <li class="u-pagination__gap" aria-hidden="true">…</li>
    <li><a href="#page-12">12</a></li>
    <li class="u-pagination__status">Page 3 of 12</li>
    <li><a class="u-pagination__next" href="#page-4" rel="next">Next</a></li>
  </ul>
</nav>
```

## panel: Panel

Group related content into a readable surface.

### Use when

You group a few related lines of content on one readable surface.

### Use instead

- `card` when the group is one record that people scan in a list and open.
- `table` when you show a repeated set of records.
- `facts` when the group is only labels and values.

### Where it lives

A saved-search summary, a note beside a listing, a notice about a deadline, a calculator's result box.

### What it balances

- A surface helps the eye group things, but too many boxes make a page noisy.
- A meaning color helps scanning, yet the words must still say it alone.

### Used inside

`calculator`

### When not to use it

- Inside another panel: a divider is enough.
- For one record in a list: use a card.
- To lay out the page: arrange panels with layout classes instead.

Maturity: preview. States: default, info, success, warning, danger, long-content.

- Provide a heading for meaningful sections: a p.u-heading for a small group, or a real h2 (u-section-heading) when the panel starts a section of the page.
- Avoid nested cards when a divider would suffice.
- A panel is a plain block that holds its children: it sets padding, border, radius and surface and nothing about layout. Arrange panels with u-stack, u-grid or u-sidebar, not by styling the panel.
- For meaning add one modifier (u-panel--info, --success, --warning or --danger); it draws the shared marker and an edge, and the message still says it in words.

Dependencies: design.css.

Customization: Heading, Content, Meaning (info, success, warning, danger).

Limitations: A static surface: it does not collapse, drag or resize. Screen reader (VoiceOver, NVDA) and real-device passes are not recorded yet.

```html
<div class="u-panel">
  <p class="u-heading">Closing checklist</p>
  <p>Four documents are tracked for The Northfield Brick Bungalow.</p>
</div>
<div class="u-panel u-panel--warning">
  <p class="u-heading">Inspection report needed</p>
  <p>Order it before the November 25 closing.</p>
</div>
```

## panorama: Panorama

Look around a room in a spherical 360-degree view, with native scrolling room images as a fallback.

### Use when

People need to look around rooms captured as equirectangular 360-degree images.

### Use instead

- `gallery` when the images are ordinary photographs.
- `tour` when the walkthrough is an embedded tour or video.

### Where it lives

A property detail page with a room selector and self-hosted panoramic images.

### What it balances

- Spherical projection needs WebGL; native horizontal strips keep every room available.
- Explicit gestures avoid automatic movement and continuous rendering.

### When not to use it

- For ordinary perspective photographs.
- When the images are not equirectangular.

Maturity: preview. States: native strips, loading, interactive, image error, context loss, reduced motion.

- A labelled .u-panorama figure, a .u-panorama__rooms navigation with one anchor per .u-panorama__room, and a same-origin equirectangular image per room.
- Each room needs a stable id, descriptive image alt, and a labelled keyboard-focusable .u-panorama__strip.
- Load behaviors/core.js and behaviors/panorama.js, then call UniformInteractions.mount().

Dependencies: design.css, behaviors/core.js, behaviors/panorama.js.

Customization: Uses shared space, color and radius tokens; no component-specific custom properties..

Limitations: WebGL support is optional; no JavaScript, reduced motion, texture errors and context loss retain native horizontal strips. No autoplay or inertia. Arrow keys pan, Home resets; drag and visible controls also pan. Device and screen-reader checks remain unverified.

```html
<figure class="u-panorama" aria-label="Look around the Bungalow">
  <nav class="u-panorama__rooms" aria-label="Choose a room">
    <a class="u-button u-button--quiet" href="#look-living">Living room</a>
    <a class="u-button u-button--quiet" href="#look-kitchen">Kitchen</a>
    <a class="u-button u-button--quiet" href="#look-primary-bedroom">Primary bedroom</a>
  </nav>
  <figure class="u-panorama__room" id="look-living">
    <div
      class="u-panorama__strip"
      role="region"
      aria-label="Living room panorama; scroll horizontally"
      tabindex="0"
    >
      <img
        src="/design/media/bungalow/pano-living-2048.webp"
        alt="Seamless 360-degree equirectangular architectural blueprint panorama of the open living and dining room"
        width="2048"
        height="1024"
      />
    </div>
    <figcaption>Living room</figcaption>
  </figure>
  <figure class="u-panorama__room" id="look-kitchen">
    <div
      class="u-panorama__strip"
      role="region"
      aria-label="Kitchen panorama; scroll horizontally"
      tabindex="0"
    >
      <img
        src="/design/media/bungalow/pano-kitchen-2048.webp"
        alt="Seamless 360-degree equirectangular architectural blueprint panorama of the renovated kitchen"
        width="2048"
        height="1024"
      />
    </div>
    <figcaption>Kitchen</figcaption>
  </figure>
  <figure class="u-panorama__room" id="look-primary-bedroom">
    <div
      class="u-panorama__strip"
      role="region"
      aria-label="Primary bedroom panorama; scroll horizontally"
      tabindex="0"
    >
      <img
        src="/design/media/bungalow/pano-primary-bedroom-2048.webp"
        alt="Seamless 360-degree equirectangular architectural blueprint panorama of the rear primary suite"
        width="2048"
        height="1024"
      />
    </div>
    <figcaption>Primary bedroom</figcaption>
  </figure>
  <figcaption class="u-hint">
    AI-generated sample. Drag to look around or use the arrow keys; Home resets the view. Without the
    interactive view, scroll each room image horizontally.
  </figcaption>
</figure>
```

## popover: Popover

Open a small non-modal panel from a button with the native popover attribute, placed next to its button.

### Use when

A button opens a small extra panel that people read or use and then dismiss without leaving the page.

### Use instead

- `tooltip` when you only name or describe a control in a few plain words.
- `dialog` when people must decide or finish something before going on.
- `sheet` when the content is long or needs the whole phone screen.
- `context-menu` when the panel is a list of actions.

### Where it lives

A "how is this estimated?" note beside a price, a short filter group on a results bar, a quick share panel.

### What it balances

- It stays near the button, so people keep their place, but it has little room.
- It never locks the page, so it cannot demand an answer.
- The browser does the opening and closing, so it still works without a script.

### When not to use it

- For a decision people must make: use a dialog.
- For a hint that touch screens must also see: write it on the page.
- For a long form: use a sheet or its own page.

Maturity: preview. States: closed, open, light-dismissed, no-popover-support, flipped.

- Use <button popovertarget="id"> and div.u-popover with that id and popover. The browser opens, closes and light-dismisses it without a script; a browser without popover support shows the content inline.
- Placement: CSS anchor positioning under @supports (below the button, flipping when it would overflow); elsewhere UniformInteractions.mount() measures and places it and follows scroll and resize. With neither it opens in the middle of the screen.
- Light dismiss shim: where a tap outside does not close it (iOS before 18.3), the script closes it after a press that started and ended outside. It is detected by behavior, not browser name.
- Menus, popovers and tooltips never lock page scroll and never trap focus. UniformInteractions.place(floating, anchor) is the placement helper.
- An optional header.u-overlay__header with h2.u-overlay__title (and a .u-overlay__close if the content needs one) gives it the family title. The panel sits 8px (--u-overlay-gap) from its opener and is at most 22rem wide. There is no caret: the panel flips to the other side of its opener, and a caret would have to follow.

Dependencies: design.css, behaviors/core.js (for placement where anchor positioning is missing), behaviors/popover.js (for placement where anchor positioning is missing).

Customization: Content.

Limitations: Non-modal only; for a decision use the dialog. Screen reader (VoiceOver, NVDA) and real-device passes are not recorded yet.

```html
<button type="button" class="u-button u-button--quiet" popovertarget="popover-price">About this price</button>
<div class="u-popover" id="popover-price" popover>
  <header class="u-overlay__header">
    <h2 class="u-overlay__title">About this price</h2>
  </header>
  <p>The example asking price, before fees. It is not an offer.</p>
</div>
```

## progress: Progress

Show task completion without relying on color.

### Use when

You show how far a task the person started has come, or that it is still working.

### Use instead

- `skeleton` when content is on its way and you hold its layout, not report a count.
- `status` when you name the state of a record, such as Active or Pending.
- `stats` when you show a measured number, not the progress of a task.

### Where it lives

A listing photo upload, a multi-step intake, a report being prepared, a file import.

### What it balances

- A bar gives comfort, but a wrong estimate is worse than none, so use the indeterminate form when you do not know.
- Motion shows life, yet it stops for people who ask for less motion.
- Color alone is not enough: the value is always written.

### When not to use it

- For approval or a decision: progress only states the person's own task.
- For content that is merely loading: use a skeleton.
- For a score or a rating: it is not a task.

Maturity: preview. States: incomplete, complete, indeterminate, reduced-motion.

- Use accessible progress values and text.
- A .u-progress with role="progressbar" and no aria-valuenow is indeterminate: a short bar travels along the track (a half-strength full bar under reduced motion). Pair it with UniformInteractions.loading() so it appears only after 400 ms and stays at least 500 ms.
- Respect reduced motion. For animated native progress, use optional UniformInteractions.setProgress(element, value); accessible values update immediately.
- Progress is not license approval.

Dependencies: design.css, behaviors/core.js (optional), behaviors/progress.js (optional).

Customization: Label, Value, Maximum, Fill share of a custom bar (--u-progress, 0 to 1), Indeterminate (omit aria-valuenow).

Limitations: Fill animation needs UniformInteractions.setProgress; without scripts the value changes without animation. Progress states the user's own task, never a decision or approval. Screen reader (VoiceOver, NVDA) and real-device passes are not recorded yet.

```html
<div class="u-stack">
  <progress class="u-meter" aria-label="Example progress" value="40" max="100">40%</progress>
  <div
    class="u-progress"
    role="progressbar"
    aria-label="Example upload"
    aria-valuemin="0"
    aria-valuemax="100"
    aria-valuenow="65"
  >
    <span></span>
  </div>
  <div class="u-progress" role="progressbar" aria-label="Example import, time unknown"><span></span></div>
</div>
<div class="u-check" data-u-state="done">
  <span class="u-check__status" aria-hidden="true"></span>
  <span>
    <span class="u-check__title">Example document</span>
    <span class="u-check__detail">Done</span>
  </span>
</div>
<div class="u-check" data-u-state="progress">
  <span class="u-check__status" aria-hidden="true"></span>
  <span>
    <span class="u-check__title">Example step</span>
    <span class="u-check__detail">In progress</span>
  </span>
</div>
```

## property: Property facts

Present property information without assuming listing or map services.

### Use when

You present one home's information on its own page, with units and clear words for missing values.

### Use instead

- `card` when the home is one tile among many in a list.
- `facts` when you need only the plain list of details.
- `property-detail` when you want the whole listing page, not one block.

### Where it lives

The top of a listing page: photos, price, address, size and the neighborhood around it.

### What it balances

- People want the facts fast, but a missing value must say so, never read as zero.
- A sample photo helps the layout, yet a real listing must show its own photos.
- No map or listing service is bundled, so your data decides what is shown.

### Contains

`carousel`

### When not to use it

- For a list of homes: use cards.
- To look up or verify an address: the kit does neither.
- For a record that is not a property.

Maturity: preview. States: known, partial.

- Use explicit units and missing-value labels.
- No geocoding or listing provider is included.
- Self-host dist/ at /design/ or change the sample image URL to your asset mount. Replace the illustrative photo for real listings.

Dependencies: design.css.

Customization: Facts, Address, Units.

Limitations: Shows the facts it is given; it does not look up, geocode or verify a listing. The sample photo URL assumes dist/ is served at /design/; point it at your own image mount.

```html
<article class="u-map-card">
  <figure class="u-carousel">
    <img
      src="/design/gallery/img/house_exterior.jpg"
      alt="Illustrative house exterior"
      loading="lazy"
      width="640"
      height="400"
    />
    <figcaption>AI-generated sample photo</figcaption>
  </figure>
  <div class="u-stack">
    <h3 class="u-section-heading">Courtyard house</h3>
    <strong>$425,000</strong>
    <p>3 beds · 2 baths · 1,800 sq ft</p>
    <p class="u-hint">Fictional property · Sample location</p>
  </div>
</article>
```

## review: Agent review

Review work an AI agent did on someone's behalf: approve, edit or reject with the effect stated first, see what changed, see who produced it, and undo an approval.

### Use when

An AI agent did work for someone and they approve, edit or reject it, seeing what changed.

### Use instead

- `dialog` when there is no work to compare, only a question to answer.
- `feedback` when you only tell people something happened.
- `toast` when a small action is confirmed and needs only an Undo.

### Where it lives

A drafted email to a buyer, an updated listing description, a batch of data fixes an agent proposes.

### What it balances

- One tap should be enough, but people must read the effect before they tap.
- Undo makes approving safe, yet the real send waits until the window ends.
- Showing every change is honest, and a long diff is tiring.

### Contains

`button`, `status`

### Used inside

`status-dashboard`

### When not to use it

- For work a person did themselves: there is nothing to review.
- For a plain yes-or-no question: use a dialog.
- When the effect cannot be stated first or undone, and nothing is queued.

Maturity: preview. States: pending, applying, approved, rejected, needs-review, inline, split, stacked, long-content.

- Review bar (u-review): Approve, Edit and Reject are real buttons marked data-u-review="approve|edit|reject"; each has a sentence under it (u-review__effect, from the adopter) that states its effect before the click, and the button names it with aria-describedby, for example "Approve: sends the email to 3 recipients". Without the script the buttons still submit nothing; the adopter wires them.
- The script raises a cancelable uniform:review event on the bar, detail { decision, key, waitUntil(promise) }; key is an idempotency key, replaced after each applied decision and kept after a failure. Approve and Reject apply at once (data-u-state="approved" or "rejected") and the toast shows Undo for data-u-undo milliseconds (default 10000); data-u-applied is the approve sentence (default "Approved."), and when the window closes the status line drops its Undo wording. Undo raises decision "undo" and the bar returns to pending. The window pauses while focus is in the bar or toast. A listener that must confirm first calls event.detail.waitUntil(promise), for approve, reject and undo alike: the bar is data-u-state="applying" until it settles, then applies, or on rejection returns to its earlier state (pending; after a failed Undo, the decided state with the review.undoFailed message and Undo offered again) with the same key. A press while applying is ignored, nothing a user does (Escape included) cancels it, dispose restores the earlier state at once and a late settle is ignored. Edit changes no state. Focus moves to the status line after a decision; the toast is the live announcement.
- Apply plus undo for email: apply the approval at once in the interface and hold the actual send in an outbox for at least the Undo window; Undo cancels the queued send. Say so in the effect or applied text, with the same number of seconds as data-u-undo.
- Diff (u-diff): insertions are <ins class="u-diff__ins"> and deletions <del class="u-diff__del">, each with a visible + or − glyph, an underline or strike-through and a wash, and a .u-sr "Added:" or "Removed:" label in the markup, so a change never rests on color. u-diff--split puts u-diff__side Before and After next to each other; inline puts them in one u-diff__text; a u-diff__field row is name, before, after. Both stack when the container is narrower than 36rem.
- Provenance (u-provenance): who or what produced a value (u-provenance__who, such as "Drafted by agent" or "Edited by you"), an optional u-provenance__source and a <time class="u-provenance__time" datetime>. The script rewrites the time with Intl.DateTimeFormat in the page's language; the markup's own text shows without it.
- Needs review is the attribute data-u-needs-review on a u-diff__field, a u-review__item, a u-card or a table row: an edge on the inline start, with a u-tag u-tag--warn u-review-mark inside that draws the warning glyph and says "Needs review". Status never rests on color alone.

Dependencies: design.css, behaviors/core.js, behaviors/toast.js, behaviors/review.js.

Customization: Effect sentences and button labels, data-u-undo (Undo window, ms) and data-u-applied (applied sentence), Provenance wording and time, Strings: review.* (applied, rejected, undone, applying, failed).

Limitations: The kit does not apply, send, queue or undo anything: the adopter's listener for uniform:review does, and its outbox must outlast the Undo window. A diff is marked up by the adopter; the kit does not compute differences. Needs the script for events, the toast and time formatting; the markup renders without it. Screen reader (VoiceOver, NVDA) and real-device passes are not recorded yet.

```html
<!-- Review bar. The effect sentences are the adopter's own text. data-u-undo is the Undo window in milliseconds
     (10000 is 10 seconds) and the applied sentence must say the same time. Sending email: the server queues the
     message in an outbox and waits at least the Undo window so undo works; the event fires at once, the send
     does not. A listener that must confirm first calls event.detail.waitUntil(promise). -->
<section
  class="u-review"
  aria-labelledby="review-title"
  data-u-undo="10000"
  data-u-applied="Approved. The email waits 10 seconds before it sends, so you can undo it."
>
  <h2 class="u-review__title" id="review-title">Reply drafted by the agent</h2>
  <p class="u-provenance" data-u-source="agent">
    <span class="u-provenance__who">Drafted by agent</span>
    <span class="u-provenance__source">Inbox thread</span>
    <time class="u-provenance__time" datetime="2026-10-26T14:05:00Z">Oct 26, 2026, 14:05 UTC</time>
  </p>
  <div class="u-review__actions" role="group" aria-label="Review actions">
    <div class="u-review__action">
      <button type="button" class="u-button" data-u-review="approve" aria-describedby="review-approve">
        Approve
      </button>
      <p class="u-review__effect" id="review-approve">Approve: sends the email to 3 recipients</p>
    </div>
    <div class="u-review__action">
      <button
        type="button"
        class="u-button u-button--quiet"
        data-u-review="edit"
        aria-describedby="review-edit"
      >
        Edit
      </button>
      <p class="u-review__effect" id="review-edit">Edit: opens the draft; nothing is sent</p>
    </div>
    <div class="u-review__action">
      <button
        type="button"
        class="u-button u-button--danger"
        data-u-review="reject"
        aria-describedby="review-reject"
      >
        Reject
      </button>
      <p class="u-review__effect" id="review-reject">Reject: discards the draft; nothing is sent</p>
    </div>
  </div>
  <p class="u-review__status" role="status"></p>
</section>

<!-- Needs review on a row and a field: the opt-in attribute is data-u-needs-review, the marker carries the glyph and the words. -->
<ul>
  <li class="u-review__item" data-u-needs-review>
    <span class="u-tag u-tag--warn u-review-mark">Needs review</span>
    Price changed on 12 Elm Street
    <span class="u-provenance" data-u-source="you">
      <span class="u-provenance__who">Edited by you</span>
      <time class="u-provenance__time" datetime="2026-10-26T09:30:00Z">Oct 26, 2026, 09:30 UTC</time>
    </span>
  </li>
</ul>

<!-- Inline diff of text, then side by side, then field changes. -->
<div class="u-diff" role="group" aria-label="Changes to the subject line">
  <p class="u-diff__text">
    Offer for
    <del class="u-diff__del"><span class="u-sr">Removed: </span>14 Oak Avenue</del>
    <ins class="u-diff__ins"><span class="u-sr">Added: </span>12 Elm Street</ins>
    is attached
  </p>
</div>

<div class="u-diff u-diff--split" role="group" aria-label="Changes to the listing description">
  <div class="u-diff__side">
    <p class="u-diff__label">Before</p>
    <p class="u-diff__text">
      Bright two-bedroom with
      <del class="u-diff__del"><span class="u-sr">Removed: </span>a small yard</del>.
    </p>
  </div>
  <div class="u-diff__side">
    <p class="u-diff__label">After</p>
    <p class="u-diff__text">
      Bright two-bedroom with
      <ins class="u-diff__ins"><span class="u-sr">Added: </span>a fenced yard</ins>.
    </p>
  </div>
</div>

<div class="u-diff" role="group" aria-label="Changes to listing fields">
  <div class="u-diff__field" data-u-needs-review>
    <p class="u-diff__name">List price <span class="u-tag u-tag--warn u-review-mark">Needs review</span></p>
    <p class="u-diff__before">
      <del class="u-diff__del"><span class="u-sr">Removed: </span>$425,000</del>
    </p>
    <p class="u-diff__after">
      <ins class="u-diff__ins"><span class="u-sr">Added: </span>$415,000</ins>
    </p>
  </div>
</div>
```

## search: Search field

A search input with shared smooth corners, a search icon, a clear button and an optional submit button, legible on glass.

### Use when

People type words to find homes, places or records.

### Use instead

- `combobox` when people pick from suggestions as they type.
- `field` when you ask for a value in a form, not a search.
- `searchable-collection` when search sits with filters and results and you want the whole pattern.

### Where it lives

The bar at the top of the site, the address box on the home page, a filter on a saved-homes list.

### What it balances

- One box is quick, but people expect it to find addresses, cities and codes alike.
- The clear button helps, yet it must not take the place of the browser's own.
- It must stay readable on a photo or glass.

### Contains

`icon`, `button`

### Used inside

`combobox`, `searchable-collection`

### When not to use it

- For choosing from a short fixed list: use a select.
- For form data such as a name: use a field.
- When suggestions must be picked: use a combobox.

Maturity: preview. States: empty, filled, focus, on glass, right-to-left.

- Use a form with role=search, a label (visible or u-sr) and an input type=search (u-search__input).
- The clear button (u-search__clear) is type=button, carries aria-label and an aria-hidden x icon, and is disabled in the markup: it appears once UniformInteractions.mount(document) has run and the field has text.
- Escape also clears the field; the clear button returns focus to the field.

Dependencies: design.css, icons.svg, behaviors/core.js (the clear button), behaviors/search.js (the clear button).

Customization: Placeholder, Submit button (u-button inside u-search), Inside u-glass over photos or maps.

Limitations: Without the script the browser's own clear control shows where the browser has one. No screen-reader (VoiceOver, NVDA) or real-device pass is recorded yet.

```html
<form class="u-search" role="search" action="#search">
  <label class="u-sr" for="search-listings">Search listings</label>
  <svg class="u-icon u-icon--20 u-search__icon" aria-hidden="true"><use href="dist/icons.svg#u-icon-search" /></svg>
  <input
    class="u-search__input"
    id="search-listings"
    name="q"
    type="search"
    placeholder="City, ZIP or address"
    autocomplete="off"
  />
  <button class="u-icon-button u-search__clear" type="button" aria-label="Clear search" disabled>
    <svg class="u-icon u-icon--20" aria-hidden="true"><use href="dist/icons.svg#u-icon-x" /></svg>
  </button>
  <button class="u-button" type="submit">Search</button>
</form>
```

## segmented: Segmented control

Pick one of two to five views or modes from a single track of segments, built from native radio buttons.

### Use when

People switch between two to five views or modes of the same content, and the choice is the value.

### Use instead

- `tabs` when each choice shows its own panel of content.
- `select` when there are more than five options.
- `choice` when the options need descriptions, or several may be chosen.
- `button` when each press is an action, not a value.

### Where it lives

List or map on a results page, for sale or for rent, monthly or yearly on a calculator.

### What it balances

- All options show at once, so the track suits few, short labels.
- It looks like buttons but behaves as radio buttons: one is always on.
- Labels that do not fit wrap, which breaks the tidy track.

### Used inside

`map-list`, `multi-step-intake`

### When not to use it

- For actions: use buttons.
- For many or long options: use a select.
- For content sections: use tabs.

Maturity: preview. States: default, selected, hover, pressed, focus, disabled, long labels, on glass.

- Use a fieldset with a legend (visible or u-sr) and one native input type=radio per segment, sharing a name, each inside its u-segmented__option label.
- Keep exactly one radio checked in the markup so the group has a value without script.
- Arrow keys move and select within the group, Tab leaves it: the browser's radio behavior, unchanged.
- For actions rather than a choice of value, use buttons, not a segmented control.
- The track resolves `--u-radius-md` through `--u-corner-scale`; inner corners are 2px smaller than that effective radius, clamped at zero to match the border and padding.

Dependencies: design.css.

Customization: u-segmented--block (equal full-width segments), Icons inside u-segmented__label, Density: data-u-density="compact".

Limitations: Segments wrap onto a second line when their labels do not fit; keep labels short. No screen-reader (VoiceOver, NVDA) or real-device pass is recorded yet.

```html
<fieldset class="u-segmented">
  <legend>View</legend>
  <div class="u-segmented__track">
    <label class="u-segmented__option"
      ><input class="u-segmented__input" type="radio" name="segmented-view" value="list" checked /><span
        class="u-segmented__label"
        >List</span
      ></label
    >
    <label class="u-segmented__option"
      ><input class="u-segmented__input" type="radio" name="segmented-view" value="gallery" /><span
        class="u-segmented__label"
        >Gallery</span
      ></label
    >
    <label class="u-segmented__option"
      ><input class="u-segmented__input" type="radio" name="segmented-view" value="map" /><span
        class="u-segmented__label"
        >Map</span
      ></label
    >
  </div>
</fieldset>
<fieldset class="u-segmented u-segmented--block">
  <legend>Bedrooms</legend>
  <div class="u-segmented__track">
    <label class="u-segmented__option"
      ><input class="u-segmented__input" type="radio" name="segmented-beds" value="any" checked /><span
        class="u-segmented__label"
        >Any</span
      ></label
    >
    <label class="u-segmented__option"
      ><input class="u-segmented__input" type="radio" name="segmented-beds" value="1" /><span
        class="u-segmented__label"
        >1+</span
      ></label
    >
    <label class="u-segmented__option"
      ><input class="u-segmented__input" type="radio" name="segmented-beds" value="2" /><span
        class="u-segmented__label"
        >2+</span
      ></label
    >
    <label class="u-segmented__option"
      ><input class="u-segmented__input" type="radio" name="segmented-beds" value="3" disabled /><span
        class="u-segmented__label"
        >3+</span
      ></label
    >
  </div>
</fieldset>
```

## select: Select

Choose one option using native keyboard and form behavior, with a styled picker where the browser supports appearance: base-select.

### Use when

People pick one option from a known list, with the browser's own keyboard and form behavior.

### Use instead

- `combobox` when there are many options and people type to narrow them.
- `choice` when there are few options and seeing them all helps.
- `segmented` when two to five modes switch a view.

### Where it lives

State or county in an address form, sort order on a results list, property type in a filter.

### What it balances

- The native menu is dependable on every device, but it can be plain.
- A styled picker is nicer where supported and falls back where it is not.
- A long list is easy to scroll on a phone and hard to search.

### Used inside

`calculator`, `map-list`, `searchable-collection`

### When not to use it

- For picking several: use choice checkboxes.
- For search-as-you-type over many options: use a combobox.
- For two or three options: show them with radio buttons.

Maturity: preview. States: default, required, invalid, disabled, long option, customizable picker.

- Wrap the select in u-select within u-field.
- Browser picker styling is progressive: inside @supports (appearance: base-select); other browsers keep the native menu, which is the fallback and fully usable.
- For search-as-you-type over many options use the combobox.

Dependencies: design.css.

Customization: Label, Options, Required/disabled state.

Limitations: The styled picker needs appearance: base-select; other browsers show the native menu. No search, multi-select or asynchronous options. No screen-reader (VoiceOver, NVDA) or real-device pass is recorded yet.

```html
<div class="u-field">
  <label for="example-status">Status</label>
  <span class="u-select"
    ><select id="example-status" name="status">
      <option>Coming soon</option>
      <option>Active</option>
      <option>Under contract</option>
      <option>Withdrawn after the inspection period and returned to the seller</option>
    </select></span
  >
</div>
<div class="u-field">
  <label for="example-county">County</label>
  <span class="u-select"
    ><select id="example-county" name="county" disabled>
      <option>Choose a state first</option>
    </select></span
  >
</div>
```

## sheet: Sheet and drawer

Slide a panel over the page: a draggable bottom sheet on a phone, a drawer on a wider screen, inline content without a script.

### Use when

Extra content slides over the page: a bottom sheet on a phone, a side drawer on a wider screen.

### Use instead

- `dialog` when people must answer before going on, and the content is short.
- `popover` when the content is small and sits next to its button.
- `panel` when the content can simply stay on the page.

### Where it lives

Filters on a phone results page, a listing's details over the map, a saved-search editor.

### What it balances

- It keeps the page behind in view, but covers much of a small screen.
- Dragging feels natural on a phone and needs a real button for everyone else.
- The Back button should close it, which adds a history entry.

### Contains

`button`

### Used inside

`map-list`, `status-dashboard`

### When not to use it

- For a short confirmation: use a dialog.
- For a hint: use a tooltip or popover.
- For content that belongs on the page: leave it inline.

Maturity: preview. States: no-script, closed, peek, expanded, dragging, drawer, glass, right-to-left.

- Write the content as a section.u-sheet with an id and aria-labelledby, and an opener that links to it with data-u-sheet-open="id" (a link to #id works without a script). Close buttons inside carry data-u-sheet-close and hidden; the script shows them.
- UniformInteractions.mount() moves the section into a dialog. Below 48em it opens at peek on CSS scroll snap, so the browser's own scroll physics drag it between peek, expanded and dismissed; at peek the page stays usable, expanded makes the rest of the page inert and focus stays in the sheet. From 48em it is a drawer at the inline end over a scrim, always expanded.
- Escape, the Back button, a close button and, for the drawer, a press on the scrim close it; focus returns to the opener and uniform:sheet-close fires. UniformInteractions.sheet(element, open) opens or closes it from code.
- The script adds a grab handle at the top of the phone sheet: a real button (.u-sheet__handle, labeled from the string catalog key sheet.handle) across the whole bar, at least 44px tall, with the grab indicator drawn in it. A drag on it drags the sheet; a tap toggles peek and expanded, and aria-expanded follows. It also adds a close icon button (.u-icon-button, key sheet.close) at the end of the header bar, unless the section brings its own .u-sheet__close as its first child.
- u-sheet--inline makes the section a panel of the page from 48em, where it stays where it is written, and a sheet below it, wrapped in its dialog in place. UniformInteractions.sheet(element, true) opens it on a phone and does nothing on a wider screen; an inline sheet adds no history entry and reopens if it was open when the screen narrows.
- data-u-state on the sheet is peek, expanded or dragging. A sheet may carry u-glass: frosted at peek, solid once expanded or dragged; like all glass it carries primary text only, never muted or accent text. data-u-scroll-lock on the sheet locks the page while it is expanded and reserves the scrollbar gutter.
- The family header and footer (dialog.css) apply: write header.u-overlay__header with h2.u-overlay__title and the script adds the close icon button to it at the inline end (the header stays at the top while the content scrolls); a footer.u-overlay__footer sticks to the bottom above the safe area and fills the width below 48em. A section without the header keeps the older bar close button.

Dependencies: design.css, behaviors/core.js, behaviors/sheet.js.

Customization: Content, u-glass, u-sheet--inline, data-u-scroll-lock.

Limitations: Opening adds one history entry so Back closes the sheet; a page that manages history itself should close sheets on its own navigation. Snap positions are fixed (peek shows the top 45%). Screen reader (VoiceOver, NVDA) and real-device passes are not recorded yet.

```html
<a class="u-button" href="#sheet-filters" data-u-sheet-open="sheet-filters">Filters</a>
<section class="u-sheet" id="sheet-filters" aria-labelledby="sheet-filters-title">
  <header class="u-overlay__header">
    <h2 id="sheet-filters-title" class="u-overlay__title">Filters</h2>
  </header>
  <p>Narrow the example results by price and size.</p>
  <footer class="u-overlay__footer">
    <button type="button" class="u-button" data-u-sheet-close hidden>Show results</button>
  </footer>
</section>
```

## skeleton: Skeleton and loading

Hold the layout of content on its way with placeholder shapes, and time loading indicators so fast answers never flash.

### Use when

Content is on its way and you hold its place so the page does not jump.

### Use instead

- `progress` when a task has a known or ongoing amount of work to report.
- `empty` when the content arrived and there is nothing in it.
- `status` when loading is one state among others, such as offline.

### Where it lives

A results list while it loads, a listing page before its photos arrive, a table fetching rows.

### What it balances

- Placeholder shapes calm the wait, but a fast answer should never flash them.
- They must match the real content, or the page still jumps.
- They are decoration, so the wait is also told in words.

### Used inside

`component-states`, `status-dashboard`

### When not to use it

- For work with a count or steps: use progress.
- For content that has loaded and is empty.
- For a wait that lasts a moment: show nothing.

Maturity: preview. States: loading, loaded, error, reduced-motion, fast, slow, arriving.

- Skeletons are decorative (aria-hidden="true") and take the shape of the content: u-skeleton (a line, --u-skeleton-size tall), u-skeleton--text with one span per line, u-skeleton--block (16:9), u-skeleton--avatar for profile placeholders; u-skeleton--circle for circular artwork. The region they fill carries aria-busy="true".
- UniformInteractions.loading(region, work, options) sets aria-busy at once, shows the indicator ([data-u-loading], written hidden) only after 400 ms (delay), writes one status message to the region's role="status" element (at most once every 3 seconds), removes a skeleton the moment the work settles and keeps any other indicator at least 500 ms (minimum) once shown. It resolves with the work's value once the indicator is gone.
- The sweep and the arrival animate transform and opacity only, and both stop under reduced motion: the content just appears, with no movement and no layout shift.
- Arrival: content that replaces a skeleton comes in with one fade and rise (opacity and a small translateY, the enter easing and the slow duration). Put data-u-arrive on the element that holds the content and its direct children arrive 50 ms apart, up to the sixth; the rest arrive with the sixth. The indicator, hidden elements and the status line are left out, and children are counted by position, so keep the indicator and heading outside the marked element for an even rhythm. UniformInteractions.loading() sets the mark on the region (or options.arrive) when a skeleton was shown and the work settles, so content swapped in right after the promise resolves arrives animated; a fast answer that never showed a skeleton does not animate. UniformInteractions.arrive(element) plays or replays it by hand; a button with data-u-arrive-replay="<id>" replays it for that id. Without JavaScript, write data-u-arrive in server-rendered markup and it plays once on load. The script removes the mark when the animation ends, or after one second.

Dependencies: design.css, behaviors/core.js (for the timing, the automatic arrival and the replay button), behaviors/loading.js (for the timing, the automatic arrival and the replay button).

Customization: --u-skeleton-size, Shapes, delay, minimum, message (or string loading.busy), data-u-arrive, options.arrive (element to mark), UniformInteractions.arrive(element).

Limitations: The caller swaps the content in; the kit does not fetch. Screen reader (VoiceOver, NVDA) and real-device passes are not recorded yet.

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

## slider: Slider

Choose a value in a range with a native range input, with a 44px hit area on touch screens.

### Use when

People choose one value along a range and an approximate value is good enough.

### Use instead

- `field` when people must type an exact number, such as a price range.
- `select` when the values are a short list of fixed steps.
- `calculator` when the sliders feed a result you want to show whole.

### Where it lives

A mortgage down-payment share, a commute time, the search radius around a place.

### What it balances

- Dragging is quick, but it cannot give an exact number.
- A thumb is small, so touch screens get a larger hit area.
- The chosen value must be written beside it, not only drawn.

### Used inside

`calculator`

### When not to use it

- For a price range: use two number fields.
- For an exact amount: use a field.
- For a choice among named options: use a select or choice.

Maturity: preview. States: default, hover, pressed, focus, disabled, right-to-left.

- Use a native input type=range inside a labelled u-field.
- Show the chosen value as text next to the control when it matters, and keep it equal to the input's value.
- For a price range use two whole-number fields under one legend (the field entry's price-range recipe), not two sliders: a native range input has one thumb and gives no way to type an exact price.

Dependencies: design.css, widgets.css, behaviors/core.js, behaviors/slider.js, UniformInteractions.mount(document).

Customization: Range limits, Step, --u-slider-progress (set by the script).

Limitations: The filled track and live text readout need interactions.js. Author the associated output hidden so it appears only when synchronized; without script, the native range remains usable and announces its current value. No screen-reader (VoiceOver, NVDA) or real-device pass is recorded yet.

```html
<div class="u-field">
  <label for="slider-demo">Estimated amount <output for="slider-demo" hidden>50</output></label>
  <input type="range" id="slider-demo" class="u-slider" min="0" max="100" value="50" />
</div>
<div class="u-field">
  <label for="slider-disabled">Down payment (locked)</label>
  <input type="range" id="slider-disabled" class="u-slider" min="0" max="100" value="20" disabled />
</div>
```

## stats: Stats

Show a few headline numbers with their change and the period it compares, including the four kinds of empty value.

### Use when

You show a few headline numbers with their change and the period they compare.

### Use instead

- `facts` when the labels and values describe one record and nothing changes.
- `table` when people compare many records by column.
- `charts` when the trend over time is the point.
- `status-dashboard` when you want the full dashboard with its states.

### Where it lives

A listing agent's views and saves this week, a market summary with median price, days on market.

### What it balances

- A big number is easy to read, but it is empty without its period.
- An unknown, a zero and a withheld value are different and must read differently.
- Up is not always good, so the trend is said in words.

### Used inside

`status-dashboard`

### When not to use it

- For details of one home: use facts.
- For more than a handful of numbers: use a table.
- For a trend: use a chart.

Maturity: preview. States: known, unknown, not-applicable, zero, withheld, loading, trend-up, trend-down, trend-flat.

- A dl.u-stats of div.u-stat, each a dt (what is counted) and a dd (the value).
- A change is a dd.u-stat__delta with data-u-trend of up, down or flat; write the signed number and the period in text (a falling number takes a real minus sign, U+2212, or Intl signDisplay), and put the word Up or Down in a u-sr span, because the arrow is a shape and the tone color is only support. data-u-tone of positive or negative adds a success or danger color to the text; omit it when the direction is not good or bad.
- Unknown, not applicable, withheld and zero are marked data-u-state on the value dd and say which in words (UniformFormat.put writes the words and returns the kind to set); a number never stands for an unknown.
- While a value loads, set aria-busy="true" on the u-stat and write Loading as its value; the word is shown quieter and pulsing, and read as it is, until the number arrives.
- A caption or note under the value is a dd.u-stat__note.

Dependencies: design.css, format.js (only to format values).

Customization: Terms, Values, --u-stat-min (smallest column, default 12rem), data-u-density on an ancestor.

Limitations: The kit computes no change or trend; the number and its period are yours to state. Columns come from the width the grid has (auto-fit); the order is the document order.

```html
<dl class="u-stats">
  <div class="u-stat">
    <dt>Active listings</dt>
    <dd>128</dd>
    <dd class="u-stat__delta" data-u-trend="up" data-u-tone="positive">
      <span><span class="u-sr">Up </span>+4.2% since last month</span>
    </dd>
  </div>
  <div class="u-stat">
    <dt>Days on market</dt>
    <dd>41</dd>
    <dd class="u-stat__delta" data-u-trend="down">
      <span><span class="u-sr">Down </span>−3 days since last month</span>
    </dd>
  </div>
  <div class="u-stat">
    <dt>Closed this quarter</dt>
    <dd data-u-state="unknown">Unknown</dd>
    <dd class="u-stat__note">Counts arrive after month end</dd>
  </div>
  <div class="u-stat">
    <dt>Pending fees</dt>
    <dd data-u-state="zero"><span aria-hidden="true">$0</span><span class="u-sr">$0, none</span></dd>
  </div>
  <div class="u-stat">
    <dt>Referral volume</dt>
    <dd data-u-state="not-applicable">Not applicable</dd>
  </div>
  <div class="u-stat">
    <dt>Wire reference</dt>
    <dd data-u-state="withheld">Withheld</dd>
  </div>
  <div class="u-stat" aria-busy="true">
    <dt>Saved searches</dt>
    <dd>Loading</dd>
  </div>
</dl>
```

## status: Tag and status

Short labels for listing facts and record status.

### Use when

You label a home or record with a short state, such as Active, Pending or Sold.

### Use instead

- `feedback` when the message needs a full sentence or an action.
- `facts` when the state is one fact among many in a list of details.
- `progress` when the state is a share of a task done, not a label.

### Where it lives

The corner of a listing card, a row in a deals table, a line in the activity feed and the header of a listing page.

### What it balances

- Keep status readable without relying on color.
- Use short labels that remain secondary to the record itself.

### Used inside

`calculator`, `card`, `component-states`, `map-list`, `multi-step-intake`, `property-detail`, `review`, `searchable-collection`, `status-dashboard`, `table`

### When not to use it

- For an action: use a button or link.

Maturity: preview. States: neutral, success, warning, danger, info, long-content.

- Add a status modifier to the same element as `u-tag`. Its edge and marker are supplied automatically.
- Write the status in the label, such as Active or Pending. The built-in marker is decorative; color is not the only way to read the status.

Dependencies: design.css.

Customization: `u-tag`: a plain label, such as Corner lot., `u-tag--neutral`: a muted edge without an icon, such as Sold., `u-tag--ok`: a success marker, such as Active., `u-tag--warn`: a warning marker, such as Pending., `u-tag--danger`: a danger marker, such as Withdrawn., `u-tag--info`: an information marker, such as Under contract..

Limitations: Tags do not update themselves. Your application changes the label and modifier when the record changes. Keep labels short. Long labels wrap between words; an oversized single word may be clipped. A status label does not establish verification or authorization. VoiceOver, NVDA and real-device checks have not been recorded.

```html
<span class="u-tag u-tag--info">Coming soon</span>
<span class="u-tag">Corner lot</span>
<span class="u-tag u-tag--neutral">Sold</span>
<span class="u-tag u-tag--ok">Active</span>
<span class="u-tag u-tag--warn">Pending</span>
<span class="u-tag u-tag--danger">Withdrawn</span>
<span class="u-tag u-tag--info">Under contract</span>
```

## switch: Switch

Turn a setting on or off at once with a native checkbox exposed as a switch.

### Use when

A setting turns on or off at once, with no save button.

### Use instead

- `choice` when the answer is submitted later with a form, or several options may apply.
- `segmented` when the person picks between two named modes.
- `button` when the press is an action, not a state.

### Where it lives

Alerts for new listings, show sold homes on the map, email me about price drops.

### What it balances

- Immediate effect is clear, but a mistaken tap changes something at once.
- The words stay the same, so the thumb must show the state.
- It must work as a checkbox without a script.

### When not to use it

- In a form sent later: use a checkbox.
- For an action such as Save: use a button.
- For choosing between two named modes: use a segmented control.

Maturity: preview. States: off, on, hover, pressed, focus, disabled, long label.

- Use input type=checkbox role="switch" (u-switch__input) followed by an aria-hidden u-switch__track, inside a u-switch label with the words.
- Use a switch only for a setting that applies immediately; inside a form that is submitted later, use a checkbox.
- It toggles and submits without script: the browser's checkbox does the work.

Dependencies: design.css.

Customization: Label text, Density: data-u-density="compact".

Limitations: The words do not change with the state; the thumb's position and fill show it, and assistive technology announces on or off. No screen-reader (VoiceOver, NVDA) or real-device pass is recorded yet.

```html
<div class="u-stack">
  <label class="u-switch"
    ><input class="u-switch__input" type="checkbox" role="switch" name="alerts" checked /><span
      class="u-switch__track"
      aria-hidden="true"
    ></span>
    Email me new listings</label
  >
  <label class="u-switch"
    ><input class="u-switch__input" type="checkbox" role="switch" name="sms" /><span
      class="u-switch__track"
      aria-hidden="true"
    ></span>
    Text me about showings</label
  >
  <label class="u-switch"
    ><input class="u-switch__input" type="checkbox" role="switch" name="calls" disabled /><span
      class="u-switch__track"
      aria-hidden="true"
    ></span>
    Phone calls (unavailable)</label
  >
</div>
```

## table: Data table

Display comparable records with column and row semantics, and fit them to a narrow screen by one of two documented choices.

### Use when

People compare many records of the same kind by column and sort them.

### Use instead

- `matrix` when the cells are a grid of yes, no or levels across options.
- `card` when each record is a tile with a photo that people scan.
- `stats` when you show only a few headline numbers.
- `facts` when the details belong to one record.

### Where it lives

Comparable sales, a pipeline of offers, a rent roll, the agent's own listings.

### What it balances

- Columns compare well, but a phone is narrow, so each table picks scroll or stack.
- Sorting helps, but it reorders only the rows in the page.
- A missing value must say why, not leave a blank.

### Contains

`button`, `status`

### Used inside

`calculator`, `property-detail`, `searchable-collection`

### When not to use it

- For one record: use facts.
- For layout: use layout classes, not a table.
- For thousands of rows: paging and selection are not included.

Maturity: preview. States: populated, loading, empty, error, partial, offline, filtered-empty, sorted, long-content, stacked.

- Use headers with scope. Wrap the table in .u-table with role="region", an aria-label and tabindex="0": the wrapper scrolls sideways, so a keyboard must be able to reach it.
- Choose how a narrow screen is served, per table. Scroll (the default): the wrapper scrolls and shows a shadow on the edge that has more; add u-table--sticky-col to keep the first column in view and u-table--sticky-head to keep the header in view (the wrapper then scrolls vertically inside --u-table-max-block). Stack: add u-table--stack and write each cell's column header text in data-u-label; below 40rem of the table's own width every row becomes a block of labeled lines, and the header row stays for assistive technology. Give a stacked table role="table", "rowgroup", "row", "columnheader", "rowheader" and "cell" on its elements, because some browsers drop table semantics when rows are laid out as blocks.
- Number columns carry u-table__num on the th and the tds: tabular figures, aligned at the end, on one line. An empty value is marked data-u-state="unknown", "not-applicable" or "withheld" and says which in words (UniformFormat.put writes the words and returns the kind to set).
- Rows that stand in for data are a tr.u-table__status with a data-u-state of loading, empty, error, partial or offline and a td across all columns holding the words; a loading table also sets aria-busy="true" and puts the message in a role="status" element. Use u-table__skeleton for a placeholder bar.
- Sorting: add data-u-sortable to the table and data-u-sort to each sortable th, then call UniformInteractions.mount(); the script wraps the header text in a u-sort button, sets aria-sort on the pressed header and reorders the first tbody (by data-u-value, else the cell text; unknown values last). Without the script the headers are plain text and the rows keep the order they were written in; to sort without scripts, render the sorted rows on the server and mark the header aria-sort. A u-sort link or button you write yourself gets the same arrow from aria-sort.
- A table on a raised panel (.u-panel) takes that surface for its edge shadows; on any other surface set --u-table-surface.

Dependencies: design.css, behaviors/core.js (only for sorting), behaviors/table.js (only for sorting).

Customization: Columns, Cell content, Row actions, --u-table-surface, --u-table-max-block, Narrow screen: scroll or u-table--stack, u-table--sticky-col, u-table--sticky-head, u-table__num.

Limitations: Pagination, column resizing, row selection and virtualization are not included; large record sets should be paged by the application before they reach the table. Sorting orders the rows already in the page; it does not announce the new order, so name the sort in your own status text if people need it. Title search and status filtering come from the separate collection controller. The stack breakpoint is 40rem of the table's own width and is not configurable without overriding the container query. Edge shadows are not drawn in forced-colors mode; the scroll region keeps its focus ring and its scrollbar there.

```html
<div class="u-stack">
  <div
    class="u-table u-table--sticky-col"
    tabindex="0"
    role="region"
    aria-label="Example registry, scrolls sideways"
  >
    <table data-u-sortable>
      <thead>
        <tr>
          <th scope="col" data-u-sort aria-sort="ascending">Name</th>
          <th scope="col">Role</th>
          <th scope="col" class="u-table__num" data-u-sort>Open files</th>
          <th scope="col" class="u-table__num" data-u-sort>Balance</th>
          <th scope="col">Status</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <th scope="row">Alex Morgan</th>
          <td>Example role</td>
          <td class="u-table__num">27</td>
          <td class="u-table__num" data-u-value="0">$0.00<span class="u-sr">, none</span></td>
          <td><span class="u-status" data-u-status="success" aria-hidden="true"></span> Active</td>
        </tr>
        <tr>
          <th scope="row">Jordan Rivera</th>
          <td>Example role</td>
          <td class="u-table__num">12</td>
          <td class="u-table__num" data-u-value="1250">$1,250.00</td>
          <td><span class="u-status" data-u-status="success" aria-hidden="true"></span> Active</td>
        </tr>
        <tr>
          <th scope="row">Sam Lee</th>
          <td>Example role</td>
          <td class="u-table__num">3</td>
          <td class="u-table__num" data-u-state="unknown">
            <span aria-hidden="true">—</span><span class="u-sr">Unknown</span>
          </td>
          <td><span class="u-status" data-u-status="warning" aria-hidden="true"></span> Pending</td>
        </tr>
      </tbody>
    </table>
  </div>
  <div
    class="u-table u-table--stack"
    tabindex="0"
    role="region"
    aria-label="Example registry, stacks when narrow"
  >
    <table role="table">
      <thead role="rowgroup">
        <tr role="row">
          <th role="columnheader" scope="col">Name</th>
          <th role="columnheader" scope="col">Role</th>
          <th role="columnheader" scope="col" class="u-table__num">Open files</th>
          <th role="columnheader" scope="col">Status</th>
        </tr>
      </thead>
      <tbody role="rowgroup">
        <tr role="row">
          <th role="rowheader" scope="row">Jordan Rivera</th>
          <td role="cell" data-u-label="Role">Example role</td>
          <td role="cell" data-u-label="Open files" class="u-table__num">12</td>
          <td role="cell" data-u-label="Status">
            <span class="u-status" data-u-status="success" aria-hidden="true"></span> Active
          </td>
        </tr>
        <tr role="row">
          <th role="rowheader" scope="row">Sam Lee</th>
          <td role="cell" data-u-label="Role">Example role</td>
          <td role="cell" data-u-label="Open files" class="u-table__num">3</td>
          <td role="cell" data-u-label="Status">
            <span class="u-status" data-u-status="warning" aria-hidden="true"></span> Pending
          </td>
        </tr>
      </tbody>
    </table>
  </div>
  <div class="u-table" tabindex="0" role="region" aria-label="Loading example">
    <table aria-busy="true">
      <thead>
        <tr>
          <th scope="col">Name</th>
          <th scope="col">Role</th>
        </tr>
      </thead>
      <tbody>
        <tr class="u-table__status" data-u-state="loading">
          <td colspan="2">
            <div role="status">Loading the registry</div>
            <span class="u-table__skeleton" aria-hidden="true"></span>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
  <div class="u-table" tabindex="0" role="region" aria-label="Empty example">
    <table>
      <thead>
        <tr>
          <th scope="col">Name</th>
          <th scope="col">Role</th>
        </tr>
      </thead>
      <tbody>
        <tr class="u-table__status" data-u-state="empty">
          <td colspan="2">No records match these filters.</td>
        </tr>
      </tbody>
    </table>
  </div>
  <div class="u-table" tabindex="0" role="region" aria-label="Error example">
    <table>
      <thead>
        <tr>
          <th scope="col">Name</th>
          <th scope="col">Role</th>
        </tr>
      </thead>
      <tbody>
        <tr class="u-table__status" data-u-state="error">
          <td colspan="2">
            The registry could not be loaded. Nothing was changed.
            <button type="button" class="u-button u-button--quiet">Try again</button>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</div>
```

## tabs: Tabs

Show one of several related panels at a time, named by tabs, with every panel readable in order without a script.

### Use when

One of several related panels shows at a time, each named by a tab.

### Use instead

- `segmented` when the choice is a mode of one view, not separate panels.
- `navigation` when each choice is a different page.
- `panel` when the sections are short and everyone should see them all.

### Where it lives

Overview, photos, schools and history on a listing page, or the steps of an account area.

### What it balances

- Hiding panels saves space, but people may miss what they cannot see.
- Without a script every panel still reads in order.
- Many tabs scroll sideways on a narrow screen.

### When not to use it

- When people need to compare panels side by side.
- For going to other pages: use navigation.
- For one or two short sections: show both.

Maturity: preview. States: no-script, selected, keyboard, narrow, long-content, right-to-left.

- Write a .u-tabs holding .u-tabs__panel sections, each with an id and a .u-tabs__heading. Without a script every panel shows under its heading.
- UniformInteractions.mount() builds the tab list from the headings (data-u-tab-label on a panel overrides a name; data-u-tabs-label names the list) or fills a .u-tabs__list you wrote, which may carry u-glass to float as a sticky glass bar. It follows the APG tabs pattern with automatic activation: one tab stop, Left and Right (mirrored right to left) move and select, Home and End go to the ends, and the selected panel is focusable.
- The first panel is selected unless a panel carries data-u-selected or the page address names a panel id. Selecting fires uniform:tab-change with { index, id }.
- On a narrow container the tab list uses the native horizontal overflow primitive with focus clearance; every tab is at least the coarse target tall.

Dependencies: design.css, behaviors/core.js, behaviors/tabs.js.

Customization: Panels and headings, data-u-tab-label, data-u-tabs-label, data-u-selected, u-glass on .u-tabs__list.

Limitations: Horizontal tabs only; the selection is not written to the address. Panels are in the page from the start; loading a panel's content on demand is application code. Screen reader (VoiceOver, NVDA) and real-device passes are not recorded yet.

```html
<div class="u-tabs" data-u-tabs-label="Listing details">
  <section class="u-tabs__panel" id="tabs-overview">
    <h3 class="u-tabs__heading">Overview</h3>
    <p>A two-bedroom example home with a garden and a short walk to the station.</p>
  </section>
  <section class="u-tabs__panel" id="tabs-costs">
    <h3 class="u-tabs__heading">Costs</h3>
    <p>Example monthly costs: rent, service charge and utilities.</p>
  </section>
  <section class="u-tabs__panel" id="tabs-documents">
    <h3 class="u-tabs__heading">Documents</h3>
    <p>No documents yet.</p>
  </section>
</div>
```

## toast: Toast

Confirm an action in a short polite notice anchored to the window, with a real Undo button.

### Use when

A short notice confirms an action that just happened, often with Undo.

### Use instead

- `feedback` when the message must stay on the page, or the server writes it.
- `dialog` when people must answer before going on.
- `review` when someone must approve or reject work before it takes effect.

### Where it lives

Home saved, search saved, message sent, listing removed with a chance to undo.

### What it balances

- It does not interrupt, yet it can leave before it is read, so it pauses while hovered or focused and is never the only record of what happened.
- Anchored to the window, it always appears in the same place, so people learn where to look.
- Several at once become noise, so only three show.

### Contains

`button`

### When not to use it

- For an error people must fix: use feedback in the form.
- For anything they must not miss.
- Without a script: use a callout.

Maturity: preview. States: shown, with-undo, paused, stacked, dismissed, long-content.

- Call UniformInteractions.toast(message, { undo, action: { label, run }, near, timeout }). It writes into the page's one toast region (div.u-toaster role="status" aria-live="polite"; the script adds one if missing), so it is announced politely and never takes focus.
- undo adds an Undo button (a real button) that calls it and closes the toast. A toast with a button stays until it is dismissed, so a keyboard user can always reach its Undo; one without leaves after 6 s. timeout sets another duration. The time stops while the pointer is over the region or focus is in it.
- At most three show; a fourth sends the oldest away. Placement is configurable and viewport-anchored by default. While a modal dialog is open the region moves into it, so Undo is reachable.
- A toast floats above the page: a raised surface lifted one step, a visible edge, the elevation-3 shadow and a short rise-and-fade on enter (transform and opacity only; none under reduced motion), so it never reads as part of the layout beneath it.
- Message text is set with textContent. The button words come from the string catalog (toast.undo, toast.close).
- Toasts anchor to the viewport at bottom-center by default. Set placement per call or data-u-toast-placement on the region for top/bottom and logical start/center/end positions. Element-relative placement requires placement: near and near: element.

Dependencies: design.css, behaviors/core.js, behaviors/toast.js.

Customization: Message, Undo or one action, near, timeout, Strings toast.undo and toast.close, placement: bottom-start, bottom-center, bottom-end, top-start, top-center, top-end, near.

Limitations: Needs the script; a message the server renders is a callout. Screen reader (VoiceOver, NVDA) and real-device passes are not recorded yet.

```html
<button type="button" class="u-button" id="toast-archive">Archive example</button>
<div class="u-toaster" role="status" aria-live="polite"></div>
<!-- On click: UniformInteractions.toast("Example archived.", { undo: restore, near: button }) -->
```

## tooltip: Tooltip

Describe a control in a few words on hover and keyboard focus, without ever holding information a person needs.

### Use when

You describe a control in a few plain words on hover and keyboard focus.

### Use instead

- `popover` when the content has links, controls or more than a short phrase.
- `feedback` when people need the information to continue.
- `icon` when a visible label would do the work.

### Where it lives

Naming an icon-only button on a map, spelling out an abbreviation in a facts row.

### What it balances

- It adds help without taking space, but touch screens do not show it.
- It appears after a short delay so passing the pointer does not flash it.
- Assistive technology reads it whether or not it shows.

### When not to use it

- For anything people need to know: write it on the page.
- For links or buttons: use a popover.
- For long text.

Maturity: preview. States: hidden, hover, focus, dismissed, long-content.

- Write span.u-tooltip with an id, role="tooltip" and popover="manual", and point the control's aria-describedby at it: assistive technology reads the description whether or not it shows.
- UniformInteractions.mount() (popover part) shows it after a 300 ms hover or at once on keyboard focus, keeps it while the pointer is over it, and hides it on Escape (before any dialog around it), blur or leave. Touch never shows it.
- Placement: above the control with CSS anchor positioning where supported, else measured by the script; it flips below when there is no room.

Dependencies: design.css, behaviors/core.js, behaviors/popover.js.

Customization: Text.

Limitations: Never the only place for essential information: touch screens do not show it, and without a script it stays hidden. Plain text only; for links or controls use a popover. Screen reader (VoiceOver, NVDA) and real-device passes are not recorded yet.

```html
<button type="button" class="u-button u-button--quiet" aria-describedby="tooltip-save">Save search</button>
<span class="u-tooltip" id="tooltip-save" role="tooltip" popover="manual"
  >Saved searches are kept on this device.</span
>
```

## tour: Tour embed

Embed a 3D tour or walkthrough behind a poster, so nothing from the tour's site loads until the person asks.

### Use when

You embed a 3D tour or walkthrough from another site and want nothing loaded until asked.

### Use instead

- `gallery` when the photos are your own stills.
- `carousel` when people swipe through a few photos.
- `viewer` when people open photos full screen.

### Where it lives

A listing page's walkthrough, shown behind a poster photo with a note on where it comes from.

### What it balances

- The poster keeps the page fast and private, but the tour needs one more tap.
- The tour comes from another site, so your policy must allow it.
- A slow tour must say so, because the page cannot see its errors.

### Used inside

`property-detail`

### When not to use it

- For your own photos: use a gallery.
- For a video you host.
- When the tour's site cannot be named in your security policy.

Maturity: preview. States: poster, loading, loaded, slow, offline, no script (link).

- A figure.u-tour holds a u-tour__frame with your own poster image (u-tour__poster, alt="" when the link names it) and a link, u-tour__load, to the tour's own page, marked data-u-tour="<embed URL>" and data-u-tour-title naming the frame. Without script the link opens the tour's page.
- With the script a plain click swaps in the iframe in the same box and moves focus into it; only http and https embed URLs load. A figcaption (u-tour__note) says where the tour comes from and keeps a plain link to it.
- Allow the tour's origin in your Content Security Policy: frame-src https://<tour host>. Nothing else is needed: the poster is your own, and the kit adds no script, style or connection of its own.

Dependencies: design.css, behaviors/core.js, behaviors/tour.js, UniformInteractions.mount(document).

Customization: --u-tour-ratio, Strings: tour.* (loading, offline, slow, title).

Limitations: A frame's load errors are not visible to the page, so a tour that fails shows tour.slow after 20 seconds instead of an error. No screen-reader (VoiceOver, NVDA) or real-device pass is recorded yet.

```html
<figure class="u-tour">
  <div class="u-tour__frame">
    <img
      class="u-tour__poster"
      src="/design/gallery/img/modern_interior.jpg"
      alt=""
      width="800"
      height="446"
    />
    <a
      class="u-tour__load"
      href="/design/gallery/img/sample_tour.html"
      data-u-tour="/design/gallery/img/sample_tour.html"
      data-u-tour-title="Sample walkthrough of the house"
    >
      <span class="u-tour__label"
        ><span class="u-tour__play" aria-hidden="true"
          ><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M7 4l13 8-13 8z" /></svg></span
        >Start the walkthrough</span
      >
    </a>
  </div>
  <figcaption class="u-tour__note">
    The walkthrough loads only when you start it.
    <a href="/design/gallery/img/sample_tour.html">Open it on its own page</a>.
  </figcaption>
</figure>
```

## viewer: Photo viewer

Full-screen photo viewer in a native modal dialog: one photo at a time with a count on wider screens, a sheet of every photo grouped by room on phones.

### Use when

People open a listing's photos full screen, one at a time or as a sheet on a phone.

### Use instead

- `gallery` when the photos are shown on the page and need no full-screen view.
- `carousel` when people swipe a few photos in place.
- `dialog` when the full-screen content is not photos.

### Where it lives

The photos of a listing opened from its gallery, grouped by room, with a count.

### What it balances

- Big photos sell the home, but they cover the page and need an easy way out.
- A swipe feels natural, and arrow keys and buttons must do the same.
- On a phone a list of every photo beats paging one at a time.

### Contains

`icon`, `button`

### Used inside

`property-detail`

### When not to use it

- For one small image: leave it on the page.
- For video or a tour: use the tour.
- For non-photo content: use a dialog.

Maturity: preview. States: closed, open, first, last, loading, failed photo, phone sheet, dismissing, right to left.

- Use a native dialog.u-viewer with an aria-label, a u-viewer__content holding a close button (u-icon-button u-icon-button--overlay u-viewer__close), the photo img, previous and next buttons (u-icon-button u-icon-button--overlay u-viewer__nav--prev and --next, with aria-labels, hidden) and a u-viewer__caption.
- Open it from a gallery or carousel marked data-u-viewer="<dialog id>", whose photos are links to their full-size files, or call UniformInteractions.openViewer(dialog, photos, { index, opener }) with photos as { src, alt, caption, group, width, height }. A plain dialog can still be opened with data-u-dialog-open.
- Wider screens: previous and next, the arrow keys (mirrored in right-to-left text), Home and End, Escape, and a sideways finger drag that the photo follows (transform only). The count ("3 of 12", or "Kitchen, 3 of 12") is a status line in primary text on the frosted glass. Opened by a tap or click, focus goes to the dialog, so no ring shows on the close control; from the keyboard it goes to the close control. Closing returns focus to the photo that opened it.
- On phones the viewer is a sheet on CSS scroll snap with a grab handle centered in a bar at its top and the close control at the bar's end; the bar sticks while the photos scroll under it, so neither control ever sits on a photo. The browser's own scroll physics drag, reverse and spring it back, and the script only opens, places and closes it: it opens with the chosen photo just under the bar (under its room's heading when it is the room's first), adding room after the last photo when needed. Each room is a labelled group. Photos keep the system long-press save and share menu.

Dependencies: design.css, widgets.css, behaviors/core.js, behaviors/viewer.js, UniformInteractions.mount(document).

Customization: Photos, Captions, Strings: viewer.* (count, countGroup, caption, error).

Limitations: Dismissing past the snap threshold closes the dialog with a short exit animation; real-device feel (momentum, rubber-banding) is verified by hand. No screen-reader (VoiceOver, NVDA) or real-device pass is recorded yet.

```html
<dialog id="photo-viewer" class="u-viewer" aria-label="Photos">
  <div class="u-viewer__content">
    <button
      type="button"
      data-u-dialog-close
      class="u-icon-button u-icon-button--overlay u-viewer__close"
      aria-label="Close photos"
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
        <path d="M18 6L6 18M6 6l12 12" />
      </svg>
    </button>
    <button
      type="button"
      class="u-icon-button u-icon-button--overlay u-viewer__nav u-viewer__nav--prev"
      aria-label="Previous photo"
      hidden
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
        <path d="M15 18l-6-6 6-6" />
      </svg>
    </button>
    <img
      src="/design/gallery/img/modern_interior.jpg"
      alt="Living room with tall windows"
      width="800"
      height="446"
    />
    <button
      type="button"
      class="u-icon-button u-icon-button--overlay u-viewer__nav u-viewer__nav--next"
      aria-label="Next photo"
      hidden
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
        <path d="M9 18l6-6-6-6" />
      </svg>
    </button>
    <div class="u-viewer__caption">Living room · AI-generated sample photo</div>
  </div>
</dialog>
```

## application-shell: Application Shell

Standard layout framework for Uniform web applications, including responsive navigation and workspace areas.

### Use when

You build a signed-in app with a menu and a working area, such as the agent portal.

### Use instead

- `site-shell` when you build a public, reading-style site with a header and no side menu.
- `layout` when you arrange content inside a page that already has its frame.

### Where it lives

The agent portal: a side menu with Listings, Showings, Leads and Documents, and a work area that holds whichever screen is open. On a phone the menu folds into one button.

### What it balances

- People work in the app for hours, so the menu must stay put while the work area changes.
- A phone has no room for a side menu, so it must fold away without losing any destination.
- Light and dark brand marks both have to be present or the logo disappears in one mode.

### Contains

`navigation`, `icon`

### When not to use it

- For a public site that people read and leave: use the site shell.
- For a single task page with no menu, such as a short buyer form: a focused flow needs no frame.
- Nested inside another app frame: one shell per page.

Maturity: preview. States: initial.

- Always use u-app as the top-level container.
- Mobile navigation uses a <details> element for the collapsible menu.
- Include both light and dark theme brand marks.

Dependencies: design.css.

Customization: Content, Navigation links.

Limitations: Theme toggle requires client-side JavaScript (e.g. theme.js) for logic.

```html
<div class="u-app">
  <aside class="u-app__nav" aria-label="Workflows">
    <a class="u-app__brand" href="#" aria-label="Uniform Design">
      <img
        class="u-app__brand-dark"
        src="../dist/svg/uniform-wordmark-on-dark.svg"
        width="136"
        height="30"
        alt="Uniform"
      />
      <img
        class="u-app__brand-light"
        src="../dist/svg/uniform-wordmark-color.svg"
        width="136"
        height="30"
        alt="Uniform"
      />
    </a>
    <nav class="u-nav u-app__desktop-nav" aria-label="Application navigation">
      <a href="#" aria-current="page"><span>Dashboard</span></a>
      <a href="#"><span>Listings</span></a>
    </nav>
    <details class="u-app__mobile-nav">
      <summary aria-label="Menu">
        <svg
          viewBox="0 0 24 24"
          width="20"
          height="20"
          fill="none"
          stroke="currentColor"
          stroke-width="1.5"
          aria-hidden="true"
        >
          <path d="M4 6h16M4 12h16M4 18h16" />
        </svg>
        <span class="u-sr">Menu</span>
      </summary>
      <nav class="u-nav" aria-label="Mobile navigation">
        <a href="#" aria-current="page"><span>Dashboard</span></a>
        <a href="#"><span>Listings</span></a>
      </nav>
    </details>
    <div class="u-app__utility">
      <span class="u-app__utility-label">Appearance</span>
      <button type="button" class="u-icon-button" aria-label="Switch theme">
        <svg
          viewBox="0 0 24 24"
          width="20"
          height="20"
          fill="none"
          stroke="currentColor"
          stroke-width="1.5"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" />
        </svg>
      </button>
    </div>
  </aside>
  <main class="u-workspace">
    <header class="u-page-header">
      <div>
        <h1 class="u-page-title">Dashboard<span class="u-dot" aria-hidden="true"></span></h1>
      </div>
    </header>
    <div class="u-stack">
      <p>Workspace content goes here.</p>
    </div>
  </main>
</div>
```

## calculator: Payment calculator

Estimate a monthly payment from price, down payment, rate and term, with a table of every part and the assumption behind it.

### Use when

People estimate a monthly payment and need to see each part and the assumption behind it.

### Use instead

- `field` when you only collect a number and do not compute anything.
- `table` when you list fixed figures that never change with inputs.

### Where it lives

A listing page or buyer tools page: a buyer tries a price, a down payment and a rate, and sees principal and interest, tax, insurance and the total.

### What it balances

- A buyer wants one number fast, yet every part of it must be visible so it is not a promise.
- Example rates and taxes are only estimates, so the page must say so beside the result.
- A wrong entry should not blank the whole result, only the parts that depend on it.

### Contains

`field`, `select`, `choice`, `slider`, `table`, `status`, `panel`

### When not to use it

- To quote a loan or approve a buyer: it is an estimate with example values.
- When rates and taxes are not yours to supply: replace the fixtures with your own source first.
- To collect an application: use the multi-step intake.

Maturity: preview. States: default, adjusted, invalid, incomplete.

- Label every assumption as an input and show its value next to the result.
- Use application-owned rates; the fixture values are examples the adopter replaces.
- Numeric fields are text inputs with inputmode; they are parsed with the page locale and never reformatted while invalid.
- Show an error beside its field with aria-invalid and a described-by message, never as a live region.
- A part that does not apply (property tax and insurance switched off, no mortgage insurance at 20% down or more) reads Not applicable, with the reason in the assumption column; it is never shown as $0.
- An invalid field leaves the parts that do not depend on it as they are. The parts that do, and the total, read Unknown (a dash with the word for assistive technology) until the field is fixed; the assumption of every field that parsed stays.
- Load format.js, then calculator.js. Elements with data-u-calculator connect themselves; UniformCalculator.connect(root, { locale, strings }) connects one by hand. Override script text with window.UniformCalculatorStrings or the strings option.
- Compose inputs with u-field__control/u-field__affix, label accessories with u-field__header, and numeric table cells with u-table__num. Earlier u-calculator__input, __prefix, __control, __label-row and __amount classes remain compatible for existing copied markup.

Dependencies: design.css, widgets.css, format.js, calculator.js, strings.js (only to add languages).

Customization: Inputs, Assumptions, Currency (data-u-currency), Strings.

Limitations: Fixture values for tax, insurance and mortgage insurance are examples, not quotes. Mortgage insurance applies below a 20% down payment; real programs differ.

```html
<div class="u-page-header">
  <div>
    <span class="u-tag">Pattern · components</span>
    <h1 class="u-page-title">Financial calculator<span class="u-dot" aria-hidden="true"></span></h1>
    <p class="u-lede">Interactive estimation for monthly costs, with every assumption shown.</p>
  </div>
</div>
<section data-u-calculator data-u-currency="USD" aria-label="Sample calculator">
  <div class="u-columns">
    <div class="u-stack">
      <section class="u-panel u-panel--accent">
        <h2 class="u-section-heading">Estimate your payments</h2>
        <p class="u-hint">
          Adjust the variables to explore an illustrative monthly payment. Estimate only, not an offer of
          credit.
        </p>

        <div class="u-field">
          <label for="calc-price">Home price</label>
          <div class="u-field__control">
            <span class="u-field__affix" data-u-currency-symbol aria-hidden="true">$</span>
            <input
              type="text"
              inputmode="numeric"
              autocomplete="off"
              spellcheck="false"
              id="calc-price"
              value="450,000"
              data-u-value="450000"
              aria-describedby="calc-price-error"
            />
          </div>
          <span class="u-field__error" id="calc-price-error" hidden></span>
        </div>

        <div class="u-field">
          <div class="u-field__header">
            <label for="calc-down">Down payment</label>
            <span class="u-hint u-calculator__percent" id="calc-down-percent">20% ($90,000)</span>
          </div>
          <input type="range" class="u-slider" id="calc-down" min="0" max="100" value="20" step="1" />
        </div>

        <div class="u-form-grid">
          <div class="u-field">
            <label for="calc-term">Loan program</label>
            <span class="u-select">
              <select id="calc-term">
                <option value="30">30-year fixed</option>
                <option value="15">15-year fixed</option>
                <option value="5">5 years</option>
              </select>
            </span>
          </div>
          <div class="u-field">
            <label for="calc-rate">Interest rate (% per year)</label>
            <input
              type="text"
              inputmode="decimal"
              autocomplete="off"
              spellcheck="false"
              id="calc-rate"
              value="6.5"
              data-u-value="6.5"
              aria-describedby="calc-rate-error"
            />
            <span class="u-field__error" id="calc-rate-error" hidden></span>
          </div>
        </div>

        <div class="u-field">
          <label for="calc-hoa-input">Monthly HOA fees</label>
          <input
            type="text"
            inputmode="numeric"
            autocomplete="off"
            spellcheck="false"
            id="calc-hoa-input"
            value="250"
            data-u-value="250"
            aria-describedby="calc-hoa-input-error"
          />
          <span class="u-field__error" id="calc-hoa-input-error" hidden></span>
        </div>
      </section>

      <section class="u-panel">
        <h3 class="u-section-heading">Assumptions</h3>
        <p class="u-hint">
          These are example values for demonstration, not quotes. Replace them with figures from your own
          sources.
        </p>
        <div class="u-form-grid">
          <div class="u-field">
            <label for="calc-tax-rate">Property tax rate (% of price per year)</label>
            <input
              type="text"
              inputmode="decimal"
              autocomplete="off"
              spellcheck="false"
              id="calc-tax-rate"
              value="1.2"
              data-u-value="1.2"
              aria-describedby="calc-tax-rate-error"
            />
            <span class="u-field__error" id="calc-tax-rate-error" hidden></span>
          </div>
          <div class="u-field">
            <label for="calc-insurance">Home insurance per year</label>
            <input
              type="text"
              inputmode="numeric"
              autocomplete="off"
              spellcheck="false"
              id="calc-insurance"
              value="1,000"
              data-u-value="1000"
              aria-describedby="calc-insurance-error"
            />
            <span class="u-field__error" id="calc-insurance-error" hidden></span>
          </div>
        </div>
        <div class="u-field">
          <label for="calc-pmi-rate">Mortgage insurance rate (% of loan per year)</label>
          <input
            type="text"
            inputmode="decimal"
            autocomplete="off"
            spellcheck="false"
            id="calc-pmi-rate"
            value="0.5"
            data-u-value="0.5"
            aria-describedby="calc-pmi-rate-hint calc-pmi-rate-error"
          />
          <span class="u-hint" id="calc-pmi-rate-hint">Applied only when the down payment is under 20%.</span>
          <span class="u-field__error" id="calc-pmi-rate-error" hidden></span>
        </div>
        <label class="u-choice u-calculator__choice">
          <input type="checkbox" id="calc-taxes" checked />
          Include property tax and home insurance
        </label>
      </section>
    </div>

    <div class="u-stack">
      <section class="u-panel">
        <h3 class="u-section-heading">Payment breakdown</h3>
        <p class="u-hint">
          Estimated monthly total: <strong id="calc-payment" class="u-calculator__total">$3,058</strong>
        </p>

        <div class="u-calculator__breakdown">
          <div
            class="u-table u-table--stack"
            tabindex="0"
            role="region"
            aria-label="Monthly payment breakdown"
          >
            <table role="table">
              <thead role="rowgroup">
                <tr role="row">
                  <th role="columnheader" scope="col">Part</th>
                  <th role="columnheader" scope="col" class="u-table__num">Per month</th>
                  <th role="columnheader" scope="col">Assumption (example values)</th>
                </tr>
              </thead>
              <tbody role="rowgroup">
                <tr role="row" data-u-part="pi">
                  <th role="rowheader" scope="row">Principal &amp; interest</th>
                  <td
                    role="cell"
                    data-u-label="Per month"
                    class="u-table__num"
                    data-u-cell="amount"
                    id="calc-principal"
                  >
                    $2,275
                  </td>
                  <td role="cell" data-u-label="Assumption" data-u-cell="assumption">
                    6.5% over 30 years, $360,000 borrowed
                  </td>
                </tr>
                <tr role="row" data-u-part="tax">
                  <th role="rowheader" scope="row">Property tax</th>
                  <td
                    role="cell"
                    data-u-label="Per month"
                    class="u-table__num"
                    data-u-cell="amount"
                    id="calc-taxes-val"
                  >
                    $450
                  </td>
                  <td role="cell" data-u-label="Assumption" data-u-cell="assumption">
                    1.2% of the home price per year
                  </td>
                </tr>
                <tr role="row" data-u-part="insurance">
                  <th role="rowheader" scope="row">Home insurance</th>
                  <td role="cell" data-u-label="Per month" class="u-table__num" data-u-cell="amount">$83</td>
                  <td role="cell" data-u-label="Assumption" data-u-cell="assumption">$1,000 per year</td>
                </tr>
                <tr role="row" data-u-part="pmi" data-u-state="excluded">
                  <th role="rowheader" scope="row">Mortgage insurance</th>
                  <td role="cell" data-u-label="Per month" class="u-table__num" data-u-cell="amount">
                    Not applicable
                  </td>
                  <td role="cell" data-u-label="Assumption" data-u-cell="assumption">
                    Not applied, because the down payment is 20% or more
                  </td>
                </tr>
                <tr role="row" data-u-part="hoa">
                  <th role="rowheader" scope="row">HOA fees</th>
                  <td
                    role="cell"
                    data-u-label="Per month"
                    class="u-table__num"
                    data-u-cell="amount"
                    id="calc-hoa"
                  >
                    $250
                  </td>
                  <td role="cell" data-u-label="Assumption" data-u-cell="assumption">
                    $250 per month, as entered
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  </div>
</section>
```

## component-states: Component state fixtures

State examples are fixtures; only labeled interactions perform local actions.

### Use when

You check or design how a screen looks when it is empty, loading, failed or done.

### Use instead

- `empty` when you only need the empty-list block.
- `skeleton` when you only need a placeholder shape while content loads.
- `feedback` when you need to show one message after an action.

### Where it lives

Any screen in the agent portal or a buyer flow: a saved-homes list with nothing saved, a showing request that is sending, a failed upload and a confirmed booking.

### What it balances

- Every list and form will sometimes be empty or broken, and a blank screen reads as a bug.
- A busy button must stay reachable by keyboard while it waits.
- These pages are examples: real copy, saving and rules belong to the product.

### Contains

`empty`, `skeleton`, `feedback`, `button`, `field`, `dialog`, `status`

### When not to use it

- As a source of real behavior: the examples run locally and send nothing.
- For one-off messages: use feedback or a toast.
- To hide a slow screen: show progress or a skeleton, not a state gallery.

Maturity: preview. States: invalid, disabled, readonly, busy, empty, error, confirmation.

- State examples are fixtures; only labeled interactions perform local actions.
- Replace fixture copy and persistence with application-owned data and policy.
- The busy button uses aria-busy and aria-disabled so it keeps focus; a nearby status explains the wait.

Dependencies: design.css.

Customization: Content, Data bindings, Composition using documented components.

Limitations: Fixture controllers are examples; application backend, authorization and regulatory rules are not supplied.

```html
<div class="u-page-header">
  <div>
    <span class="u-tag">Preview · state fixtures</span>
    <h1 class="u-page-title">Small details, complete states<span class="u-dot" aria-hidden="true"></span></h1>
    <p class="u-lede">Reference implementations for forms, feedback, collections and review.</p>
  </div>
</div>
<div class="u-stack">
  <section class="u-panel">
    <h2 class="u-section-heading">Actions</h2>
    <div class="u-actions">
      <button type="button" class="u-button">Primary action</button
      ><button type="button" class="u-button u-button--quiet">Secondary action</button
      ><button type="button" class="u-button u-button--danger" data-u-dialog-open="confirm-example">
        Remove sample</button
      ><button type="button" class="u-button" disabled>Unavailable</button
      ><button
        type="button"
        class="u-button"
        aria-disabled="true"
        aria-busy="true"
        aria-describedby="saving-status"
      >
        Saving…
      </button>
    </div>
    <p class="u-hint" id="saving-status" role="status">
      Saving your changes. The busy button keeps focus and ignores repeat presses until the save finishes.
    </p>
    <p class="u-hint">Disabled controls need a nearby explanation.</p>
  </section>
  <section class="u-panel">
    <h2 class="u-section-heading">Fields &amp; selection</h2>
    <div class="u-form-grid">
      <div class="u-field">
        <label for="state-name">Record title</label
        ><input id="state-name" placeholder="Enter a title" aria-describedby="state-help" /><span
          id="state-help"
          class="u-hint"
          >Use a short, descriptive title.</span
        >
      </div>
      <div class="u-field">
        <label for="state-invalid">Required category</label
        ><input id="state-invalid" required aria-invalid="true" aria-describedby="state-error" /><span
          class="u-field__error"
          id="state-error"
          >Choose a category before continuing.</span
        >
      </div>
      <div class="u-field">
        <label for="state-readonly">Reference (read only)</label
        ><input id="state-readonly" value="Sample reference" readonly />
      </div>
      <div class="u-field">
        <label for="state-disabled">Assignment (unavailable)</label
        ><input
          id="state-disabled"
          disabled
          value="Not available in this example"
          aria-describedby="state-disabled-help"
        /><span id="state-disabled-help" class="u-hint">Choose a firm before assigning this record.</span>
      </div>
      <div class="u-field">
        <label for="state-select">Record status</label
        ><span class="u-select"
          ><select id="state-select">
            <option>Draft</option>
            <option>In review</option>
            <option>Complete</option>
          </select></span
        >
      </div>
      <div class="u-field">
        <label for="state-date">Personal check-in</label
        ><input id="state-date" type="date" aria-describedby="date-help" /><span id="date-help" class="u-hint"
          >A personal reminder, not an official deadline.</span
        >
      </div>
    </div>
    <fieldset class="u-choice-group">
      <legend>Preferred view</legend>
      <label><input type="radio" name="view" checked /> Comfortable</label
      ><label><input type="radio" name="view" /> Compact</label>
    </fieldset>
    <label class="u-choice"><input type="checkbox" /> Include archived records</label>
  </section>
  <section class="u-panel">
    <h2 class="u-section-heading">Local document selection</h2>
    <div class="u-field">
      <label for="sample-file">Choose a sample PDF</label
      ><input
        id="sample-file"
        type="file"
        accept="application/pdf,.pdf"
        data-u-file
        aria-describedby="file-help file-status"
      /><span class="u-hint" id="file-help"
        >PDF only, up to 5 MiB. This example inspects metadata locally; it never uploads the file.</span
      ><span id="file-status" class="u-hint" role="status">No file selected.</span>
    </div>
  </section>
  <div class="u-columns">
    <section class="u-panel">
      <h2 class="u-section-heading">Collection states</h2>
      <div class="u-empty">
        <h3 class="u-section-heading">Nothing here yet</h3>
        <p>Add the first record when you are ready.</p>
      </div>
      <p class="u-hint" role="status" aria-busy="true">Loading records…</p>
      <div class="u-callout u-callout--danger">
        <strong>Records could not be loaded</strong>
        <p>Your existing records have not changed. Retry when your connection returns.</p>
      </div>
    </section>
    <section class="u-panel">
      <h2 class="u-section-heading">Status &amp; provenance</h2>
      <div class="u-actions">
        <span class="u-tag u-tag--neutral">Draft</span><span class="u-tag u-tag--warn">Needs review</span
        ><span class="u-tag u-tag--ok">Complete</span>
      </div>
      <dl class="u-facts u-facts--stacked">
        <dt>Source</dt>
        <dd>User-provided sample</dd>
        <dt>Verification</dt>
        <dd>Not independently verified</dd>
        <dt>Last checked</dt>
        <dd>Not checked</dd>
      </dl>
      <p class="u-hint">Use text labels as well as color. Unknown values are not zero.</p>
    </section>
  </div>
  <section class="u-panel">
    <h2 class="u-section-heading">Review summary</h2>
    <dl class="u-facts">
      <dt>Record</dt>
      <dd>Sample document</dd>
      <dt>Requested change</dt>
      <dd>Confirm its category</dd>
      <dt>Outcome</dt>
      <dd>Pending review</dd>
    </dl>
    <p class="u-hint" id="dialog-result" role="status">No action taken.</p>
  </section>
</div>
<dialog
  class="u-dialog"
  id="confirm-example"
  aria-labelledby="dialog-heading"
  aria-describedby="dialog-description"
>
  <h2 class="u-section-heading" id="dialog-heading">Remove this sample?</h2>
  <p id="dialog-description">This is a local confirmation example. No record will be deleted.</p>
  <div class="u-actions">
    <button class="u-button u-button--quiet" type="button" data-u-dialog-close autofocus>Keep sample</button
    ><button class="u-button u-button--danger" type="button" data-u-dialog-close="confirmed">
      Confirm example
    </button>
  </div>
</dialog>
```

## map-list: Map and list

Keep property selection and filtering consistent between an accessible list and a map.

### Use when

Homes are found by place, so a map and a list of the same results must stay in step as people search.

### Use instead

- `property` when location does not matter and a plain list of homes is enough.
- `map-preview` when you show where one home is and nothing else.
- `searchable-collection` when the records are not homes on a map, only items to search and filter.

### Where it lives

The home search page of a brokerage site: a filter bar, a map of pins and a list of listing cards, with a details sheet on a phone.

### What it balances

- The map shows where homes are; the list shows what they are. Each must stay in step with the other.
- On a phone there is room for only one at a time, so the switch between them must be easy.
- Moving the map should refresh results, but never so often that the list jumps while someone reads it.
- The map is a picture; everything it says must also be available as text.

### Contains

`button`, `card`, `context-menu`, `empty`, `field`, `segmented`, `select`, `sheet`, `status`

### When not to use it

- When the area is already chosen: a list with filters is simpler and loads faster.
- For a single home: use the map preview.
- Where a map provider cannot load, without the list: the list must work alone.

Maturity: preview. States: populated, selected, filtered, empty, location-unavailable, map-loading, map-unavailable, retry, clustered, cluster-members, shortlisted, both, list-only, map-only, gallery, compact-gallery, price-range-cluster, count-cluster, status-markers, placeholder, provider-fallback, layers, layers-hidden, area-drawn, area-radius, area-view, area-cleared.

- Keep records without coordinates in the list.
- The optional sample shortlist lasts only for the mounted page. Expose its toggle with aria-pressed and announce changes; never imply saved server data.
- Clear selection when a filter removes the selected result.
- Provide keyboard access and a list alternative to map markers.
- Label fictional data and preserve provider attribution in any live integration.
- Hover and focus preview the counterpart without changing selection.
- Keep structured selection details available in both mobile views. Escape and Clear selection dismiss and restore focus to the visible initiating control.
- Loading and renderer failure must preserve the list, filters and selected record. Announce renderer status separately from result counts.
- Retry changes renderer state only; restore focus when the retry control is removed.
- Call UniformMapList.connect(root, options) once per root; destroy the returned connection before removing its DOM.
- Provide unique record ids matching data-u-record attributes; nullable [latitude, longitude] locations; text-only title and label.
- Omit provider to use OpenFreeMap. Override provider.style or provider.lightStyle/darkStyle and optionally provider.transformRequest for another service.
- Keep source attribution visible. Allow the chosen provider origins in CSP; never put secret server credentials in frontend configuration.
- Group overlapping markers by default; counts include only visible located records. Activation zooms into a group; identical coordinates or maximum zoom open keyboard-accessible member choices.
- Cluster selection indicators include a selected member; filtering recomputes groups and dismisses stale member choices.
- On phones the details are the kit's sheet: .u-map__sheet is a .u-sheet.u-sheet--inline, wrapped in its dialog below 48em and a side panel from 48em. Load the sheet part and call UniformInteractions.mount(); it brings the handle, snap, close control and inert page. Mark the sheet data-u-scroll-lock.
- The sheet opens at a peek, expands on a drag up or a handle tap, and reports data-u-state on .u-map__sheet. A drag down, Escape or Clear selection dismisses it; at peek the map and list stay usable.
- Expanded, the page outside the sheet is inert and restored on close; keep any live region that must announce inside it.
- Share and shortlist results appear in a toast beside the card used and are announced once, through the status line.
- One line: <u-map-list data-u-renderer="maplibre"> around the static markup, then list.setData(items) for live data. Set list.options = { fields: { id: "listing.id", title: "name", lat: "geo.lat", lng: "geo.lng", price: "price.amount" } } before setData; every field is a path or a function, and adopter fields are never data-u-* attributes. Bad data throws before the page changes.
- The element loads no map code until it is within data-u-margin of the viewport (list.load() loads at once). Disconnecting it destroys the map and the wiring; connecting it again wires it anew.
- Markers follow one grammar in every renderer: a record with a numeric price shows a compact price that never rounds up ($999,999 reads $999K) with the full value in its accessible name; a group shows its members' price range ($310K–$560K) or, when any member has no price or the currencies differ, its count. A status (success, warning, danger or info; ok, warn and error also work) adds the shared u-status glyph on a surface chip and its words to the accessible name; color is never the only signal. Selection is aria-pressed and preview is data-u-preview. Every marker is at least 44px.
- Grouping works in screen space from pixel positions alone, so it is the same for every tile provider and renderer. The MapLibre and Leaflet adapters both draw markers through UniformMapList.grammar: load map-list.js before maplibre.js or map.js.
- Give providers as an ordered list (options.providers): each entry names its renderer ("maplibre", "leaflet" or an adapter object) and carries that renderer's settings (a style for MapLibre; tiles, subdomains, maxZoom and attribution for Leaflet). A style, tile or library failure moves to the next entry, keeping the filter, the selection and the records. When every entry has failed the map is replaced by a list-only state: the results take the full width, a message from the string catalog says so (mapList.listOnlyTitle, mapList.listOnlyCopy), the map views are disabled and Try the map again starts the chain over. uniform:map-state reports loading, ready, error or list-only.
- A static placeholder, an SVG drawn from the records' own locations, fills the map canvas until the renderer is ready, so nothing shifts when the map arrives. It is decorative (aria-hidden) and is removed at ready or list-only.
- Renderers sit behind one adapter interface: an object with mount(root, options) whose result has select(id), preview(id), filter(ids), setRecords(records), reload(), resize() and destroy(), reporting onState(state, error), onPreview(id) and onSelect(id, keyboard, origin). UniformMapList.adapterMethods lists them and connect() refuses an adapter that lacks one.
- Layers are GeoJSON: list.options = { overlays: [{ id, label, data, visible? }] } or list.setOverlays(layers) (connection.setOverlays on a bare connect). Each layer is drawn in a system chart role (the first five in chart-1 to chart-5, later ones in chart-other, read from the legend swatch that wears the role, never a brand or hex value) with a line pattern per layer (solid, dashed, dotted), under the map's labels and over its fills. The layers button (an overlay icon button) opens a legend listing every layer with its swatch and an icon-button toggle (aria-pressed, named for the layer); toggling announces the change and dispatches uniform:map-overlay. Both adapters draw layers; an adapter without setOverlays still gets the legend, with a stated note that its map cannot draw them.
- Area filter (opt in: data-u-draw or options.draw): an Area tools toggle opens Draw an area and Set a radius (press and drag on the map), Search this area (the keyboard alternative: it filters to the current view) and Clear area. The tools are map-draw.js, fetched on first use. The cards and markers follow, composed with the kind filter; the polite list count reads "N properties in this area". uniform:map-area carries { cleared, shape, geometry, ids, count }. It needs an adapter with geo() (MapLibre and Leaflet have it); otherwise the panel says so and its buttons are disabled.

Dependencies: design.css, maplibre-gl.css, map.css, maplibre.js, map-list.js, vendor/maplibre/maplibre-gl.mjs, vendor/maplibre/maplibre-gl-worker.mjs, widgets.css, context-menu.js, map-draw.js, behaviors/core.js, behaviors/sheet.js.

Customization: Application-owned records, Renderer and tile service.

Limitations: Default OpenFreeMap basemap requests go to tiles.openfreemap.org; network access and WebGL are required. No backend, geocoder or live listings service is included. Only MapLibre-compatible styles work with the default adapter. Other renderer SDKs need an adapter; an explicit Leaflet option remains available. Screen-space clustering is intended for modest frontend collections; server-scale indexing and viewport queries are outside scope. Browser/CSP and actual provider rendering verification remain pending.

Integration:

```json
{
  "styles": [
    "design.css",
    "maplibre-gl.css",
    "map.css",
    "widgets.css"
  ],
  "scripts": [
    "maplibre.js",
    "map-list.js",
    "context-menu.js"
  ],
  "modules": [
    "vendor/maplibre/maplibre-gl.mjs"
  ],
  "workers": [
    "vendor/maplibre/maplibre-gl-worker.mjs"
  ],
  "pageLinks": "property-*.html",
  "global": "UniformMapList.connect",
  "options": {
    "maplibre": "import * as maplibre from the packaged vendor/maplibre/maplibre-gl.mjs module",
    "records": "Array<{id:string,title:string,label:string,price?:number,currency?:string,status?:string,statusLabel?:string,location:[latitude,longitude]|null}>",
    "provider": "Optional {style: URL|StyleSpecification} or {lightStyle,darkStyle}; optional transformRequest for browser-safe request configuration. Default: OpenFreeMap.",
    "renderer": "Optional adapter implementing mount(root, options); default UniformMapLibre. Use UniformMap explicitly for the separately loaded Leaflet adapter.",
    "clustering": "Optional boolean, defaults to true. Screen-space overlap grouping with price-range or count markers; false shows individual markers.",
    "overlays": "Optional Array<{id:string,label:string,data:GeoJSON,visible?:boolean,series?:number}>. Drawn by both adapters in the chart roles; listed in a legend with a toggle each.",
    "draw": "Optional boolean (data-u-draw on the element). Adds the area tools; map-draw.js loads on first use. Needs an adapter with geo()."
  },
  "initialization": "maplibre.setWorkerUrl(new URL(\"./vendor/maplibre/maplibre-gl-worker.mjs\", import.meta.url).href); const connection = UniformMapList.connect(root, {maplibre});",
  "lifecycle": "connection.reload(); connection.destroy();",
  "csp": "script-src 'self'; style-src 'self'; worker-src 'self'; connect-src 'self' https://tiles.openfreemap.org; img-src 'self' blob: https://tiles.openfreemap.org",
  "notes": [
    "Serve over HTTP(S). Network map requests are enabled by the default provider.",
    "Leaflet alternative: load vendor/leaflet.js, leaflet.css and map.js, then pass renderer: UniformMap, leaflet: L and an abortable GeoJSON source function.",
    "Use unique HTML ids when composing multiple roots.",
    "Provider styles are trusted application configuration. Custom providers may require public API keys, attribution and additional CSP origins.",
    "Map libraries remain optional assets, separate from core design.css.",
    "Call UniformContextMenu.mount(root) for optional card actions. Gallery controls preserve selection and filters; settings change columns and card density.",
    "Area filter: set data-u-draw on <u-map-list> (or options.draw with UniformMapList.connect and options.loadDraw, or load map-draw.js yourself). map-draw.js is not requested until the area toggle is first used."
  ],
  "element": "<u-map-list data-u-renderer=\"maplibre\">…static markup…</u-map-list>; document.querySelector(\"u-map-list\").setData(items)"
}
```

```html
<section data-u-map-list data-u-remember="homes" aria-label="Homes for sale">
  <header class="u-map__heading">
    <div>
      <p class="u-group-label">Chicago, Illinois</p>
      <h1 class="u-page-title">Explore Chicago</h1>
    </div>
    <div class="u-map__tally">
      <p class="u-map__headline" data-u-map-count role="status">5 homes</p>
      <p class="u-map__shortlist"><span>Shortlist</span> <strong data-u-map-saved>0</strong></p>
    </div>
  </header>
  <div class="u-map__bar">
    <div class="u-field u-map__search">
      <label class="u-sr" for="map-search">Search by name or neighborhood</label>
      <input
        id="map-search"
        type="search"
        name="q"
        placeholder="Neighborhood or name"
        autocomplete="off"
        enterkeyhint="search"
        data-u-map-search
      />
    </div>
    <div class="u-map__chips" role="group" aria-label="Filters">
      <div class="u-field u-map__chip">
        <label class="u-sr" for="map-price">Price</label
        ><span class="u-select"
          ><select id="map-price" data-u-map-filter="price">
            <option value="all">Any price</option>
            <option value="0-600000">Under $600K</option>
            <option value="600000-900000">$600K to $900K</option>
            <option value="900000-">Over $900K</option>
          </select></span
        >
      </div>
      <div class="u-field u-map__chip">
        <label class="u-sr" for="map-beds">Bedrooms</label
        ><span class="u-select"
          ><select id="map-beds" data-u-map-filter="beds">
            <option value="all">Any beds</option>
            <option value="2">2+ beds</option>
            <option value="3">3+ beds</option>
            <option value="4">4+ beds</option>
          </select></span
        >
      </div>
      <div class="u-field u-map__chip">
        <label class="u-sr" for="property-kind">Home type</label
        ><span class="u-select"
          ><select id="property-kind" data-u-map-filter>
            <option value="all">Any type</option>
            <option>House</option>
            <option>Condo</option>
            <option>Townhouse</option>
            <option>Two-flat</option>
          </select></span
        >
      </div>
      <button type="button" class="u-button u-button--quiet" data-u-map-clear disabled>Clear</button>
    </div>
  </div>
  <p class="u-sr" data-u-map-announcement role="status"></p>
  <div class="u-map__layout" data-u-view="both">
    <div class="u-map__results" aria-label="Homes" data-u-columns="auto" data-u-card-size="roomy">
      <article
        class="u-card u-card--horizontal"
        data-u-record="bungalow"
        data-kind="House"
        data-price="645000"
        data-beds="3"
        data-area="1,400 sq ft"
        data-description="Front facade blueprint with limestone trim, covered porch, and octagonal bay."
        data-lat="41.972"
        data-lng="-87.712"
      >
        <div class="u-card__media">
          <img
            src="../media/bungalow/exterior-front-960.jpg"
            srcset="
              ../media/bungalow/exterior-front-480.webp 480w,
              ../media/bungalow/exterior-front-960.webp 960w
            "
            sizes="(min-width: 48em) 9rem, 40vw"
            alt="Architectural blueprint elevation of a 1920s brick bungalow with limestone trim, front porch, and bay window"
            width="960"
            height="640"
            loading="lazy"
            decoding="async"
          />
          <div class="u-card__tools">
            <button
              type="button"
              class="u-icon-button u-glass u-context-trigger"
              data-u-material="glass"
              data-u-context-menu="property-context"
              data-u-context-open
              aria-label="Actions for The Northfield Brick Bungalow"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="12" cy="12" r="1" />
                <circle cx="19" cy="12" r="1" />
                <circle cx="5" cy="12" r="1" />
              </svg>
            </button>
          </div>
        </div>
        <div class="u-card__body">
          <div class="u-card__head">
            <p class="u-card__price">$645,000</p>
            <span class="u-tag u-card__status u-tag--warn">Pending</span>
          </div>
          <ul class="u-card__facts">
            <li>3 <abbr title="bedrooms">bd</abbr></li>
            <li>2 <abbr title="bathrooms">ba</abbr></li>
            <li>1,400 sq ft</li>
          </ul>
          <h2 class="u-card__title">
            <a
              class="u-card__link"
              href="property-bungalow.html"
              data-u-select="bungalow"
              data-u-context-menu="property-context"
              >The Northfield Brick Bungalow</a
            >
          </h2>
          <p class="u-card__meta">Maple Grove Park</p>
        </div>
        <ul data-u-photos hidden>
          <li>
            <a href="../media/bungalow/exterior-front-1600.webp" data-u-room="Front exterior"
              ><img
                src="../media/bungalow/exterior-front-480.webp"
                alt="Architectural blueprint elevation of a 1920s brick bungalow with limestone trim, front porch, and bay window"
                width="480"
                height="320"
            /></a>
          </li>
          <li>
            <a href="../media/bungalow/exterior-front-dusk-1600.webp" data-u-room="Front exterior at dusk"
              ><img
                src="../media/bungalow/exterior-front-dusk-480.webp"
                alt="Dusk architectural blueprint of the brick bungalow showing illuminated window bays and front porch"
                width="480"
                height="320"
            /></a>
          </li>
          <li>
            <a href="../media/bungalow/exterior-rear-yard-1600.webp" data-u-room="Rear yard"
              ><img
                src="../media/bungalow/exterior-rear-yard-480.webp"
                alt="Rear yard architectural blueprint showing back steps, lawn, and detached brick garage"
                width="480"
                height="320"
            /></a>
          </li>
          <li>
            <a href="../media/bungalow/garage-alley-1600.webp" data-u-room="Garage"
              ><img
                src="../media/bungalow/garage-alley-480.webp"
                alt="Architectural blueprint detail of the detached two-car brick garage off the rear alley"
                width="480"
                height="320"
            /></a>
          </li>
          <li>
            <a href="../media/bungalow/living-1-1600.webp" data-u-room="Living room"
              ><img
                src="../media/bungalow/living-1-480.webp"
                alt="Architectural blueprint of the living room facing the street bay window with mid-century sofa and walnut table"
                width="480"
                height="320"
            /></a>
          </li>
        </ul>
      </article>
      <article
        class="u-card u-card--horizontal"
        data-u-record="courtyard"
        data-kind="House"
        data-price="1180000"
        data-beds="3"
        data-area="2,350 sq ft"
        data-description="Modern single-story courtyard house elevation."
        data-lat="41.934"
        data-lng="-87.645"
      >
        <div class="u-card__media">
          <img
            src="../media/courtyard/exterior-960.jpg"
            srcset="../media/courtyard/exterior-480.webp 480w, ../media/courtyard/exterior-960.webp 960w"
            sizes="(min-width: 48em) 9rem, 40vw"
            alt="Architectural blueprint of a modern single-story cedar, glass, and concrete courtyard house"
            width="960"
            height="640"
            loading="lazy"
            decoding="async"
          />
          <div class="u-card__tools">
            <button
              type="button"
              class="u-icon-button u-glass u-context-trigger"
              data-u-material="glass"
              data-u-context-menu="property-context"
              data-u-context-open
              aria-label="Actions for The Cedar &amp; Glass Courtyard Residence"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="12" cy="12" r="1" />
                <circle cx="19" cy="12" r="1" />
                <circle cx="5" cy="12" r="1" />
              </svg>
            </button>
          </div>
        </div>
        <div class="u-card__body">
          <div class="u-card__head">
            <p class="u-card__price">$1,180,000</p>
            <span class="u-tag u-card__status u-tag--info">Coming soon</span>
          </div>
          <ul class="u-card__facts">
            <li>3 <abbr title="bedrooms">bd</abbr></li>
            <li>2.5 <abbr title="bathrooms">ba</abbr></li>
            <li>2,350 sq ft</li>
          </ul>
          <h2 class="u-card__title">
            <a
              class="u-card__link"
              href="property-courtyard.html"
              data-u-select="courtyard"
              data-u-context-menu="property-context"
              >The Cedar &amp; Glass Courtyard Residence</a
            >
          </h2>
          <p class="u-card__meta">Ravine Bluffs</p>
        </div>
        <ul data-u-photos hidden>
          <li>
            <a href="../media/courtyard/exterior-1600.webp" data-u-room="Exterior"
              ><img
                src="../media/courtyard/exterior-480.webp"
                alt="Architectural blueprint of a modern single-story cedar, glass, and concrete courtyard house"
                width="480"
                height="320"
            /></a>
          </li>
          <li>
            <a href="../media/courtyard/living-1600.webp" data-u-room="Living room"
              ><img
                src="../media/courtyard/living-480.webp"
                alt="Architectural blueprint of the courtyard house living room with floor-to-ceiling glass walls"
                width="480"
                height="320"
            /></a>
          </li>
          <li>
            <a href="../media/courtyard/kitchen-1600.webp" data-u-room="Kitchen"
              ><img
                src="../media/courtyard/kitchen-480.webp"
                alt="Architectural blueprint of the minimalist courtyard kitchen with waterfall island"
                width="480"
                height="320"
            /></a>
          </li>
        </ul>
      </article>
      <article
        class="u-card u-card--horizontal"
        data-u-record="condo"
        data-kind="Condo"
        data-price="515000"
        data-beds="2"
        data-area="1,280 sq ft"
        data-description="1990s mid-rise residential tower facade."
        data-lat="41.8895"
        data-lng="-87.6365"
      >
        <div class="u-card__media">
          <img
            src="../media/condo/exterior-960.jpg"
            srcset="../media/condo/exterior-480.webp 480w, ../media/condo/exterior-960.webp 960w"
            sizes="(min-width: 48em) 9rem, 40vw"
            alt="Architectural blueprint elevation of a 1990s mid-rise residential condominium building"
            width="960"
            height="640"
            loading="lazy"
            decoding="async"
          />
          <div class="u-card__tools">
            <button
              type="button"
              class="u-icon-button u-glass u-context-trigger"
              data-u-material="glass"
              data-u-context-menu="property-context"
              data-u-context-open
              aria-label="Actions for The Lakeshore Mid-Rise Residence"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="12" cy="12" r="1" />
                <circle cx="19" cy="12" r="1" />
                <circle cx="5" cy="12" r="1" />
              </svg>
            </button>
          </div>
        </div>
        <div class="u-card__body">
          <div class="u-card__head">
            <p class="u-card__price">$515,000</p>
            <span class="u-tag u-card__status u-tag--info">Under contract</span>
          </div>
          <ul class="u-card__facts">
            <li>2 <abbr title="bedrooms">bd</abbr></li>
            <li>2 <abbr title="bathrooms">ba</abbr></li>
            <li>1,280 sq ft</li>
          </ul>
          <h2 class="u-card__title">
            <a
              class="u-card__link"
              href="property-condo.html"
              data-u-select="condo"
              data-u-context-menu="property-context"
              >The Lakeshore Mid-Rise Residence</a
            >
          </h2>
          <p class="u-card__meta">Harbor Commons</p>
        </div>
        <ul data-u-photos hidden>
          <li>
            <a href="../media/condo/exterior-1600.webp" data-u-room="Exterior"
              ><img
                src="../media/condo/exterior-480.webp"
                alt="Architectural blueprint elevation of a 1990s mid-rise residential condominium building"
                width="480"
                height="320"
            /></a>
          </li>
          <li>
            <a href="../media/condo/living-1600.webp" data-u-room="Living room"
              ><img
                src="../media/condo/living-480.webp"
                alt="Architectural blueprint of the corner condo living space with full-height window mullions and light floors"
                width="480"
                height="320"
            /></a>
          </li>
          <li>
            <a href="../media/condo/view-1600.webp" data-u-room="View"
              ><img
                src="../media/condo/view-480.webp"
                alt="Architectural blueprint view through floor-to-ceiling windows toward an unbranded urban skyline"
                width="480"
                height="320"
            /></a>
          </li>
        </ul>
      </article>
      <article
        class="u-card u-card--horizontal"
        data-u-record="greystone"
        data-kind="Two-flat"
        data-price="890000"
        data-beds="4"
        data-area="2,900 sq ft"
        data-description="1890s rusticated limestone greystone facade with projecting bay."
        data-lat="41.889"
        data-lng="-87.668"
      >
        <div class="u-card__media">
          <img
            src="../media/greystone/exterior-960.jpg"
            srcset="../media/greystone/exterior-480.webp 480w, ../media/greystone/exterior-960.webp 960w"
            sizes="(min-width: 48em) 9rem, 40vw"
            alt="Architectural blueprint of an 1890s Chicago greystone two-flat with carved limestone facade and bay window"
            width="960"
            height="640"
            loading="lazy"
            decoding="async"
          />
          <div class="u-card__tools">
            <button
              type="button"
              class="u-icon-button u-glass u-context-trigger"
              data-u-material="glass"
              data-u-context-menu="property-context"
              data-u-context-open
              aria-label="Actions for The Limestone Two-Flat Greystone"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="12" cy="12" r="1" />
                <circle cx="19" cy="12" r="1" />
                <circle cx="5" cy="12" r="1" />
              </svg>
            </button>
          </div>
        </div>
        <div class="u-card__body">
          <div class="u-card__head">
            <p class="u-card__price">$890,000</p>
            <span class="u-tag u-card__status u-tag--neutral">Sold</span>
          </div>
          <ul class="u-card__facts">
            <li>4 <abbr title="bedrooms">bd</abbr></li>
            <li>3 <abbr title="bathrooms">ba</abbr></li>
            <li>2,900 sq ft</li>
          </ul>
          <h2 class="u-card__title">
            <a
              class="u-card__link"
              href="property-greystone.html"
              data-u-select="greystone"
              data-u-context-menu="property-context"
              >The Limestone Two-Flat Greystone</a
            >
          </h2>
          <p class="u-card__meta">Founders Square</p>
        </div>
        <ul data-u-photos hidden>
          <li>
            <a href="../media/greystone/exterior-1600.webp" data-u-room="Exterior"
              ><img
                src="../media/greystone/exterior-480.webp"
                alt="Architectural blueprint of an 1890s Chicago greystone two-flat with carved limestone facade and bay window"
                width="480"
                height="320"
            /></a>
          </li>
          <li>
            <a href="../media/greystone/living-1600.webp" data-u-room="Living room"
              ><img
                src="../media/greystone/living-480.webp"
                alt="Architectural blueprint of the greystone parlor with tall ceilings, front bay windows, and millwork trim"
                width="480"
                height="320"
            /></a>
          </li>
          <li>
            <a href="../media/greystone/kitchen-1600.webp" data-u-room="Kitchen"
              ><img
                src="../media/greystone/kitchen-480.webp"
                alt="Architectural blueprint of the renovated greystone kitchen with tall cabinetry and center island"
                width="480"
                height="320"
            /></a>
          </li>
        </ul>
      </article>
      <article
        class="u-card u-card--horizontal"
        data-u-record="townhouse"
        data-kind="Townhouse"
        data-price="765000"
        data-beds="3"
        data-area="2,100 sq ft"
        data-description="Three-story brick and fiber-cement townhouse with rooftop pergola."
        data-lat="41.888"
        data-lng="-87.6405"
      >
        <div class="u-card__media">
          <img
            src="../media/townhouse/exterior-960.jpg"
            srcset="../media/townhouse/exterior-480.webp 480w, ../media/townhouse/exterior-960.webp 960w"
            sizes="(min-width: 48em) 9rem, 40vw"
            alt="Architectural blueprint of a new-build 3-story townhouse in brick and charcoal fiber-cement with rooftop deck"
            width="960"
            height="640"
            loading="lazy"
            decoding="async"
          />
          <div class="u-card__tools">
            <button
              type="button"
              class="u-icon-button u-glass u-context-trigger"
              data-u-material="glass"
              data-u-context-menu="property-context"
              data-u-context-open
              aria-label="Actions for The Charcoal &amp; Brick Rowhouse"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="12" cy="12" r="1" />
                <circle cx="19" cy="12" r="1" />
                <circle cx="5" cy="12" r="1" />
              </svg>
            </button>
          </div>
        </div>
        <div class="u-card__body">
          <div class="u-card__head">
            <p class="u-card__price">$765,000</p>
            <span class="u-tag u-card__status u-tag--ok">Active</span>
          </div>
          <ul class="u-card__facts">
            <li>3 <abbr title="bedrooms">bd</abbr></li>
            <li>2.5 <abbr title="bathrooms">ba</abbr></li>
            <li>2,100 sq ft</li>
          </ul>
          <h2 class="u-card__title">
            <a
              class="u-card__link"
              href="property-townhouse.html"
              data-u-select="townhouse"
              data-u-context-menu="property-context"
              >The Charcoal &amp; Brick Rowhouse</a
            >
          </h2>
          <p class="u-card__meta">Canal District</p>
        </div>
        <ul data-u-photos hidden>
          <li>
            <a href="../media/townhouse/exterior-1600.webp" data-u-room="Exterior"
              ><img
                src="../media/townhouse/exterior-480.webp"
                alt="Architectural blueprint of a new-build 3-story townhouse in brick and charcoal fiber-cement with rooftop deck"
                width="480"
                height="320"
            /></a>
          </li>
          <li>
            <a href="../media/townhouse/living-1600.webp" data-u-room="Living room"
              ><img
                src="../media/townhouse/living-480.webp"
                alt="Architectural blueprint of the open-concept second-floor townhouse living and dining level"
                width="480"
                height="320"
            /></a>
          </li>
          <li>
            <a href="../media/townhouse/kitchen-1600.webp" data-u-room="Kitchen"
              ><img
                src="../media/townhouse/kitchen-480.webp"
                alt="Architectural blueprint of the modern townhouse kitchen with quartz counters and brass fixtures"
                width="480"
                height="320"
            /></a>
          </li>
        </ul>
      </article>
      <div class="u-empty" data-u-map-empty hidden>
        <h2 class="u-section-heading">No homes match</h2>
        <p>Widen the price, bedrooms or type, or start over.</p>
        <button type="button" class="u-button" data-u-map-clear>Clear filter</button>
      </div>
    </div>
    <div class="u-map__stage">
      <div class="u-map__surface" aria-busy="false">
        <div class="u-map-state" data-u-map-notice hidden>
          <div class="u-map-state__art" aria-hidden="true">
            <svg viewBox="0 0 640 520" preserveAspectRatio="xMidYMid slice">
              <path
                class="u-map-state__block"
                d="M40 35h130v115H40zM200 35h150v115H200zM40 180h130v130H40zM200 180h150v130H200zM380 35h90v275h-90zM40 340h310v140H40z"
              />
              <path class="u-map-state__river" d="M570-20Q450 150 560 280T570 550" />
              <g class="u-map-state__markers">
                <rect x="120" y="120" width="90" height="34" rx="17" />
                <rect x="320" y="220" width="90" height="34" rx="17" />
                <rect x="200" y="360" width="90" height="34" rx="17" />
              </g>
            </svg>
          </div>
          <div class="u-map-state__card">
            <span class="u-map-state__icon" aria-hidden="true"
              ><svg
                viewBox="0 0 24 24"
                width="24"
                height="24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.5"
              >
                <path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3V6Z M9 3v15 M15 6v15" /></svg
            ></span>
            <div class="u-map-state__message">
              <span class="u-eyebrow" data-u-map-notice-label>Map view</span>
              <h3 class="u-section-heading" data-u-map-notice-title></h3>
              <p data-u-map-notice-copy></p>
            </div>
            <div class="u-map-state__actions">
              <button type="button" class="u-button" data-u-map-retry hidden>
                <svg
                  aria-hidden="true"
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.75"
                >
                  <path d="M20 7v5h-5M20 12a8 8 0 1 0-2 5" /></svg
                >Retry map</button
              ><button type="button" class="u-button u-button--quiet" data-u-map-show-list>
                View results <span class="u-map__arrow" aria-hidden="true">→</span>
              </button>
            </div>
            <span class="u-map-state__track" aria-hidden="true"></span>
          </div>
        </div>
        <div
          class="u-map-state"
          data-u-map-location-status
          role="region"
          aria-labelledby="unknown-location-title"
          hidden
        >
          <div class="u-map-state__card">
            <span class="u-map-state__icon" aria-hidden="true"
              ><svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.5"
              >
                <path d="M9 3a7 7 0 0 1 10 6c0 5-7 12-7 12l-4-5M5 6a7 7 0 0 0 0 7 M3 3l18 18" /></svg
            ></span>
            <div class="u-map-state__message">
              <span class="u-eyebrow" data-u-map-location-name></span>
              <h3 class="u-section-heading" id="unknown-location-title">Location unknown</h3>
              <p>This property has no address or coordinates yet. There is no map pin to show.</p>
            </div>
            <div class="u-map-state__actions">
              <a class="u-button" href="#map-selection">View property details</a>
            </div>
          </div>
        </div>
        <div
          class="u-map__canvas u-geo-map"
          tabindex="0"
          role="region"
          aria-label="Property map. Use arrow keys to pan, plus and minus to zoom."
        ></div>
      </div>
      <section class="u-map__selection" id="map-selection" tabindex="-1" aria-label="Selected home">
        <div
          class="u-sheet u-sheet--inline u-map__sheet"
          data-u-sheet-inline-from="64em"
          id="map-sheet"
          aria-labelledby="map-sheet-title"
          data-u-scroll-lock
        >
          <header class="u-overlay__header">
            <h2 class="u-overlay__title" id="map-sheet-title" data-u-selection-title tabindex="-1">
              Property details
            </h2>
            <button type="button" class="u-icon-button" data-u-map-back aria-label="Show map">
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                aria-hidden="true"
              >
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
            <button
              type="button"
              class="u-icon-button u-overlay__close u-map__dismiss"
              data-u-sheet-close
              data-u-map-dismiss
              aria-label="Close details"
              hidden
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                aria-hidden="true"
              >
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </header>
          <p class="u-sr" data-u-map-selection role="status">Select a marker or result to inspect it.</p>
          <p class="u-hint" data-u-selection-empty>Select a home to explore its photos and facts.</p>
          <div
            class="u-map__detail"
            data-u-selection-facts
            tabindex="0"
            role="region"
            aria-label="Property photos and details"
            hidden
          >
            <div class="u-gallery u-map__photos" data-u-viewer="gallery-modal">
              <div
                class="u-gallery__photos"
                tabindex="0"
                role="group"
                aria-label="Photos. Swipe or use arrow keys to browse."
                data-u-selection-photos
              ></div>
            </div>
            <div class="u-map__summary">
              <span class="u-group-label" data-u-selection-kind></span>
              <div class="u-card__head">
                <p class="u-card__price" data-u-selection-price></p>
                <span class="u-tag u-card__status" data-u-selection-status></span>
              </div>
              <p class="u-map__layout-line" data-u-selection-layout></p>
              <p class="u-card__meta" data-u-selection-location></p>
              <p data-u-selection-description></p>
            </div>
          </div>
          <footer class="u-overlay__footer" data-u-selection-actions hidden>
            <button type="button" class="u-button u-button--quiet" data-u-selection-save aria-pressed="false">
              Save property
            </button>
            <a class="u-button" href="#" data-u-selection-open>View full details</a>
          </footer>
        </div>
      </section>
    </div>
    <fieldset class="u-segmented u-map__views">
      <legend class="u-sr">View</legend>
      <div class="u-segmented__track">
        <label class="u-segmented__option"
          ><input
            class="u-segmented__input"
            type="radio"
            name="map-view"
            value="both"
            data-u-map-view="both"
            checked
          /><span class="u-segmented__label">Map</span></label
        >
        <label class="u-segmented__option"
          ><input
            class="u-segmented__input"
            type="radio"
            name="map-view"
            value="list"
            data-u-map-view="list"
          /><span class="u-segmented__label">List</span></label
        >
      </div>
    </fieldset>
  </div>
  <div
    id="property-context"
    class="u-context-menu"
    popover="manual"
    role="menu"
    aria-label="Property actions"
  >
    <button type="button" role="menuitem" tabindex="-1" data-u-context-action="view">View details</button>
    <button type="button" role="menuitem" tabindex="-1" data-u-context-action="save">Save property</button>
    <button type="button" role="menuitem" tabindex="-1" data-u-context-action="share">Share property</button>
  </div>
  <p class="u-hint u-map__note">Example data · AI-generated photos</p>
</section>

<dialog id="gallery-modal" class="u-viewer" aria-label="Property photo gallery">
  <div class="u-viewer__content">
    <button
      type="button"
      class="u-icon-button u-icon-button--overlay u-viewer__close"
      aria-label="Close gallery"
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M18 6L6 18M6 6l12 12" />
      </svg>
    </button>
    <button
      type="button"
      class="u-icon-button u-icon-button--overlay u-viewer__nav u-viewer__nav--prev"
      aria-label="Previous image"
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M15 18l-6-6 6-6" />
      </svg>
    </button>
    <img id="gallery-image" src="" alt="" />
    <button
      type="button"
      class="u-icon-button u-icon-button--overlay u-viewer__nav u-viewer__nav--next"
      aria-label="Next image"
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M9 18l6-6-6-6" />
      </svg>
    </button>
    <div id="gallery-caption" class="u-viewer__caption"></div>
  </div>
</dialog>
```

## map-preview: Map Preview

A simple, read-only map embed for displaying a single property location.

### Use when

One home's location is shown on a read-only map.

### Use instead

- `map-list` when people browse many homes by place.
- `property-detail` when you want a whole home page, where the location is one section.

### Where it lives

The location section of a listing page, or a small map on a contact or open-house card that shows a single pin.

### What it balances

- A pin helps a buyer judge the area, yet a map script is a heavy cost for one dot.
- The exact point may be sensitive, so what the map shows must be a deliberate choice.
- The map must fail quietly: the address still has to be readable as text.

### When not to use it

- When people search or compare homes by place: use the map and list together.
- When nobody needs the location: skip the map and keep the page light.
- To publish an address a seller wants private: show the area as text instead.

Maturity: preview. States: ready, loading, error.

- Provide data-lat and data-lng attributes on the canvas.
- Initialize with UniformMapLibre or Leaflet adapter.
- Load map-list.js before maplibre.js or map.js: the adapters draw their markers through its marker grammar.

Dependencies: design.css, map.css.

Customization: Coordinates, Provider styles.

Limitations: Does not include clustering or linked list filtering.

```html
<div class="u-map__surface" aria-busy="false" data-u-state="ready">
  <div
    class="u-map__canvas u-geo-map"
    tabindex="0"
    role="region"
    aria-label="Property location map"
    data-lat="41.94"
    data-lng="-87.67"
  ></div>
</div>
```

## multi-step-intake: Multi-step intake

Ask a short series of questions, one step at a time, with a review and an in-page confirmation.

### Use when

A long form is split into a few steps, with a review and a confirmation at the end.

### Use instead

- `field` when the form fits one screen and needs no steps.
- `calculator` when the person wants an instant estimate, not to send answers.

### Where it lives

A buyer or seller inquiry on a broker site: what are you looking for, your budget and timing, and your contact details, then review and a reply time.

### What it balances

- Short steps feel easy on a phone, but people still want to go back and fix an answer.
- Progress should be said in words first, with the bar only as decoration.
- The form must still send without script, so steps cannot depend on JavaScript to work.

### Contains

`field`, `combobox`, `segmented`, `choice`, `button`, `facts`, `status`

### When not to use it

- For a form with five or fewer fields: one page is quicker.
- When the answers must be saved on the server as people type: the pattern keeps only a quiet local draft, so add that in your product.
- For sensitive data in a URL: always send with POST.

Maturity: preview. States: initial, invalid, saved, review, sending, confirmed, step-progress.

- Validate before advancing; retain values on Back; focus each new step heading; one inline error per field, and the summary only when two or more fields fail.
- Replace example copy and persistence with application-owned data and policy.
- Use data-u-stepper, data-u-step, data-u-next, data-u-back and data-u-step-count hooks. Listen to uniform:step-change to render a review and uniform:submit to send through application code.
- Mount one stepper per root; keep its data-u-step-list in that root. Application owns draft persistence and completion side effects.
- Without JavaScript the form shows every step on one page and submits normally with native validation; the stepper hides inactive steps, adds novalidate and sets data-u-ready only once mounted. Server-side validation is the documented no-JavaScript path: validate again on the server and re-render with errors.
- Never put hidden or novalidate in the markup. Controls and steps that need the script (Back, Save draft, the review step) carry data-u-needs-js (on any element: a button, a step, a route item), and buttons are also disabled: the stylesheet keeps them out of the page until the stepper has mounted, which then enables them. Put the final action label in the submit button markup so the page without scripts names what it does.
- Advancing a step is validated by the validation part, which checks only the shown step: a failed step shows the error summary, puts the Error: prefix on the page title and moves focus to the summary, exactly like a one-page form. Fields carry aria-invalid only while invalid and aria-describedby only while their error shows. The last step fires uniform:submit with detail.waitUntil(promise), which keeps the submit button busy until the promise settles (set data-u-busy on the button for the status text); a rejection fires uniform:submit-error. Without wait() the browser submits the form.
- Give the form method="post": lead data must never land in a URL or a log. Without JavaScript the same POST is the path.
- Progress is text first, "Step 1 of 3 · about a minute", with a segmented bar (u-intake__segments) as decoration; the review is a fourth view that the count does not include.
- Give each step its own history entry (#step-1, #step-2, #step-3, #review) so the phone Back button returns one step; an Edit link in the review is an ordinary link to a step's hash.
- Save the answers quietly as they change and show a Saved tag (u-intake__saved) once the last change is stored, with data-u-state="saved" on it; there is no Save draft button. Do not save consent.
- Show the confirmation in the page, in place of the form, with a ledger success tag, a reference number, the reply time and what happens next. Do not redirect.
- On a phone the action is a full-width bar that stays at the bottom of the screen (u-intake__actions). An intake is a focused flow: it draws no side navigation (u-app:has(.u-intake)).
- Step list progress: u-step-list marks the current step with aria-current="step" and finished steps with data-u-complete="true". Set --u-step-progress (0 to 1) on the current step to fill the connector under it from the top; the fill scales by transform and, without the property, the list looks as it always did. Set it from script with element.style.setProperty (allowed under a strict CSP) or from your own stylesheet. u-step-list--row shows the steps as small dots in a row: finished steps are filled dots, the current step a short bar that fills by --u-step-progress, the rest empty dots, all at 3:1 or more against the surface (--u-color-track, --u-color-link) in every brand, mode and contrast setting. The labels stay in the markup for assistive technology and are hidden from view at every width; the row works without JavaScript and mirrors in right-to-left. The fill is decoration: state the progress in text you write, such as "Step 2 of 4", beside the list.

Dependencies: design.css, behaviors/core.js, behaviors/validation.js, behaviors/stepper.js, format.js (fields marked data-u-number), UniformInteractions.mount(document).

Customization: Content, Data bindings, Composition using documented components, --u-step-progress (0 to 1, on the current step).

Limitations: Example controllers are examples; application backend, authorization and regulatory rules are not supplied. Back, the progress cue, the Saved tag and the review are unavailable, and not shown, without JavaScript.

```html
<div class="u-page-header">
  <div>
    <h1 class="u-page-title">Tell us about your move<span class="u-dot" aria-hidden="true"></span></h1>
    <p class="u-lede">Three short questions, then an agent gets in touch.</p>
  </div>
</div>
<div class="u-intake" data-u-intake>
  <form id="request-form" data-u-stepper action="dashboard.html" method="post">
    <input type="hidden" name="attempt" data-u-attempt-key />
    <div class="u-intake__progress">
      <p class="u-meta u-intake__count" id="step-count" data-u-step-count data-u-needs-js>
        Step 1 of 3 · about a minute
      </p>
      <span class="u-tag u-tag--ok u-intake__saved" data-u-saved data-u-needs-js>Saved</span>
      <button type="button" class="u-button u-button--quiet" id="back" data-u-back data-u-needs-js disabled>
        Back
      </button>
      <ol class="u-intake__segments" data-u-step-list aria-hidden="true" data-u-needs-js>
        <li></li>
        <li></li>
        <li></li>
      </ol>
      <p id="form-status" class="u-hint u-intake__status" role="status"></p>
    </div>

    <div data-u-step="0">
      <h2 class="u-section-heading" tabindex="-1">What are you planning?</h2>
      <fieldset class="u-intake__choices" aria-describedby="move-hint move-error">
        <legend class="u-sr">Buy, sell or both</legend>
        <label class="u-intake__choice"
          ><input type="radio" id="move" name="move" value="Buy" required /><span
            class="u-intake__choice-title"
            >Buy</span
          ><span class="u-intake__choice-hint">Find a home</span></label
        >
        <label class="u-intake__choice"
          ><input type="radio" name="move" value="Sell" required /><span class="u-intake__choice-title"
            >Sell</span
          ><span class="u-intake__choice-hint">Sell your home</span></label
        >
        <label class="u-intake__choice"
          ><input type="radio" name="move" value="Both" required /><span class="u-intake__choice-title"
            >Both</span
          ><span class="u-intake__choice-hint">Buy and sell</span></label
        >
        <span class="u-hint" id="move-hint">You can change this later.</span>
        <span class="u-field__error" id="move-error" hidden>Choose buy, sell or both to continue.</span>
      </fieldset>
    </div>

    <div data-u-step="1">
      <h2 class="u-section-heading" tabindex="-1">Where and when?</h2>
      <div class="u-combobox" data-u-combobox>
        <label for="area">Area</label>
        <div class="u-search">
          <input
            class="u-search__input"
            id="area"
            name="area"
            type="search"
            list="area-list"
            autocomplete="off"
            required
            aria-describedby="area-hint"
          />
        </div>
        <datalist id="area-list">
          <option value="Maple Grove Park">Neighborhood</option>
          <option value="Ravine Bluffs">Neighborhood</option>
          <option value="Harbor Commons">Neighborhood</option>
          <option value="Founders Square">Neighborhood</option>
          <option value="Canal District">Neighborhood</option>
        </datalist>
        <span class="u-hint" id="area-hint">Start typing a neighborhood.</span>
        <span class="u-field__error" id="area-error" hidden>Enter the area you are interested in.</span>
      </div>
      <div class="u-field">
        <label for="budget" id="budget-label">Budget</label>
        <input
          id="budget"
          name="budget"
          type="text"
          inputmode="numeric"
          autocomplete="off"
          data-u-number="whole"
          placeholder="$650,000"
          required
          aria-describedby="budget-hint"
        />
        <span class="u-hint" id="budget-hint">In whole dollars, like 650,000.</span>
        <span class="u-field__error" id="budget-error" hidden
          >Enter an amount in whole dollars, like 650,000.</span
        >
      </div>
      <fieldset class="u-segmented">
        <legend>Timeline</legend>
        <div class="u-segmented__track">
          <label class="u-segmented__option"
            ><input class="u-segmented__input" type="radio" name="timeline" value="Now" /><span
              class="u-segmented__label"
              >Now</span
            ></label
          >
          <label class="u-segmented__option"
            ><input class="u-segmented__input" type="radio" name="timeline" value="3 months" checked /><span
              class="u-segmented__label"
              >3 months</span
            ></label
          >
          <label class="u-segmented__option"
            ><input class="u-segmented__input" type="radio" name="timeline" value="6+ months" /><span
              class="u-segmented__label"
              >6+ months</span
            ></label
          >
        </div>
      </fieldset>
    </div>

    <div data-u-step="2">
      <h2 class="u-section-heading" tabindex="-1">How can we reach you?</h2>
      <div class="u-field">
        <label for="name">Full name</label>
        <input id="name" name="name" type="text" autocomplete="name" required />
        <span class="u-field__error" id="name-error" hidden>Enter your name.</span>
      </div>
      <div class="u-field">
        <label for="email">Email</label>
        <input id="email" name="email" type="email" autocomplete="email" required />
        <span class="u-field__error" id="email-error" hidden
          >Enter an email address, like name@example.com.</span
        >
      </div>
      <div class="u-field">
        <label for="phone">Phone (optional)</label>
        <input id="phone" name="phone" type="tel" autocomplete="tel" />
      </div>
      <label class="u-choice u-intake__consent"
        ><input
          type="checkbox"
          name="consent"
          autocomplete="off"
          id="consent"
          required
          aria-describedby="consent-error"
        />
        I agree that an agent from Draftline Realty may contact me about this request.</label
      >
      <span class="u-field__error" id="consent-error" hidden>Tick the box so an agent can contact you.</span>
    </div>

    <div data-u-step="3" data-u-needs-js>
      <h2 class="u-section-heading" tabindex="-1">Check your request</h2>
      <section class="u-panel u-intake__summary" aria-label="Your request">
        <div class="u-intake__summary-row">
          <h3 class="u-intake__summary-title">Plan</h3>
          <a class="u-intake__edit" href="#step-1" data-u-edit="0">Edit<span class="u-sr"> plan</span></a>
          <dl class="u-facts u-facts--stacked" id="review-plan"></dl>
        </div>
        <div class="u-intake__summary-row">
          <h3 class="u-intake__summary-title">Area and budget</h3>
          <a class="u-intake__edit" href="#step-2" data-u-edit="1"
            >Edit<span class="u-sr"> area and budget</span></a
          >
          <dl class="u-facts u-facts--stacked" id="review-where"></dl>
        </div>
        <div class="u-intake__summary-row">
          <h3 class="u-intake__summary-title">Contact</h3>
          <a class="u-intake__edit" href="#step-3" data-u-edit="2">Edit<span class="u-sr"> contact</span></a>
          <dl class="u-facts u-facts--stacked" id="review-contact"></dl>
        </div>
      </section>
    </div>

    <div class="u-intake__actions">
      <button
        type="submit"
        class="u-button"
        id="next"
        data-u-next
        data-u-final-label="Send my request"
        data-u-busy="Sending your request…"
      >
        Send my request
      </button>
    </div>
  </form>

  <section class="u-panel u-intake__done" id="done" aria-labelledby="done-title" hidden>
    <span class="u-tag u-tag--ok">Request received</span>
    <h2 class="u-section-heading" id="done-title" tabindex="-1">Thanks, we have your request</h2>
    <p>Reference <strong id="reference">DR-000000</strong></p>
    <p>An agent replies within 1 business day.</p>
    <h3 class="u-section-heading">What happens next</h3>
    <ol class="u-intake__next">
      <li>An agent who knows <span id="done-area">your area</span> reads your request.</li>
      <li>They email or call you within 1 business day.</li>
      <li>You decide what to do next. There is no obligation.</li>
    </ol>
    <div class="u-actions">
      <a class="u-button" href="dashboard.html">Go to the dashboard</a>
    </div>
  </section>

  <noscript
    ><p class="u-hint">
      Without JavaScript every question is shown on one page and the form submits normally.
    </p></noscript
  >
  <p class="u-hint u-intake__note">Example data. Nothing you enter here is sent.</p>
</div>
```

## property-detail: Property detail

One home on one page: photos, price and facts, the actions a buyer takes, and every section a decision needs, each reachable from an in-page navigation.

### Use when

One home gets its own page, with photos, price, facts, actions and every section a buyer needs to decide.

### Use instead

- `card` when the home is one of many in a results list.
- `map-preview` when you only need the location, not the whole page.

### Where it lives

A broker site's listing page, opened from a card or a map: photos first, then price and status, the buttons to request a showing, then facts, floor plan, location, costs, listing agent and similar homes.

### What it balances

- Buyers scan for photos and price first, yet the page must hold deep detail for the few who want it.
- A long page needs an in-page menu so no section is lost.
- The data is a listing, so facts and costs must be labeled with what is sample and what is real.

### Contains

`gallery`, `viewer`, `facts`, `dialog`, `field`, `card`, `status`, `tour`, `identity`, `button`, `table`, `icon`

### When not to use it

- For a list of homes: show cards and open this page from one.
- For a quick look on a map: use the card on the map.
- Without real photos and facts: a thin page misleads more than it helps.

Maturity: preview. States: default, saved, request-confirmed, no-floor-plan, no-tour, sold, coming-soon.

- The h1 is the property's name. A link, Back to results, returns to the results with the filters the person had (the map page remembers them for the session).
- Order: way back and name, the photo mosaic, the header strip (price at display size, a ledger status tag, "3 bd · 2 ba · 1,400 sq ft", the neighborhood), then the anchored sections. Price comes before facts in the DOM.
- Every mosaic photo is a link to its full-size file inside a .u-gallery marked data-u-viewer="<dialog id>", so the shared viewer opens on it and, without script, the link opens the file. One "AI-generated sample" tag is visible with the mosaic. With more photos than the mosaic shows, a closed details lists all of them by room (u-gallery--rooms).
- Actions: Request a showing (primary, opens a dialog with the sample form), Contact agent, Save (aria-pressed) and Share (the system share sheet, else the link is copied). Below 80em they are a bar pinned to the bottom of the screen, above the safe area; from 80em a rail beside the page that stays in view. The sample form confirms in place, in words: nothing is sent.
- The in-page navigation lists Photos, Facts, Floor plan and Tour (only when the home has them), Location, Costs, Listed by and Similar homes; the section being read is aria-current="location".
- The floor plan is the home's SVG drawn inline in the page's colors with one link per room that has photos (the same links are listed beneath it, which is the keyboard path). A room opens the shared viewer on that room's first photo, chosen by the photo's planRoom.
- The tour is one u-tour per clip: nothing loads until it is started. Location is a drawing of the fictional neighborhood, labelled as not a map. Costs lists dues and taxes marked illustrative and a price-history table from the deal.
- Listed by is the agent card from the dataset, labelled fictional; Similar homes are listing cards (u-card) for the other homes.
- Structured data: one application/ld+json block, a schema.org RealEstateListing with an Offer and a Place, marked as fictional sample data and carrying no address.
- build/property-pages.mjs fills this pattern once for each record of the shared example dataset; the pages are workflows/property-<id>.html.

Dependencies: design.css, map.css, behaviors/core.js (listing, viewer, tour, dialog, toast and validation parts), behaviors/toast.js (listing, viewer, tour, dialog, toast and validation parts), behaviors/listing.js (listing, viewer, tour, dialog, toast and validation parts).

Customization: Records (the shared example dataset), u-plan: the floor-plan SVG and its room ids, Sections the record lacks are left out with their navigation entry.

Limitations: The forms send nothing: the page confirms locally and says so. Costs and the price history are sample figures for the example dataset; a real listing supplies its own. The location is a drawing, not a map: no address or coordinates are published.

```html
<article class="u-listing" data-u-listing="{{id}}" aria-labelledby="listing-title">
  <div class="u-listing__top">
    <h1 class="u-page-title u-listing__title" id="listing-title">{{name}}</h1>
  </div>

  <div class="u-listing__layout">
    <aside class="u-listing__actions" aria-label="Actions for this home">
      <div class="u-listing__rail-summary">
        <p class="u-listing__price">{{price}}</p>
        <p class="u-hint">{{status}} · {{neighborhood}}</p>
      </div>
      <div class="u-listing__buttons">
        <a class="u-button u-listing__primary" href="#listed-by" data-u-dialog-open="showing-dialog"
          >Request a showing</a
        >
        <a class="u-button u-button--quiet" href="#listed-by" data-u-dialog-open="contact-dialog"
          >Contact agent</a
        >
        <button
          type="button"
          class="u-icon-button"
          data-u-listing-save
          aria-pressed="false"
          aria-label="Save {{name}}"
        >
          <svg
            aria-hidden="true"
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
          >
            <path d="M6 4h12v17l-6-4-6 4z" />
          </svg>
        </button>
        <button type="button" class="u-icon-button" data-u-listing-share aria-label="Share {{name}}">
          <svg
            aria-hidden="true"
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
          >
            <path d="M12 3v12M8 7l4-4 4 4M5 12v8h14v-8" />
          </svg>
        </button>
      </div>
      <p class="u-hint u-listing__rail-note">Sample listing: requests are not sent anywhere.</p>
    </aside>
    <div class="u-listing__main">
      <section class="u-listing__photos" id="photos" aria-labelledby="photos-title">
        <h2 class="u-sr" id="photos-title">Photos</h2>
        <div class="u-gallery u-listing__mosaic" data-u-viewer="photo-viewer" data-u-count="{{photoCount}}">
          <!--slot:mosaic-->
        </div>
        <p class="u-listing__caption">
          <span class="u-tag">AI-generated sample</span> Select a photo to see it larger.
        </p>
        <!--slot:rooms-->
      </section>

      <header class="u-listing__summary">
        <div class="u-listing__headline">
          <p class="u-listing__price">{{price}}</p>
          <span class="u-tag u-listing__status {{statusClass}}">{{status}}</span>
        </div>
        <p class="u-listing__facts">
          {{beds}} <abbr title="bedrooms">bd</abbr> · {{baths}} <abbr title="bathrooms">ba</abbr> · {{sqft}}
          sq ft
        </p>
        <p class="u-listing__place">{{neighborhoodLabel}}</p>
      </header>

      <nav class="u-listing__nav" aria-label="On this page">
        <ul>
          <li><a href="#photos">Photos</a></li>
          <li><a href="#facts">Facts</a></li>
          <!--slot:nav-plan-->
          <!--slot:nav-tour-->
          <!--slot:nav-panorama-->
          <li><a href="#location">Location</a></li>
          <li><a href="#costs">Costs</a></li>
          <li><a href="#listed-by">Listed by</a></li>
          <li><a href="#similar">Similar homes</a></li>
        </ul>
      </nav>

      <section class="u-listing__section" id="facts" aria-labelledby="facts-title">
        <h2 class="u-section-heading" id="facts-title">Facts</h2>
        <dl class="u-facts">
          <!--slot:facts-->
        </dl>
      </section>

      <!--slot:plan-->
      <!--slot:tour-->
      <!--slot:panorama-->

      <section class="u-listing__section" id="location" aria-labelledby="location-title">
        <h2 class="u-section-heading" id="location-title">Location</h2>
        <figure class="u-listing__map">
          <!--slot:map-->
          <figcaption class="u-hint">
            {{neighborhoodLabel}}. Demonstration location only; this fictional home has no verified address.
          </figcaption>
        </figure>
      </section>

      <section class="u-listing__section" id="costs" aria-labelledby="costs-title">
        <h2 class="u-section-heading" id="costs-title">Costs</h2>
        <dl class="u-facts">
          <!--slot:costs-->
        </dl>
        <h3 class="u-listing__subheading">Price history</h3>
        <div class="u-table" role="region" aria-label="Price history" tabindex="0">
          <table>
            <thead>
              <tr>
                <th scope="col">Event</th>
                <th scope="col" class="u-table__num">Price</th>
              </tr>
            </thead>
            <tbody>
              <!--slot:history-->
            </tbody>
          </table>
        </div>
      </section>

      <section class="u-listing__section" id="listed-by" aria-labelledby="listed-title">
        <h2 class="u-section-heading" id="listed-title">Listed by</h2>
        <div class="u-identity">
          <span class="u-avatar" aria-hidden="true">{{agentInitials}}</span>
          <div>
            <strong>{{agentName}}</strong>
            <span class="u-hint">{{agentRole}} · Draftline Realty (fictional)</span>
          </div>
        </div>
        <p class="u-hint">A fictional agent for this sample listing.</p>
      </section>

      <section class="u-listing__section" id="similar" aria-labelledby="similar-title">
        <h2 class="u-section-heading" id="similar-title">Similar homes</h2>
        <div class="u-grid">
          <!--slot:similar-->
        </div>
      </section>
    </div>
  </div>

  <dialog class="u-dialog" id="showing-dialog" aria-labelledby="showing-title">
    <form data-u-validate data-u-sample-form method="post" action="#showing-dialog">
      <header class="u-overlay__header">
        <h2 class="u-overlay__title" id="showing-title">Request a showing</h2>
      </header>
      <p class="u-hint">For {{name}}. Sample: nothing is sent.</p>
      <div class="u-field">
        <label for="showing-name">Your name</label>
        <input
          id="showing-name"
          name="name"
          autocomplete="name"
          required
          aria-describedby="showing-name-error"
        />
        <span class="u-field__error" id="showing-name-error" hidden>Enter your name.</span>
      </div>
      <div class="u-field">
        <label for="showing-email">Email</label>
        <input
          id="showing-email"
          name="email"
          type="email"
          autocomplete="email"
          required
          aria-describedby="showing-email-error"
        />
        <span class="u-field__error" id="showing-email-error" hidden
          >Enter an email address like name@example.com.</span
        >
      </div>
      <div class="u-field">
        <label for="showing-time">Preferred time</label>
        <span class="u-select"
          ><select id="showing-time" name="time">
            <option>Weekday morning</option>
            <option>Weekday evening</option>
            <option>Weekend</option>
          </select></span
        >
      </div>
      <footer class="u-overlay__footer">
        <button type="button" class="u-button u-button--quiet" data-u-dialog-close>Cancel</button>
        <button type="submit" class="u-button">Send request</button>
      </footer>
    </form>
    <div class="u-listing__done" data-u-sample-done role="status" tabindex="-1" hidden>
      <h2 class="u-overlay__title">Request noted</h2>
      <p>Sample: nothing is sent. In a real listing, the agent would reply to the email you gave.</p>
      <button type="button" class="u-button" data-u-dialog-close>Done</button>
    </div>
  </dialog>

  <dialog class="u-dialog" id="contact-dialog" aria-labelledby="contact-title">
    <form data-u-validate data-u-sample-form method="post" action="#contact-dialog">
      <header class="u-overlay__header">
        <h2 class="u-overlay__title" id="contact-title">Contact {{agentName}}</h2>
      </header>
      <p class="u-hint">A fictional agent. Sample: nothing is sent.</p>
      <div class="u-field">
        <label for="contact-email">Your email</label>
        <input
          id="contact-email"
          name="email"
          type="email"
          autocomplete="email"
          required
          aria-describedby="contact-email-error"
        />
        <span class="u-field__error" id="contact-email-error" hidden
          >Enter an email address like name@example.com.</span
        >
      </div>
      <div class="u-field">
        <label for="contact-message">Message</label>
        <textarea id="contact-message" name="message" rows="4" maxlength="500"></textarea>
      </div>
      <footer class="u-overlay__footer">
        <button type="button" class="u-button u-button--quiet" data-u-dialog-close>Cancel</button>
        <button type="submit" class="u-button">Send message</button>
      </footer>
    </form>
    <div class="u-listing__done" data-u-sample-done role="status" tabindex="-1" hidden>
      <h2 class="u-overlay__title">Message noted</h2>
      <p>Sample: nothing is sent.</p>
      <button type="button" class="u-button" data-u-dialog-close>Done</button>
    </div>
  </dialog>

  <dialog id="photo-viewer" class="u-viewer" aria-label="Photo viewer">
    <div class="u-viewer__content">
      <button
        type="button"
        class="u-icon-button u-icon-button--overlay u-viewer__close"
        aria-label="Close photo viewer"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M18 6L6 18M6 6l12 12" />
        </svg>
      </button>
      <button
        type="button"
        class="u-icon-button u-icon-button--overlay u-viewer__nav u-viewer__nav--prev"
        aria-label="Previous image"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M15 18l-6-6 6-6" />
        </svg>
      </button>
      <img src="" alt="" />
      <button
        type="button"
        class="u-icon-button u-icon-button--overlay u-viewer__nav u-viewer__nav--next"
        aria-label="Next image"
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M9 18l6-6-6-6" />
        </svg>
      </button>
      <div class="u-viewer__caption"></div>
    </div>
  </dialog>
</article>
<script type="application/ld+json">
  {{jsonld}}
</script>
```

## searchable-collection: Searchable collection

Combine search and status filters; announce result count; Clear restores all records and focuses search.

### Use when

People search and filter a list of records and want to see how many match.

### Use instead

- `table` when the records need no filtering, only a fixed table.
- `map-list` when the records are homes found by place on a map.

### Where it lives

The deals table in the agent portal, the saved-homes list, the contacts book: a search box and a status filter above a list that updates as people type.

### What it balances

- People need to narrow a long list fast, but must always see how many results remain.
- Clearing filters should return to the full list and put the cursor back in the search box.
- Filters over data the page loaded are quick, but a very large list needs a server.

### Contains

`search`, `field`, `select`, `button`, `table`, `empty`, `status`, `identity`

### When not to use it

- For a short list: filters add work and no value.
- For records far too many for the browser to hold: filter on the server instead.
- When location matters: pair the list with a map.

Maturity: preview. States: populated, filtered, filtered-empty.

- Combine search and status filters; announce result count; Clear restores all records and focuses search.
- Replace fixture copy and persistence with application-owned data and policy.
- Keep data-u-collection hooks and row headers for the optional controller. Remount after replacing the collection DOM.
- u-toolbar is the row for the controls: u-field children and buttons, wrapping; it needs no script (see the layout foundation).

Dependencies: design.css, widgets.css, behaviors/core.js, behaviors/collection.js, UniformInteractions.mount(document).

Customization: Content, Data bindings, Composition using documented components.

Limitations: Fixture controllers are examples; application backend, authorization and regulatory rules are not supplied.

```html
<div class="u-page-header">
  <div>
    <span class="u-tag">Preview · workspace</span>
    <h1 class="u-page-title">Document collection<span class="u-dot" aria-hidden="true"></span></h1>
    <p class="u-lede">Find records, review their status and inspect supporting details.</p>
  </div>
</div>
<div class="u-stack">
  <section class="u-panel" data-u-collection>
    <h2 class="u-section-heading">Documents</h2>
    <p class="u-hint">Example records. No files are attached or requests sent.</p>
    <div class="u-toolbar">
      <div class="u-field">
        <label for="document-search">Find a document</label
        ><input
          type="search"
          enterkeyhint="search"
          spellcheck="false"
          id="document-search"
          data-u-search
          placeholder="Search titles"
        />
      </div>
      <div class="u-field">
        <label for="document-status">Status</label
        ><span class="u-select"
          ><select id="document-status" data-u-filter>
            <option value="all">All statuses</option>
            <option value="ready">Ready</option>
            <option value="review">Needs review</option>
            <option value="requested">Requested</option>
          </select></span
        >
      </div>
      <button class="u-button u-button--quiet" id="clear-filters" data-u-clear type="button">
        Clear filters
      </button>
    </div>
    <p class="u-hint" id="document-count" data-u-count role="status">3 documents</p>
    <div
      class="u-table u-table--stack"
      data-u-results
      tabindex="0"
      role="region"
      aria-label="Sample documents"
    >
      <table role="table">
        <thead role="rowgroup">
          <tr role="row">
            <th role="columnheader" scope="col" aria-sort="none">
              <button type="button" class="u-sort" data-u-sort>Document</button>
            </th>
            <th role="columnheader" scope="col">Category</th>
            <th role="columnheader" scope="col">Status</th>
            <th role="columnheader" scope="col">Details</th>
          </tr>
        </thead>
        <tbody role="rowgroup">
          <tr role="row" data-u-row data-u-state="ready">
            <th role="rowheader" scope="row">
              <span data-document-title>Education certificate</span>
              <p class="u-hint">PDF document</p>
            </th>
            <td role="cell" data-u-label="Category">
              <div>
                Education
                <p class="u-hint">Pre-license requirement</p>
              </div>
            </td>
            <td role="cell" data-u-label="Status"><span class="u-tag u-tag--ok">Ready</span></td>
            <td role="cell">
              <button
                type="button"
                class="u-icon-button u-table__detail"
                data-u-dialog-open="document-details-0"
                title="
                File information"
                hidden
              >
                <svg class="u-icon u-icon--20" viewBox="0 0 24 24" aria-hidden="true">
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 11v6m0-10v1" /></svg
                ><span class="u-sr"> File information: Education certificate </span>
              </button>
            </td>
          </tr>
          <tr role="row" data-u-row data-u-state="review">
            <th role="rowheader" scope="row">
              <span data-document-title>Application checklist</span>
              <p class="u-hint">Internal checklist</p>
            </th>
            <td role="cell" data-u-label="Category">
              <div>
                Application
                <p class="u-hint">State documentation</p>
              </div>
            </td>
            <td role="cell" data-u-label="Status"><span class="u-tag u-tag--warn">Needs review</span></td>
            <td role="cell">
              <button
                type="button"
                class="u-icon-button u-table__detail"
                data-u-dialog-open="document-details-1"
                title="
                Review items"
                hidden
              >
                <svg class="u-icon u-icon--20" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="m4 6 2 2 4-4m-6 9 2 2 4-4m3-4h7m-7 7h7m-7 6h7" /></svg
                ><span class="u-sr"> Review items: Application checklist </span>
              </button>
            </td>
          </tr>
          <tr role="row" data-u-row data-u-state="requested">
            <th role="rowheader" scope="row">
              <span data-document-title>Firm confirmation</span>
              <p class="u-hint">Sample request • Awaiting signature</p>
            </th>
            <td role="cell" data-u-label="Category">
              <div>
                Sponsorship
                <p class="u-hint">Brokerage verification</p>
              </div>
            </td>
            <td role="cell" data-u-label="Status"><span class="u-tag">Requested</span></td>
            <td role="cell">
              <button
                type="button"
                class="u-icon-button u-table__detail"
                data-u-dialog-open="document-details-2"
                title="
                Request information"
                hidden
              >
                <svg class="u-icon u-icon--20" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M21 11a8 8 0 0 1-8 8H5l-3 3V11a8 8 0 0 1 8-8h3a8 8 0 0 1 8 8Z" />
                  <path d="M7 10h10m-10 4h6" /></svg
                ><span class="u-sr"> Request information: Firm confirmation </span>
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <div id="document-empty" data-u-empty class="u-empty" hidden>
      <h3 class="u-section-heading">No matching documents</h3>
      <p>Try a different title or clear the status filter.</p>
    </div>
  </section>
  <div class="u-columns">
    <div class="u-stack">
      <section class="u-panel">
        <h2 class="u-section-heading">People &amp; firms</h2>
        <ul class="u-task-list">
          <li>
            <div class="u-identity">
              <span class="u-avatar" aria-hidden="true">A</span>
              <div>
                <strong>Example agent</strong>
                <p class="u-hint">Primary contact · Invitation accepted</p>
              </div>
            </div>
            <span class="u-tag">Member</span>
          </li>
          <li>
            <div class="u-identity">
              <span class="u-avatar" aria-hidden="true">F</span>
              <div>
                <strong>Sample firm</strong>
                <p class="u-hint">Firm · Awaiting reply</p>
              </div>
            </div>
            <span class="u-tag u-tag--warn">Pending</span>
          </li>
        </ul>
      </section>
      <section class="u-panel">
        <span class="u-eyebrow">Property summary</span>
        <h2 class="u-section-heading">Example property</h2>
        <p class="u-hint">Address not supplied</p>
        <dl class="u-property__facts">
          <div>
            <dt>Property type</dt>
            <dd>Residential</dd>
          </div>
          <div>
            <dt>Bedrooms</dt>
            <dd>3</dd>
          </div>
          <div>
            <dt>Bathrooms</dt>
            <dd>2</dd>
          </div>
          <div>
            <dt>Area</dt>
            <dd>Not provided</dd>
          </div>
        </dl>
        <p class="u-hint">Illustrative property details · Not a listing</p>
      </section>
    </div>
    <div class="u-stack">
      <section class="u-panel">
        <h2 class="u-section-heading">Recent activity</h2>
        <ol class="u-activity">
          <li>
            <strong>Document added</strong>
            <p>Education certificate</p>
            <small>Sample event · Today</small>
          </li>
          <li>
            <strong>Review started</strong>
            <p>Application checklist</p>
            <small>Sample event · Yesterday</small>
          </li>
          <li>
            <strong>Workspace created</strong>
            <p>Example workspace</p>
            <small>Sample event · Earlier</small>
          </li>
        </ol>
      </section>
      <section class="u-panel">
        <h2 class="u-section-heading">Cost summary</h2>
        <p class="u-hint">Illustrative amounts, not actual fees.</p>
        <dl class="u-facts">
          <dt>Sample service</dt>
          <dd>$120.00</dd>
          <dt>Sample processing</dt>
          <dd>$30.00</dd>
          <dt>Estimated total</dt>
          <dd><strong>$150.00</strong></dd>
        </dl>
      </section>
    </div>
  </div>
</div>

<dialog id="document-details-0" class="u-dialog" aria-labelledby="document-details-0-title">
  <h2 id="document-details-0-title" class="u-section-heading">File information — Education certificate</h2>
  <dl class="u-facts u-facts--stacked">
    <dt>Format</dt>
    <dd>PDF</dd>
    <dt>Version</dt>
    <dd>1</dd>
    <dt>Attachment</dt>
    <dd>Not supplied</dd>
  </dl>
  <div class="u-actions">
    <button type="button" class="u-button" data-u-dialog-close autofocus>Close</button>
  </div>
</dialog>
<dialog id="document-details-1" class="u-dialog" aria-labelledby="document-details-1-title">
  <h2 id="document-details-1-title" class="u-section-heading">Review items — Application checklist</h2>
  <ul class="u-hint">
    <li>Confirm the document category.</li>
    <li>Check that every required item is complete.</li>
  </ul>
  <div class="u-actions">
    <button type="button" class="u-button" data-u-dialog-close autofocus>Close</button>
  </div>
</dialog>
<dialog id="document-details-2" class="u-dialog" aria-labelledby="document-details-2-title">
  <h2 id="document-details-2-title" class="u-section-heading">Request information — Firm confirmation</h2>
  <dl class="u-facts u-facts--stacked">
    <dt>Contact</dt>
    <dd>Sample firm</dd>
    <dt>Next update</dt>
    <dd>Written confirmation</dd>
  </dl>
  <div class="u-actions">
    <button type="button" class="u-button" data-u-dialog-close autofocus>Close</button>
  </div>
</dialog>
```

## status-dashboard: Status dashboard

Lead with the one decision that cannot wait, then the figures, a ranked attention list, the next dates and who did what.

### Use when

Task counts, progress and what needs attention sit together on one overview page.

### Use instead

- `progress` when you track a single task, not a whole day of work.
- `stats` when you need only a few figures, not the whole overview.

### Where it lives

The first screen of the agent portal: the one decision waiting, then open deals and showings today, the ranked list of what is overdue, the next dates and what happened since yesterday.

### What it balances

- The one decision that cannot wait must come before the numbers.
- Figures must come from the records and say when they were computed, never be typed in.
- Empty, first-day, loading and failed views are all real and each needs a design.

### Contains

`stats`, `review`, `activity`, `skeleton`, `empty`, `status`, `identity`, `sheet`

### When not to use it

- For a public page: dashboards are for signed-in people with their own data.
- When there is nothing to decide: a plain list of figures needs less.
- As a place for charts alone: use charts, where the data is the point.

Maturity: preview. States: today, all-clear, first-day, loading, error, approved, rejected.

- Lead with the hero action: the drafted work, what it changes (u-diff) and a review bar (u-review) whose Approve, Edit and Reject each state their effect. On a phone it comes first too.
- Deciding the hero collapses it into the activity as one entry ("You approved"), ticks the review count down and shows a calm "Nothing needs you" panel; Undo, offered by the review toast, puts it all back. Only opacity animates, and not under reduced motion.
- Figures are u-stats, each with a unit and an "as of" time, and are computed from the records (site/data/draftline.mjs deriveMetrics), never typed in.
- Rank what needs attention and give each item its due date as a ledger tag. Show the next three dates as a calendar and the activity with u-provenance and an actor marker.
- Every state has a view: empty (all clear), first day (a setup checklist and zero values), loading (busy stats and a skeleton) and error (a retry and the last updated time).
- Replace example copy and persistence with application-owned data and policy.

Dependencies: design.css, behaviors/core.js, behaviors/toast.js, behaviors/review.js, behaviors/sheet.js, UniformInteractions.mount(document).

Customization: Content, Data bindings, Composition using documented components.

Limitations: Example controllers are examples; the kit does not send, apply or undo anything: the page's uniform:review listener does.

```html
<div class="u-page-header">
  <div>
    <h1 class="u-page-title">Today at Draftline<span class="u-dot" aria-hidden="true"></span></h1>
    <p class="u-lede">Monday, November 2. What needs you, what is moving and what is next.</p>
  </div>
</div>
<div class="u-dashboard" data-u-dashboard>
  <section
    class="u-panel u-panel--warning u-hero-action"
    id="hero"
    data-u-views="today"
    aria-labelledby="hero-title"
  >
    <div class="u-hero-action__head">
      <h2 class="u-section-heading" id="hero-title">
        Counter on The Northfield Brick Bungalow expires in 3 hours
      </h2>
      <p>The assistant drafted the reply.</p>
    </div>
    <div class="u-hero-action__message" role="group" aria-label="The drafted email">
      <p class="u-hero-action__to">To Tobias Merrifield</p>
      <p class="u-hero-action__subject">Counter at $638,000 for The Northfield Brick Bungalow</p>
      <p id="email-body">
        Hello Tobias, thank you for your offer of $625,000. The sellers would like to counter at $638,000,
        with a closing date of November 25 and the inspection completed within five days. Let us know and we
        will prepare the paperwork.
      </p>
      <p class="u-provenance" data-u-source="agent" id="email-provenance">
        <span class="u-provenance__who">Drafted by assistant</span>
        <time class="u-provenance__time" datetime="2026-11-02T08:40:00Z">Nov 2, 8:40 AM UTC</time>
      </p>
    </div>
    <div class="u-diff" role="group" aria-label="What this reply changes">
      <div class="u-diff__field">
        <p class="u-diff__name">Price</p>
        <p class="u-diff__before">
          <del class="u-diff__del"><span class="u-sr">Removed: </span>$625,000 offer</del>
        </p>
        <p class="u-diff__after">
          <ins class="u-diff__ins"><span class="u-sr">Added: </span>$638,000 counter</ins>
        </p>
      </div>
    </div>
    <div
      class="u-review"
      id="hero-review"
      aria-labelledby="hero-review-title"
      data-u-undo="10000"
      data-u-applied="Approved. The email waits 10 seconds before it sends, so you can undo it."
    >
      <h3 class="u-review__title" id="hero-review-title">Send this reply?</h3>
      <div class="u-review__actions" role="group" aria-label="Review actions">
        <div class="u-review__action">
          <button type="button" class="u-button" data-u-review="approve" aria-describedby="hero-approve">
            Approve
          </button>
          <p class="u-review__effect" id="hero-approve">
            Approve: sends the email to Tobias Merrifield after 10 seconds
          </p>
        </div>
        <div class="u-review__action">
          <button
            type="button"
            class="u-button u-button--quiet"
            data-u-review="edit"
            aria-describedby="hero-edit"
          >
            Edit
          </button>
          <p class="u-review__effect" id="hero-edit">Edit: opens the draft; nothing is sent</p>
        </div>
        <div class="u-review__action">
          <button
            type="button"
            class="u-button u-button--danger"
            data-u-review="reject"
            aria-describedby="hero-reject"
          >
            Reject
          </button>
          <p class="u-review__effect" id="hero-reject">Reject: discards the draft; nothing is sent</p>
        </div>
      </div>
      <p class="u-review__status" role="status"></p>
    </div>
  </section>

  <section
    class="u-panel u-panel--success u-hero-action"
    id="all-clear"
    data-u-views="clear"
    aria-labelledby="all-clear-title"
    hidden
  >
    <h2 class="u-section-heading" id="all-clear-title" tabindex="-1">Nothing needs you</h2>
    <p>Every reply and review is handled. The next one, the Northfield disclosure, is due Nov 5.</p>
  </section>

  <dl class="u-stats" id="kpis" data-u-views="today clear" aria-label="Where things stand">
    <div class="u-stat">
      <dt>Pipeline</dt>
      <dd id="kpi-pipeline">$3,088,000</dd>
      <dd class="u-stat__note">USD, 4 open deals · as of Nov 2, 9:00 AM UTC</dd>
    </div>
    <div class="u-stat">
      <dt>Closings in 30 days</dt>
      <dd id="kpi-closings">2 closings</dd>
      <dd class="u-stat__note">Nov 20 and Nov 25 · as of Nov 2, 9:00 AM UTC</dd>
    </div>
    <div class="u-stat">
      <dt>Commission pending</dt>
      <dd id="kpi-commission">$31,765</dd>
      <dd class="u-stat__note">USD, at closing · as of Nov 2, 9:00 AM UTC</dd>
    </div>
    <div class="u-stat">
      <dt>Needs review</dt>
      <dd id="kpi-review"><span data-u-review-count>3</span> items</dd>
      <dd class="u-stat__note">Drafts and documents · as of Nov 2, 9:00 AM UTC</dd>
    </div>
  </dl>

  <dl class="u-stats" id="kpis-first" data-u-views="first" aria-label="Where things stand" hidden>
    <div class="u-stat">
      <dt>Pipeline</dt>
      <dd data-u-state="zero"><span aria-hidden="true">$0</span><span class="u-sr">$0, none</span></dd>
      <dd class="u-stat__note">USD, no open deals yet</dd>
    </div>
    <div class="u-stat">
      <dt>Closings in 30 days</dt>
      <dd data-u-state="zero"><span aria-hidden="true">0</span><span class="u-sr">0, none</span></dd>
      <dd class="u-stat__note">Nothing scheduled</dd>
    </div>
    <div class="u-stat">
      <dt>Commission pending</dt>
      <dd data-u-state="zero"><span aria-hidden="true">$0</span><span class="u-sr">$0, none</span></dd>
      <dd class="u-stat__note">USD, nothing at closing yet</dd>
    </div>
    <div class="u-stat">
      <dt>Needs review</dt>
      <dd data-u-state="zero"><span aria-hidden="true">0</span><span class="u-sr">0, none</span></dd>
      <dd class="u-stat__note">Nothing waiting</dd>
    </div>
  </dl>

  <dl class="u-stats" id="kpis-loading" data-u-views="loading" aria-label="Where things stand" hidden>
    <div class="u-stat" aria-busy="true">
      <dt>Pipeline</dt>
      <dd>Loading</dd>
    </div>
    <div class="u-stat" aria-busy="true">
      <dt>Closings in 30 days</dt>
      <dd>Loading</dd>
    </div>
    <div class="u-stat" aria-busy="true">
      <dt>Commission pending</dt>
      <dd>Loading</dd>
    </div>
    <div class="u-stat" aria-busy="true">
      <dt>Needs review</dt>
      <dd>Loading</dd>
    </div>
  </dl>

  <div class="u-columns" data-u-views="today clear">
    <section class="u-panel" aria-labelledby="attention-title">
      <h2 class="u-section-heading" id="attention-title">Needs attention</h2>
      <ol class="u-dashboard__queue">
        <li>
          <div>
            <p class="u-dashboard__item">Sign the disclosure</p>
            <p class="u-hint">The Northfield Brick Bungalow · a signature is missing</p>
          </div>
          <span class="u-tag u-tag--warn">Due Nov 5</span>
        </li>
        <li>
          <div>
            <p class="u-dashboard__item">Review the inspection report</p>
            <p class="u-hint">The Lakeshore Mid-Rise Residence · in review</p>
          </div>
          <span class="u-tag u-tag--warn">Due Nov 6</span>
        </li>
        <li>
          <div>
            <p class="u-dashboard__item">Order the inspection report</p>
            <p class="u-hint">The Northfield Brick Bungalow · needed</p>
          </div>
          <span class="u-tag u-tag--info">Due Nov 7</span>
        </li>
        <li>
          <div>
            <p class="u-dashboard__item">Collect the pre-approval letter</p>
            <p class="u-hint">The Charcoal &amp; Brick Rowhouse · needed</p>
          </div>
          <span class="u-tag u-tag--info">Due Nov 14</span>
        </li>
      </ol>
    </section>
    <section class="u-panel" aria-labelledby="calendar-title">
      <h2 class="u-section-heading" id="calendar-title">Closing calendar</h2>
      <ol class="u-dashboard__calendar">
        <li>
          <time class="u-dashboard__date" datetime="2026-11-07"><span>Nov</span><strong>7</strong></time>
          <div>
            <p class="u-dashboard__item">Inspection due</p>
            <p class="u-hint">The Northfield Brick Bungalow</p>
          </div>
        </li>
        <li>
          <time class="u-dashboard__date" datetime="2026-11-20"><span>Nov</span><strong>20</strong></time>
          <div>
            <p class="u-dashboard__item">Closing</p>
            <p class="u-hint">The Lakeshore Mid-Rise Residence</p>
          </div>
        </li>
        <li>
          <time class="u-dashboard__date" datetime="2026-11-25"><span>Nov</span><strong>25</strong></time>
          <div>
            <p class="u-dashboard__item">Closing</p>
            <p class="u-hint">The Northfield Brick Bungalow</p>
          </div>
        </li>
      </ol>
    </section>
  </div>

  <section class="u-panel" id="activity" data-u-views="today clear" aria-labelledby="activity-title">
    <h2 class="u-section-heading" id="activity-title">Activity</h2>
    <ul class="u-activity" id="timeline">
      <li>
        <div class="u-dashboard__entry">
          <span class="u-avatar u-dashboard__actor u-dashboard__actor--agent" aria-hidden="true">DA</span>
          <div>
            <p>Drafted the counter email for The Northfield Brick Bungalow</p>
            <p class="u-provenance" data-u-source="agent">
              <span class="u-provenance__who">Drafted by assistant</span>
              <time class="u-provenance__time" datetime="2026-11-02T08:40:00Z">Nov 2, 8:40 AM UTC</time>
            </p>
          </div>
        </div>
      </li>
      <li>
        <div class="u-dashboard__entry">
          <span class="u-avatar u-dashboard__actor" aria-hidden="true">RA</span>
          <div>
            <p>Approved the disclosure for The Lakeshore Mid-Rise Residence</p>
            <p class="u-provenance" data-u-source="you">
              <span class="u-provenance__who">You approved</span>
              <time class="u-provenance__time" datetime="2026-11-02T07:55:00Z">Nov 2, 7:55 AM UTC</time>
            </p>
          </div>
        </div>
      </li>
      <li>
        <div class="u-dashboard__entry">
          <span class="u-avatar u-dashboard__actor" aria-hidden="true">DF</span>
          <div>
            <p>Uploaded the closing statement draft for The Lakeshore Mid-Rise Residence</p>
            <p class="u-provenance">
              <span class="u-provenance__who">Uploaded by Desmond Fairweather</span>
              <time class="u-provenance__time" datetime="2026-11-01T16:20:00Z">Nov 1, 4:20 PM UTC</time>
            </p>
          </div>
        </div>
      </li>
      <li>
        <div class="u-dashboard__entry">
          <span class="u-avatar u-dashboard__actor u-dashboard__actor--agent" aria-hidden="true">DA</span>
          <div>
            <p>Drafted the listing description for The Cedar &amp; Glass Courtyard Residence</p>
            <p class="u-provenance" data-u-source="agent">
              <span class="u-provenance__who">Drafted by assistant</span>
              <time class="u-provenance__time" datetime="2026-10-31T10:30:00Z">Oct 31, 10:30 AM UTC</time>
            </p>
          </div>
        </div>
      </li>
      <li>
        <div class="u-dashboard__entry">
          <span class="u-avatar u-dashboard__actor" aria-hidden="true">IT</span>
          <div>
            <p>Recorded the sellers' counter at $638,000</p>
            <p class="u-provenance">
              <span class="u-provenance__who">Recorded by Imogen Tallowby</span>
              <time class="u-provenance__time" datetime="2026-10-30T11:05:00Z">Oct 30, 11:05 AM UTC</time>
            </p>
          </div>
        </div>
      </li>
    </ul>
  </section>

  <section class="u-panel" id="first-day" data-u-views="first" aria-labelledby="first-day-title" hidden>
    <h2 class="u-section-heading" id="first-day-title">Set up Draftline</h2>
    <p class="u-hint">Three steps, then this page fills in on its own.</p>
    <ol class="u-dashboard__setup">
      <li>
        <a href="workspace.html">Add your first listing</a>
        <span class="u-tag">Not started</span>
      </li>
      <li>
        <a href="workspace.html">Invite your agents</a>
        <span class="u-tag">Not started</span>
      </li>
      <li>
        <a href="workspace.html">Connect email so the assistant can draft replies</a>
        <span class="u-tag">Not started</span>
      </li>
    </ol>
  </section>

  <section class="u-panel" id="loading" data-u-views="loading" aria-busy="true" hidden>
    <h2 class="u-section-heading">Today's work</h2>
    <p class="u-hint" role="status">Loading what needs you…</p>
    <div class="u-stack" aria-hidden="true">
      <div class="u-skeleton u-skeleton--block"></div>
      <div class="u-skeleton u-skeleton--text"><span></span><span></span><span></span></div>
    </div>
  </section>

  <div class="u-empty u-empty--failure" id="failed" data-u-views="error" hidden>
    <h2 class="u-heading" tabindex="-1">Today's work could not be loaded</h2>
    <p>Nothing was changed. Last updated Nov 2, 9:00 AM UTC.</p>
    <button class="u-button" type="button" data-u-retry>Try again</button>
  </div>

  <footer class="u-dashboard__footer">
    <p class="u-hint">Example data.</p>
    <fieldset class="u-segmented" data-u-density="compact" data-u-state-switch hidden>
      <legend>State</legend>
      <div class="u-segmented__track">
        <label class="u-segmented__option"
          ><input class="u-segmented__input" type="radio" name="state" value="today" checked /><span
            class="u-segmented__label"
            >Today</span
          ></label
        >
        <label class="u-segmented__option"
          ><input class="u-segmented__input" type="radio" name="state" value="clear" /><span
            class="u-segmented__label"
            >All clear</span
          ></label
        >
        <label class="u-segmented__option"
          ><input class="u-segmented__input" type="radio" name="state" value="first" /><span
            class="u-segmented__label"
            >First day</span
          ></label
        >
        <label class="u-segmented__option"
          ><input class="u-segmented__input" type="radio" name="state" value="loading" /><span
            class="u-segmented__label"
            >Loading</span
          ></label
        >
        <label class="u-segmented__option"
          ><input class="u-segmented__input" type="radio" name="state" value="error" /><span
            class="u-segmented__label"
            >Error</span
          ></label
        >
      </div>
    </fieldset>
  </footer>

  <template id="entry-approved">
    <li>
      <div class="u-dashboard__entry">
        <span class="u-avatar u-dashboard__actor" aria-hidden="true">RA</span>
        <div>
          <p>Replied to Tobias Merrifield about The Northfield Brick Bungalow</p>
          <p class="u-provenance" data-u-source="you">
            <span class="u-provenance__who">You approved</span>
            <span class="u-provenance__source">sent 10:42</span>
          </p>
        </div>
      </div>
    </li>
  </template>
  <template id="entry-rejected">
    <li>
      <div class="u-dashboard__entry">
        <span class="u-avatar u-dashboard__actor" aria-hidden="true">RA</span>
        <div>
          <p>Discarded the counter email for The Northfield Brick Bungalow</p>
          <p class="u-provenance" data-u-source="you">
            <span class="u-provenance__who">You rejected</span>
            <span class="u-provenance__source">nothing sent</span>
          </p>
        </div>
      </div>
    </li>
  </template>

  <section class="u-sheet" id="edit-draft" aria-labelledby="edit-draft-title">
    <header class="u-overlay__header">
      <h2 class="u-overlay__title" id="edit-draft-title">Edit the reply</h2>
    </header>
    <div class="u-field">
      <label for="edit-body">Message to Tobias Merrifield</label>
      <textarea id="edit-body" rows="8"></textarea>
    </div>
    <footer class="u-overlay__footer">
      <button type="button" class="u-button u-button--quiet" data-u-sheet-close hidden>Cancel</button>
      <button type="button" class="u-button" data-u-save-draft data-u-sheet-close hidden>Save changes</button>
    </footer>
  </section>
</div>
```
