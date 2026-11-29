# Distribution

Six ways to get the kit, from the whole package to a single file. Which of them work today is stated in
each section; the decision behind the npm path is [ADR 0006](adr/0006-npm-with-trusted-publishing.md).

| Path                                    | Use it when                                     | Available now                      |
| --------------------------------------- | ----------------------------------------------- | ---------------------------------- |
| [npm](#npm)                             | you build with a bundler or a Node toolchain    | not yet; install from the Git tag  |
| [GitHub Release](#github-release)       | you want a zip or a tarball you can verify      | yes, for each `v*` tag             |
| [jsDelivr](#jsdelivr-and-sri)           | you link files from a page without a build step | not yet; it serves the npm package |
| [Self-hosted fonts](#self-hosted-fonts) | you own the fonts and the CSS                   | yes                                |
| [Tokens only](tokens-only.md)           | you want the values, not the components         | yes                                |
| [Embed](embed.md)                       | the host is Webflow, Squarespace or WordPress   | yes                                |

## npm

The package name is `@uniformchicago/design`. Publishing to npm with trusted publishing and provenance is
decided in ADR 0006 and is not yet available, so `npm install @uniformchicago/design` does not resolve yet.
Install from the Git tag:

```sh
npm install --save-exact github:UniformChicago/design#vX.Y.Z
```

The package has no runtime dependencies and declares Node 24 or newer. Its `exports` map exposes the
stylesheets (`design.css`, `tokens.css`, `vars.css`, `uniform.css`), `tokens`, `waves`, `interactions`,
`agent-api`, `catalog.json`, `manifest.json` and, through `"./*"`, every file under `dist/`.

The tarball that will be published is the one `scripts/pack.mjs` builds (see below). It is packed once,
installed into an empty project and exercised there before anything is published.

## GitHub Release

Each `v*` tag becomes a GitHub Release with three files:

- `uniformchicago-design-X.Y.Z.tgz`, the npm tarball;
- `uniformchicago-design-X.Y.Z.zip`, the same files in a zip, under one top-level folder;
- `SHA256SUMS`, the SHA-256 of the tarball and the zip.

A build-provenance attestation covers the tarball and the zip. It records which commit and workflow
produced them.

### Verify a download

Put the files in one directory, then check the checksums and the attestation:

```sh
sha256sum --check SHA256SUMS            # on macOS: shasum -a 256 --check SHA256SUMS
gh attestation verify uniformchicago-design-X.Y.Z.tgz -R UniformChicago/design
gh attestation verify uniformchicago-design-X.Y.Z.zip -R UniformChicago/design
```

`SHA256SUMS` detects a damaged or swapped file. The attestation ties the file to this repository's release
workflow. Checking both is stronger than checking one: a checksum file downloaded from the same place as
the archive proves nothing about where either came from.

The unpacked files also carry `dist/manifest.json`, which lists every generated file with its SHA-256.

### How the release is built

`node scripts/pack.mjs [--out <dir>] [--frozen]` runs the whole path locally, and the release workflow
runs the same script.

1. `npm pack` runs once. That tarball is the release artifact.
2. The zip is built from the files inside that tarball. Entries are sorted, timestamps are fixed and no
   extra fields are written, so the same files give the same bytes.
3. Before anything is written, the script checks the tarball:
   - only `package.json`, `README.md`, `LICENSE`, `LICENSE-BRAND`, `NOTICE`, `dist/`, the command line
     (`cli/`), `mcp/` (the kit's MCP server), `skills/` (the `uniform-design` Agent Skill) and
     `.claude-plugin/` (the Claude Code plugin) are present, and no
     test, fixture, locale, worktree, documentation or agent-instruction path appears anywhere;
   - every file named by `package.json` `exports` is in the tarball, and every `*` pattern matches a file;
   - `dist/manifest.json` lists exactly the files under `dist/`, with matching hashes;
   - the tarball installs with `npm install` into an empty project, offline, and every `exports` entry
     resolves and imports from there;
   - the zip holds exactly the tarball's files, byte for byte.
4. `SHA256SUMS` is written for the tarball and the zip.

Run twice on the same commit, it produces identical files. When the output directory already holds
identical files they are left untouched; `--frozen` fails if an existing file differs. The zip depends on
the zlib version of the Node that builds it, so compare hashes between runs on the same Node.

The release workflow creates the Release on the first run for a tag. A re-run edits the notes and replaces
the assets in place. The workflow does not publish to npm.

## jsDelivr and SRI

jsDelivr serves published npm packages, so its URLs resolve once a version is on npm. Until then they do not.
The URL pattern for a published version is:

```text
https://cdn.jsdelivr.net/npm/@uniformchicago/design@X.Y.Z/dist/<file>
```

Always pin the exact version. `dist/cdn.json` lists a URL, a Subresource Integrity hash (`sha384`) and a
ready-to-paste tag for every public stylesheet and script of the version it ships with, for example:

```html
<link
  rel="stylesheet"
  href="https://cdn.jsdelivr.net/npm/@uniformchicago/design@X.Y.Z/dist/design.css"
  integrity="sha384-…"
  crossorigin="anonymous"
/>
```

Copy the exact tag, with its hash, from `dist/cdn.json`; the build regenerates it and fails when it is
stale. Notes:

- `crossorigin="anonymous"` is required for the integrity check on a cross-origin file.
- The hash covers the file you link, not the files it loads. `design.css` loads fonts by relative path from
  the same folder, so they resolve on the CDN without further setup. `maplibre-gl.css` and `leaflet.css` import further files that SRI does not cover; self-host those.
- `cdn.json` lists top-level files and the behavior files in `behaviors/` (`vendor/`, `gallery/`, `waves/` and
  `lint.mjs` are not public API).

### Behaviors: the core and only the parts a page uses

The optional behaviors ship two ways, built from the same sources and behaving the same:

- `interactions.js`: every behavior in one file. Convenient, and the right choice for a page that uses most of
  them.
- `behaviors/core.js` plus one `behaviors/<part>.js` per behavior (`dialog`, `table`, `combobox`, `validation`
  and so on): the core is about 1.4 KB gzip, and a page pays only for the parts it uses.

Each catalog entry's `dependencies` names the exact files it needs, for example the table's
`behaviors/core.js (only for sorting)` and `behaviors/table.js (only for sorting)`; `npx @uniformchicago/design
add <id> --cdn` prints them as tags with their hashes. Load the core first and the parts after it, in any
order, each with its own hash from `cdn.json`:

```html
<script
  src="https://cdn.jsdelivr.net/npm/@uniformchicago/design@X.Y.Z/dist/behaviors/core.js"
  integrity="sha384-…"
  crossorigin="anonymous"
  defer
></script>
<script
  src="https://cdn.jsdelivr.net/npm/@uniformchicago/design@X.Y.Z/dist/behaviors/dialog.js"
  integrity="sha384-…"
  crossorigin="anonymous"
  defer
></script>
```

- They are classic scripts with no inline code, so they run under `script-src` with the CDN origin and no
  `'unsafe-inline'`. There are no ES-module copies: a module page loads the same files with `<script>` tags.
- `UniformInteractions.mount()` can run before or after a part arrives. A part loaded after `mount()` sets up
  at once in every scope that is mounted and not disposed, so a part can be loaded lazily.
- A part loaded without the core reports one error, `Uniform: <part> failed` (in `console.error` and
  `UniformErrors`), and does nothing.
- Use one shape per page: `interactions.js` already holds every part, and a part file loaded beside it reports
  the missing core.
- With `?u-debug`, the core loads `debug.js` from the folder above `behaviors/`, as `interactions.js` does from
  its own.
- `npx @uniformchicago/design init` writes the core and the parts its page needs, and switches to
  `interactions.js` when those parts weigh as much as the all-in file. `doctor` accepts either shape.
- A content security policy must allow `https://cdn.jsdelivr.net` in `style-src`, `script-src` and
  `font-src` as needed. SRI does not replace a policy.
- jsDelivr's cache is outside this repository. To avoid the dependency, self-host.

## Self-hosted fonts

The kit ships Public Sans (400, 600 and 700, upright and italic) and IBM Plex Mono (500) as Latin-subset
WOFF2 files under `dist/fonts/`, with their OFL licenses beside them. `design.css` and `tokens.css` already
load them. If you use `vars.css` (variables only), add the faces yourself with `dist/fonts.css`, or paste
the snippet below.

The files are one Latin subset each, so the kit declares no `unicode-range`; characters outside the subset
fall back to the next family in `--u-font-sans`. The snippet starts with the metric-matched local fallback
faces (`size-adjust` plus the vertical overrides, generated from measured metrics in `tokens/system.json`),
which keep text from moving when the web font arrives. The web faces use `font-display: swap`.

Keep the `fonts/` folder next to the stylesheet, or change the `url()` prefix to where you put the files.

<!-- fonts.css:start -->

```css
@font-face {
  font-family: "Public Sans Fallback Android";
  font-weight: 400;
  font-style: normal;
  src: local("Roboto"), local("Roboto-Regular");
  size-adjust: 105.12%;
  ascent-override: 90.37%;
  descent-override: 21.4%;
  line-gap-override: 0%;
}
@font-face {
  font-family: "Public Sans Fallback Android";
  font-weight: 600 700;
  font-style: normal;
  src: local("Roboto Bold"), local("Roboto-Bold");
  size-adjust: 104.89%;
  ascent-override: 90.57%;
  descent-override: 21.45%;
  line-gap-override: 0%;
}
@font-face {
  font-family: "Public Sans Fallback";
  font-weight: 400;
  font-style: normal;
  src: local("Arial"), local("ArialMT");
  size-adjust: 105.59%;
  ascent-override: 89.97%;
  descent-override: 21.31%;
  line-gap-override: 0%;
}
@font-face {
  font-family: "Public Sans Fallback";
  font-weight: 600 700;
  font-style: normal;
  src: local("Arial Bold"), local("Arial-BoldMT");
  size-adjust: 98.74%;
  ascent-override: 96.21%;
  descent-override: 22.79%;
  line-gap-override: 0%;
}
@font-face {
  font-family: "IBM Plex Mono Fallback";
  font-weight: 500;
  font-style: normal;
  src: local("Menlo"), local("Menlo-Regular"), local("Courier New"), local("CourierNewPSMT");
  size-adjust: 100%;
  ascent-override: 102.5%;
  descent-override: 27.5%;
  line-gap-override: 0%;
}
@font-face {
  font-family: "Public Sans";
  font-weight: 400;
  font-style: normal;
  font-display: swap;
  src: url(fonts/public-sans-latin-400-normal.woff2) format("woff2");
}
@font-face {
  font-family: "Public Sans";
  font-weight: 400;
  font-style: italic;
  font-display: swap;
  src: url(fonts/public-sans-latin-400-italic.woff2) format("woff2");
}
@font-face {
  font-family: "Public Sans";
  font-weight: 600;
  font-style: normal;
  font-display: swap;
  src: url(fonts/public-sans-latin-600-normal.woff2) format("woff2");
}
@font-face {
  font-family: "Public Sans";
  font-weight: 600;
  font-style: italic;
  font-display: swap;
  src: url(fonts/public-sans-latin-600-italic.woff2) format("woff2");
}
@font-face {
  font-family: "Public Sans";
  font-weight: 700;
  font-style: normal;
  font-display: swap;
  src: url(fonts/public-sans-latin-700-normal.woff2) format("woff2");
}
@font-face {
  font-family: "Public Sans";
  font-weight: 700;
  font-style: italic;
  font-display: swap;
  src: url(fonts/public-sans-latin-700-italic.woff2) format("woff2");
}
@font-face {
  font-family: "IBM Plex Mono";
  font-weight: 500;
  font-style: normal;
  font-display: swap;
  src: url(fonts/ibm-plex-mono-latin-500-normal.woff2) format("woff2");
}
```

<!-- fonts.css:end -->

Preload the one face most pages need, Public Sans 400 upright, from the same place you serve the files:

```html
<link
  rel="preload"
  href="/design/fonts/public-sans-latin-400-normal.woff2"
  as="font"
  type="font/woff2"
  crossorigin
/>
```

`crossorigin` is required on a font preload even for the same origin. Preload no more than that: each
preload competes with the stylesheet for bandwidth.
