# Command line

The package ships a command line, `design`, with no dependencies beyond Node 24 or newer. Every command reads
the files the package ships: the catalog (`dist/catalog.json`), the renames (`dist/renames.json`), the CDN
manifest (`dist/cdn.json`), the theme function (`dist/theme.js`) and the design lint (`dist/lint.mjs`). The
command line holds no design knowledge of its own.

```sh
npx @uniformchicago/design <command> [options]
```

**Availability.** The package is not on npm yet ([ADR 0006](adr/0006-npm-with-trusted-publishing.md)), so
`npx @uniformchicago/design` resolves once a version is published. Until then, run it from the release
tarball or a Git install:

```sh
# from the tarball attached to a GitHub Release
npx --yes file:./uniformchicago-design-X.Y.Z.tgz --version

# from a project that installed the Git tag
npm install --save-exact github:UniformChicago/design#vX.Y.Z
node node_modules/@uniformchicago/design/cli/design.mjs --version

# from a checkout of this repository
node cli/design.mjs --version
```

**Checking the files you wrote.** The package is not on npm yet. Until the package is published to npm, run them as `node <path-to-kit>/cli/design.mjs lint <files>` and `node <path-to-kit>/cli/design.mjs doctor <files>` (`<path-to-kit>` is the kit's folder, for example `node_modules/@uniformchicago/design`). After it is published, `npx @uniformchicago/design lint <files>` and `npx @uniformchicago/design doctor <files>` do the same. `npx design` is not a published name.

## Exit codes

| Code | Meaning                                                                                                                                                |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 0    | Done. For `doctor`, no errors (warnings and notes may remain). For `migrate`, the dry run or write ran.                                                |
| 1    | Findings or a failed check: lint findings, doctor errors, a theme below the contrast policy, `init` conflicts, `migrate --check` with changes pending. |
| 2    | Usage error: unknown command or flag, missing argument, a path that does not exist, unreadable input, unsupported image format.                        |

## init

Starts a themed page, or adds the kit to an existing project.

```sh
npx @uniformchicago/design init [dir] [--html | --existing] [--local | --cdn]
                                [--theme <share link | share state | brand.json>] [--map]
                                [--assets <folder>] [--force]
```

| Flag         | Effect                                                                                                                                        |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `--html`     | Default. Writes `index.html`: a ready page with `design.css`, a strict Content-Security-Policy and, with `--map`, the map and list pattern.   |
| `--existing` | Writes no page. Copies the files the kit needs into the assets folder and prints the `<link>`/`<script>` lines and a policy that fits.        |
| `--local`    | Default. Copies the kit's files (and the fonts and licenses they need) into the assets folder.                                                |
| `--cdn`      | Links jsDelivr URLs with SRI hashes from `dist/cdn.json`. They resolve once the version is on npm.                                            |
| `--theme`    | Builds a brand with the theme function, writes `<name>.css` beside the kit files and sets `data-u-brand`. A failing theme writes nothing.     |
| `--map`      | Uses the `map-list` pattern: its markup, stylesheets, scripts, a boot module (`app.js`) and the CSP directives from its integration contract. |
| `--assets`   | The folder for the kit's files, relative to `dir`. Default `uniform`.                                                                         |
| `--force`    | Replaces files that exist and differ. Without it, `init` lists them and writes nothing.                                                       |
| `--astro`    | Not available yet; prints so and exits 2.                                                                                                     |

With `--cdn --map`, the MapLibre module and its worker are still copied locally: a module worker must come
from the page's own origin, and `dist/cdn.json` lists only the top-level stylesheets and scripts. The map page
needs HTTP (modules and workers do not load from `file:`); any static server works, for example
`python3 -m http.server -d site`.

```sh
npx @uniformchicago/design init site --theme 1.harbor.1b6a8a..c8402a..f
npx @uniformchicago/design init map --map
npx @uniformchicago/design init --existing --assets public/kit --cdn
```

A repeat run writes nothing when the files already match.

## add

Prints a component's or pattern's markup and what it needs, from the catalog.

```sh
npx @uniformchicago/design add --list
npx @uniformchicago/design add <id> [--write <file>] [--cdn] [--json] [--force]
```

The markup goes to standard output; the stylesheets, scripts, setup calls, requirements and (for patterns with
an integration contract) the modules, workers, start-up code and CSP go to standard error, so
`add dialog > dialog.html` captures only the markup. `--write` writes the markup to a file and prints the rest.
`--cdn` prints jsDelivr tags with SRI. `--json` prints the entry's dependencies, integration, requirements and
markup.

## theme

Makes a brand theme with `createTheme` from `dist/theme.js` and prints its report: whether every contrast
pair meets the policy, the failing pairs, the chart palette's color-vision check, every role the solver
moved, and the share state.

```sh
npx @uniformchicago/design theme <name> --primary <#hex> [--secondary <#hex>] [--tertiary <#hex>]
                                 [--neutral <#hex>] [--material frosted|glass|solid]
                                 [--out <file.css>] [--tokens <file.json>] [--brand <file.json>] [--json] [--force]
npx @uniformchicago/design theme [name] --from <share link | share state | brand.json>
npx @uniformchicago/design theme [name] --from-image <file.png>
```

- Without `--out`, the stylesheet goes to standard output and the report to standard error.
- `--tokens` writes the DTCG brand context; `--brand` writes the brand file (feed it back with `--from`).
- `--from` takes a share state (`1.harbor.1b6a8a..c8402a..f`), a link that carries one in its fragment or
  query, or a JSON file (a whole brand file or the simple `{ name, colors, material }` form). A name given
  before `--from` renames a simple input.
- `--from-image` decodes a PNG (every color type and bit depth, palettes with transparency, interlaced
  images) and uses its most common colors as primary, secondary and tertiary. JPEG, WebP and GIF are not
  decoded; convert the image to PNG or use the theme builder page, which reads any image the browser can.
- Exit 1 when the report fails (nothing is written); exit 2 on invalid input such as a malformed color or a
  shipped brand's name.

## doctor

A static scan of a project. It reads files and prints findings; it sends nothing anywhere.

```sh
npx @uniformchicago/design doctor [paths…] [--json] [--ignore <glob>]…
```

| Finding           | Severity | What it means                                                                                                                                                                                                                                                                                                                                                    |
| ----------------- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `old-name`        | error    | A pre-1.0 class, attribute, custom property, file path or package name that `migrate` would rewrite.                                                                                                                                                                                                                                                             |
| `removed`         | error    | A class removed in 1.0 with no replacement.                                                                                                                                                                                                                                                                                                                      |
| `review`          | warning  | An old name outside a recognized context, or a common attribute name not tied to the kit.                                                                                                                                                                                                                                                                        |
| `unknown-class`   | error    | A `u-*` class the catalog does not list.                                                                                                                                                                                                                                                                                                                         |
| `missing-include` | error    | A component or pattern in use whose stylesheet or script nothing in the project loads.                                                                                                                                                                                                                                                                           |
| `missing-setup`   | warning  | A setup call the catalog lists (for example `UniformInteractions.mount(document)`) never appears.                                                                                                                                                                                                                                                                |
| `map-provider`    | warning  | Map markup without a `UniformMapList.connect` call; a note names a custom provider's origins.                                                                                                                                                                                                                                                                    |
| `map-attribution` | error    | `attributionControl: false`, or a style that hides the attribution control.                                                                                                                                                                                                                                                                                      |
| `map-csp`         | error    | A Content-Security-Policy that blocks what the map needs (`connect-src`, `img-src`, `worker-src`), with CSP's fallback rules. A policy in an HTML page is checked only when that page carries the map; one in a `_headers` file or in server code applies to every page.                                                                                         |
| `duplicate-id`    | error    | An id used twice in one HTML file.                                                                                                                                                                                                                                                                                                                               |
| `package`         | error    | The kit's dependency pinned to a version older than this command line (for example a renamed key still on a 0.3.x Git tag). The fix is the exact `npm install --save-exact github:UniformChicago/design#vX.Y.Z` command.                                                                                                                                         |
| `kit-copy`        | warning  | A folder holding a pre-1.0 copy of the kit's files (for example one a sync step copies into `public/`). Copies of the kit are never scanned.                                                                                                                                                                                                                     |
| `look`            | warning  | A project that was on 0.3.x whose pages set neither `data-u-brand` nor `data-u-theme`. 1.0 starts in the neutral brand and follows the device's light or dark setting, so the pages will look different. To keep the 0.3.x look, put `data-u-brand="uniform"` (and `data-u-theme="dark"` for a dark page) on `<html>` and link `uniform.css` after `design.css`. |
| `skipped`         | note     | A file that was not scanned: binary, not valid UTF-8, or a link to outside the scanned folders.                                                                                                                                                                                                                                                                  |

Pass a folder or several files in one run (`doctor index.html main.js`). For each HTML file it scans, doctor
also reads the same-origin scripts the page loads with a relative `<script src>` (read-only; the kit's own
files and remote URLs are not followed), so a `UniformInteractions.mount(document)` call in `main.js` counts
for the page that loads it. A pattern is recognised by its defining attribute (`data-u-collection` for the
searchable collection), not by classes it shares with other entries such as `u-toolbar`.

The required map origins come from the `map-list` pattern's integration contract in the catalog. Each finding
has a file, a line and a fix hint. `--json` prints `{ version, findings, summary }`. Exit 1 when there are
errors.

## lint

The kit's design lint (`dist/lint.mjs`): unknown classes and tokens, inline styles, literal colors, button
types, field labels, glass placement and chart honesty.

```sh
npx @uniformchicago/design lint [files or folders…]
```

Folders are searched for HTML, CSS, Astro, Svelte, Vue, JSX and TSX files. Findings print as
`file:line [rule] message`; exit 1 when there are any. In this repository, `npm run lint:design -- <files>`
runs the same code.

## migrate

Upgrades a project from 0.3.x with `dist/renames.json`.

```sh
npx @uniformchicago/design migrate [paths…]            # dry run: prints a unified diff
npx @uniformchicago/design migrate [paths…] --write    # applies it, then runs doctor
npx @uniformchicago/design migrate --check             # exit 1 if anything would change
```

It rewrites a name only where it can be nothing else:

- **Classes** in `class="…"`, `class='…'`, `class={…}`, `:class`, `class:list`, `className=` and
  `className +=`, `className:`/`class:` object values, Svelte `class:` directives, `classList.add`,
  `remove`, `toggle`, `contains` and `replace`, `getElementsByClassName`, `setAttribute("class", …)`, selector
  strings passed to `querySelector`, `querySelectorAll`, `closest`, `matches`, `locator`, `$` and `$$`, and
  CSS selectors in stylesheets and `<style>` blocks. Markup in `html\`…\`` templates (lit, uhtml) and JSX is
  covered by the attribute forms.
- **Attributes** (`data-*`) in markup tags, `dataset.name`, `dataset["name"]`, `get`/`set`/`has`/`remove`/
  `toggleAttribute("…")` and `[data-…]` in selectors. A one-word attribute that is common outside the kit
  (`data-state`, `data-view`, `data-theme` …) is renamed only where the element shows it is the kit's: it has
  a `u-*` class or a `data-u-*` attribute, or it is `data-theme` set to `light` or `dark`. Elsewhere it is
  reported for review.
- **Custom properties**: `--u-*` names anywhere in CSS, scripts and markup. `--progress` (the slider's old
  property) is too common to rename and is reported where the file uses the slider.
- **The package name** `@uniform/design` → `@uniformchicago/design` in `package.json`, imports and paths. Lock
  files are skipped; run `npm install` afterwards to refresh them.
- **Renamed files**: `context-menu.css` → `widgets.css` and `vendor/maplibre/maplibre-gl.css` →
  `maplibre-gl.css`, only in references to the kit: a path through the package name, a `design/` folder, or a
  relative path into a folder that holds a copy of the kit. Your own files with those names keep them. When
  the file already loads the new name, the old reference is reported instead.
- **The dependency itself is not changed.** When `package.json` still points the kit at an older release (for
  example `github:UniformChicago/design#v0.3.x`), `migrate` prints the exact command to install this one, and
  `doctor` reports it as an error.

A renamed class that is now several classes (`u-gallery-modal-close` is
`u-icon-button u-icon-button--overlay u-viewer__close`) is written out in full: space-separated in a class
list, compounded in a selector (`.u-icon-button.u-icon-button--overlay.u-viewer__close`), and without
repeating a class the element already has. `classList.add`, `remove`, `toggle`, `contains`, `replace` and a
Svelte `class:` directive take one class at a time, so those are reported for you to split. A viewer's previous
and next buttons keep `u-viewer__nav`, which brings the icon button with it; only `u-viewer__nav--prev` and
`--next` are added.

Removed classes are reported, never deleted. A class that became an attribute (`u-check--done` →
`data-u-state="done"`) moves in markup with a static class list and is reported elsewhere. The rewrite keeps
every line where it was, and a second run changes nothing.

### What migrate does not cover

Renames in `dist/renames.json` are mechanical. These are reported with file and line (by `migrate` and by
`doctor`, in scripts and markup) but never rewritten, because the replacement is not a drop-in:

- **Removed events.** `uniform:complete` is now `uniform:submit` and `uniform:complete-error` is
  `uniform:submit-error` (`removedEvents`). The listener's `detail` differs, so read the new events in
  [the validation contract](validation.md).
- **Moved globals.** `UniformMapLibre.clusterPoints` is now `UniformMapList.grammar.clusterPoints`
  (`movedGlobals`); load `map-list.js` first.
- **Removed strings.** `stepper.busy` and `stepper.error` no longer exist (`removedStrings`); delete them from
  string overrides.

Also outside its reach, because no rename can express them:

- Removed classes (`removedClasses`) and the markup that used them, such as the bar and donut charts.
- Behavior changes with no name change: the type scale, focus rings, theme resolution, the default brand, and
  the phone selection sheet making the rest of the page `inert`.
- Brand stylesheets generated by an older `scripts/brand.mjs`: regenerate them.
- Class names assembled at run time (`"u-" + name`), values read from a server or a CMS, and files that are
  minified, generated, binary or not UTF-8.
- Selectors and attributes in a language `migrate` does not parse; an old name found there is reported by
  `doctor` as a name to check by hand.
- The dependency version in `package.json` (it prints the install command instead).

`migrate` skips `node_modules`, `dist`, `.git` and other hidden folders, binary files, files that are not valid
UTF-8, minified files, lock files and folders that hold a copy of the kit's files. It follows a symbolic link
only when the target stays inside the folders you named, and visits each real file once, so a link never
leads it outside the project or round a loop. Line endings, a byte-order mark and file permissions are kept. `--ignore <glob>` (repeatable) skips more. A glob
without a slash matches any path segment (`--ignore legacy`, `--ignore "*.generated.ts"`). After `--write` it
runs doctor and prints what is left.

**The look changes.** 1.0 starts in the neutral brand and follows the device's light or dark setting. When a
project that was on 0.3.x sets neither `data-u-brand` nor `data-u-theme` on its pages, `migrate` and `doctor`
say so once: to keep the 0.3.x look, put `data-u-brand="uniform"` (and `data-u-theme="dark"` for a dark page)
on `<html>` and link `uniform.css` after `design.css`.

## mcp

Runs the kit's MCP server on standard input and output, when the build includes it (`mcp/server.mjs`).
Otherwise it prints that the server is not in this build and exits 2.

## help

`help` lists the commands, `help <command>` (or `<command> --help`) prints one command's usage, and
`--version` prints the package version. An unknown command prints the help and exits 2.
