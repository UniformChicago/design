# Setup

Locate the project's installed or pinned kit first. Paths below are relative to that package, not the app's distribution folder. Use the same version for contracts, CSS, scripts and examples. A sibling checkout is not automatically the installed version.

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
