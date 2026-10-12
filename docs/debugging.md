# Debugging

Two things keep a page working when something goes wrong, and one tells you what to fix.

- **Error isolation** is always on. A handler that throws or a promise that rejects in one component is caught, reported once, and never reaches the page or the other components.
- **Debug mode** is opt-in. It reads the page for setup problems and names them in the console.

## Error isolation

Every behavior script (`interactions.js`, `context-menu.js`, `calculator.js`, `map-list.js`, `map.js`, `maplibre.js`) wraps its event handlers, timers, observers and per-element setup in one small guard. The guard has one source, `interactions/guard.js`, which the build places into each script, so every shipped file works on its own. When something inside throws:

1. The failure is reported once per component and error type (shared by all the scripts on the page) with `console.error("Uniform: <component> failed", error)`. The component is the script's area, for example `interactions`, `stepper`, `context-menu`, `calculator`, `map-list` or `map`.
2. It is recorded as `{ component, error }` in the global array `UniformErrors`, so a page can forward it to its own error reporting.
3. The component is left in its script-free state where possible: a stepper whose setup failed removes its listeners, shows every step again and never gets `data-u-ready`; a calculator that fails to connect keeps its static figures; a context menu or dialog trigger that failed stays hidden.
4. The other components, and the page, carry on.

Nothing the kit hides is hidden before `data-u-ready` is set, and a script sets it only as the last step of a setup that succeeded, so a failed setup shows the page as it works without scripts.

A map that cannot start (the worker or provider is blocked, the map library fails to load, the provider times out) is reported as `Uniform: map failed`, the map area shows its error state with a retry button, and the list, filters and details keep working. `UniformMapList.connect()` still throws to the code that called it, so your own handling sees the failure too.

The public functions you call (`mount`, `connect`, `draw`) keep throwing for invalid input such as an unknown field name; the guard covers what the kit runs on its own.

## Debug mode

Add `data-u-debug` to `<html>`, or `?u-debug` to the page URL:

```html
<html lang="en" data-u-debug></html>
```

The first kit script that runs then imports `debug.js` from the folder it was loaded from, by dynamic import (no `eval`, no inline script, nothing third-party). Without the flag `debug.js` is never requested. The scripts must be loaded with classic `<script src>` tags so they know their own URL; a script loaded as a module does not start debug mode.

Debug mode scans once when the page has loaded. Mount your components first, or call `UniformDebug.scan()` again after a late mount; it returns the problems as data:

```js
const problems = await UniformDebug.scan(); // [{ kind: "markup", items: ["..."] }, ...]
```

### What it reports

One collapsed console group per kind of problem, with the items and a one-line fix. Every line starts with `Uniform:`.

| Group                                     | It means                                                                                                                                                                                             |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A kit component failed                    | The guard caught a failure; the component name and the error's name are listed.                                                                                                                      |
| The kit stylesheet is missing             | No kit tokens on `<html>`, or kit classes the page uses that no loaded stylesheet styles (a script loaded without its stylesheet).                                                                   |
| Required markup is missing                | A stepper, collection, map list, calculator, dialog trigger, context menu or file field without the elements its script looks for.                                                                   |
| A behavior is not mounted                 | Markup that needs a script that is not loaded or has not mounted it (a stepper without `data-u-ready`, a context menu trigger without `aria-haspopup`).                                              |
| A script is missing its dependency        | For example the calculator without `format.js`.                                                                                                                                                      |
| Map list records use their own attributes | Cards carry `data-*` attributes of their own and none of the default record fields: pass `mount(root, { fields })`.                                                                                  |
| Strings are missing for the page language | A language registered with `UniformStrings.add()` lacks keys, has keys no script uses, or the page has other languages registered and this one has none (`UniformStrings.audit()` is the same data). |
| Duplicate ids the kit relies on           | An id a dialog trigger, context menu, file field or calculator finds its target by is used more than once.                                                                                           |
| `data-u-scroll-lock` is not on a dialog   | Only a modal dialog (or the map selection sheet) locks scrolling.                                                                                                                                    |
| Pre-1.0 names are still in use            | Classes, attributes and custom properties that changed for 1.0 and are still in the DOM or in a stylesheet, each with its new name. This is the runtime half of the `renames.json` scan.             |
| A check was skipped                       | Something could not be checked (a cross-origin stylesheet cannot be read). The page is not wrong.                                                                                                    |

The stylesheet `compat.css`, which declares the old names on purpose, is not counted in the pre-1.0 scan.

### What is and is not logged

- **The always-on guard's `console.error` includes the error object**, so its message and stack appear in the console, and the error is kept in `UniformErrors`. If an error message could contain data from your page, do not forward `UniformErrors` entries unredacted.
- **Kit errors no longer reach `window.onerror` or `unhandledrejection`.** The guard catches them. If you forward those events to error reporting, forward `UniformErrors` too.
- **Ids the kit relies on are logged** by debug mode (the duplicate-id check names them). Do not put data in ids those elements use, such as a record number in a dialog or menu id.
- **`debug.js` itself never logs error messages, field or form values, text from the page or URLs.**

### It never logs data

Debug mode reports setup, not content. Items are class names, attribute names, ids the kit relies on, string keys, component names and counts. It never prints record contents, form values, text from the page, error messages, or any URL (the page URL, which may carry a query string, is read only to look for the flag). Its words are English and for developers; they are not part of the user-facing string catalog.

### Reading the output

1. Open the console and expand the groups. The title says what kind of problem it is and how many items; each item names the element or key; the last line of the group is the fix.
2. Start with "A kit component failed", then stylesheet and markup problems; they cause most of the others.
3. The first `console.error` for a failure, above the group, carries the error and its stack. Debug mode adds only the component and the error's name.
4. After you fix something, reload; or mount again and run `UniformDebug.scan()`.

### Loading and integrity

`debug.js` is loaded by `import()`, which cannot carry a Subresource Integrity hash. From a CDN it is therefore unchecked code. Self-host it, or do not enable debug mode in production.

### Content Security Policy

Debug mode needs only what the kit already needs: `script-src 'self'` covers the dynamic import. It makes no request other than `debug.js`; the list of old names is inside the file.
