<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="dist/svg/uniform-wordmark-on-dark.svg" />
    <img src="brand/svg/uniform-wordmark-color.svg" alt="Uniform" width="280" />
  </picture>
</p>

<p align="center">
  <a href="https://github.com/UniformChicago/design/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/UniformChicago/design/actions/workflows/ci.yml/badge.svg?branch=main" /></a>
  <a href="https://github.com/UniformChicago/design/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/UniformChicago/design?sort=semver" /></a>
  <a href="https://design.uniformrealestate.com/"><img alt="Docs" src="https://img.shields.io/badge/docs-design.uniformrealestate.com-1f5f7a" /></a>
  <a href="LICENSE"><img alt="License: Apache-2.0 (code)" src="https://img.shields.io/badge/code-Apache--2.0-5e6e79" /></a>
  <a href="#quality-and-accessibility"><img alt="Automated checks: axe and keyboard tests" src="https://img.shields.io/badge/automated_checks-axe_%2B_keyboard-5e6e79" /></a>
</p>

## A shared visual foundation for real estate software

**Consistent interfaces, from the first public page to the last transaction document.**

Uniform Design brings brand tokens, CSS components, and self-hosted typography into one small, versioned package. It also includes experimental features like the Atmosphere wave. Use the same foundation in a website, an application, or an HTML document destined for PDF.

[Docs](https://design.uniformrealestate.com/) · [Get started](#get-started) · [Components](#components) · [Tokens and assets](#tokens-and-assets) · [Contribute](#contribute) · [Licensing](#licensing)

## Built to travel

- **HTML first.** Plain `u-*` CSS classes. No framework or component JavaScript required.
- **Shared brand values.** Tokens generate CSS variables, TypeScript constants, and Python constants.
- **Two themes.** The page follows the device's light or dark setting; set `data-u-theme="light"` or `"dark"` to force a mode for an element and everything inside it.
- **Self-hosted assets.** Fonts, logos, styles, and optional animation ship together. Ordinary components require no runtime CDN requests; the optional map requests its configured tile provider.
- **CSP-conscious.** External CSS, with no inline styles or `data:` assets required for components.
- **Small dependency surface.** No runtime package dependencies; a Node build produces committed assets and a SHA-256 manifest.

### Status and scope

**Early foundation · v0.3.3.** This preview supplies visual primitives, application components, agent contracts and editable workflow starters. It is not yet a complete application UI framework, and no accessibility conformance is claimed. Pin a release and test it in your application before upgrading.

The direction is a shared foundation for more real estate experiences. Today, routing, authentication, data handling, interactive widget behavior, and regulatory requirements belong to the consuming application. Preview additions include native dialogs and optional frontend interactions. Custom comboboxes, date pickers and application backends are outside the current scope.

## Get started

### Quick start with the command line

The package ships a command line with no dependencies (Node 24 or newer). It writes a themed page, prints any
component's markup, makes brand themes, checks a project and migrates from 0.3.x. See [docs/cli.md](https://github.com/UniformChicago/design/blob/main/docs/cli.md).

```sh
# npx @uniformchicago/design resolves once a version is published to npm; until then see below.
npx @uniformchicago/design init site --theme 1.harbor.1b6a8a..c8402a..f   # a themed page
npx @uniformchicago/design init map --map                                # the map and list pattern
npx @uniformchicago/design add dialog                                    # markup and what it needs
npx @uniformchicago/design theme harbor --primary "#1b6a8a" --out harbor.css
npx @uniformchicago/design doctor                                        # scan a project
npx @uniformchicago/design migrate                                       # dry-run upgrade from 0.3.x
```

The package is not on npm yet, so `npx @uniformchicago/design` resolves once a version is published. Until
then, run the same commands from a release tarball (`npx --yes file:./uniformchicago-design-X.Y.Z.tgz init site`)
or, after installing the Git tag below, as `npx design init site`.

### 1. Install a pinned release

```sh
npm install --save-exact github:UniformChicago/design#v0.3.3
```

The package name is `@uniformchicago/design`. Publishing to npm with provenance is decided in [ADR 0006](https://github.com/UniformChicago/design/blob/main/docs/adr/0006-npm-with-trusted-publishing.md) and is not yet available; install from the Git tag. Each tag has a [GitHub Release](https://github.com/UniformChicago/design/releases) with the tarball, a zip, `SHA256SUMS` and a signed provenance attestation. The package declares Node 24 or newer; repository development uses the version in [`.nvmrc`](https://github.com/UniformChicago/design/blob/main/.nvmrc).

Other ways in: [distribution](https://github.com/UniformChicago/design/blob/main/docs/distribution.md) (GitHub Release and how to verify it, jsDelivr with SRI hashes, self-hosted fonts), [tokens only](https://github.com/UniformChicago/design/blob/main/docs/tokens-only.md) (variables, JS and DTCG values without components) and [embed](https://github.com/UniformChicago/design/blob/main/docs/embed.md) (`design.embed.css` in Webflow, Squarespace and WordPress). When something does not work, see [debugging](https://github.com/UniformChicago/design/blob/main/docs/debugging.md): how the kit isolates failures and how `data-u-debug` reports setup problems.

### 2. Serve the assets

Copy the **contents** of `node_modules/@uniformchicago/design/dist/` into your application's static directory. For an application serving `public/` at its root:

```sh
mkdir -p public/design
cp -R node_modules/@uniformchicago/design/dist/. public/design/
```

Keep the directory structure intact: CSS references fonts through relative paths. Link the stylesheet:

```html
<link rel="stylesheet" href="/design/design.css" />
```

Optional calculator, slider and fullscreen photo-viewer styles live in `widgets.css`; load it after `design.css`. Mount `dist/interactions.js` (or `dist/behaviors/core.js` with `dist/behaviors/slider.js`) to keep slider fills synchronized. The bundled photos under `gallery/img/` are Google Gemini AI-generated samples of fictional properties, not real listings. Keep their sample labels or supply verified listing photos. Agent examples assume the documented `/design/` asset mount; adjust URLs when using a different mount.

Before using payment estimates in brokerage marketing, have an attorney review the required advertising and lending disclosures. The calculator is a demonstration, not an offer of credit.

### Upgrading from 0.3.x

1.0.0 renames public classes, attributes and custom properties once, so they can freeze. The CHANGELOG's [Upgrading from 0.3.x](https://github.com/UniformChicago/design/blob/main/CHANGELOG.md#upgrading-from-03x) block lists what changed and what to do about each change; `dist/renames.json` maps every old name to its new one, `npx @uniformchicago/design migrate` applies it (from a release tarball until the npm publish; see [docs/cli.md](https://github.com/UniformChicago/design/blob/main/docs/cli.md)) (a dry-run diff first, `--write` to apply, then a doctor report of what is left), and the opt-in `dist/compat.css` keeps old class, attribute and custom-property names styled while you migrate. Until 1.0.0 is released, 0.3.x remains supported ([SECURITY.md](https://github.com/UniformChicago/design/blob/main/SECURITY.md)).

### 3. Compose with semantic HTML

```html
<body class="u-root">
  <main class="u-panel">
    <h1 class="u-title">Your workspace<span class="u-dot" aria-hidden="true"></span></h1>
    <p class="u-lede">A clear place to begin.</p>
    <a class="u-button" href="/records">View records</a>
  </main>
</body>
```

The page follows the visitor's light or dark setting. Set `data-u-theme="light"` or `"dark"` on any element to fix the mode for that subtree (apps usually set dark on `<html>`), `data-u-contrast="more"` for the higher-contrast roles, and `data-u-brand="uniform"` with `uniform.css` for the Uniform brand theme; the default theme is neutral. To make a brand of your own, use the [theme builder](https://design.uniformrealestate.com/theme/) or see [docs/theming.md](https://github.com/UniformChicago/design/blob/main/docs/theming.md). Variables are defined on the root and on `.u-root`; `color-scheme` is set only on `.u-root` and themed elements. For pages the kit does not own, use `design.embed.css`.

Use native elements for their behavior: anchors for navigation, buttons for actions, and labels associated with form controls. CSS supplies presentation; your markup and application supply semantics and behavior.

## Components

| Need                         | Classes                                                                                                                            |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Typography                   | `u-title`, `u-heading`, `u-eyebrow`, `u-lede`, `u-meta`, `u-code`                                                                  |
| Surfaces and messages        | `u-panel`, `u-panel--accent`, `u-callout`, `u-callout--danger`, `u-empty`, `u-empty--failure`                                      |
| Actions                      | `u-button`, `u-button--quiet`                                                                                                      |
| Forms                        | `u-field`, `u-select`, `u-hint`                                                                                                    |
| Structured information       | `u-facts`, `u-facts--stacked`, `u-table` (scrolls on narrow screens: give the wrapper `tabindex="0" role="region" aria-label="…"`) |
| Status and progress          | `u-tag`, `u-tag--ok`, `u-tag--warn`, `u-check`, `u-progress`                                                                       |
| Navigation and accessibility | `u-nav`, `u-skip`, `u-sr`                                                                                                          |
| Brand details                | `u-dot`, `u-atmosphere`                                                                                                            |

[Playground](https://design.uniformrealestate.com/playground/) offers starter patterns, state and heading controls, light/dark previews, a mobile-width preview, and editable HTML with copy/reset actions. Drafts survive switching patterns within the current page; reloading clears them. State and heading controls regenerate the current pattern.

For a local preview, run `npm run build`, `node build/site.mjs`, and `node scripts/serve.mjs 4401 ../_site/`, then open `http://127.0.0.1:4401/playground/`. The built site keeps `/gallery/` as a redirect to the Playground.

For a labeled field with help text:

```html
<div class="u-field">
  <label for="record-title">Record title</label>
  <input id="record-title" name="title" type="text" aria-describedby="title-hint" />
  <span class="u-hint" id="title-hint">Use a short, descriptive title.</span>
</div>
```

Provide application-specific validation, error announcements, loading states, and disabled behavior. The kit does not yet define a complete state system for every control.

## Tokens and assets

| Entry                               | Use                                                                                 |
| ----------------------------------- | ----------------------------------------------------------------------------------- |
| `@uniformchicago/design/design.css` | Tokens, font faces, and components together                                         |
| `@uniformchicago/design/tokens.css` | Brand variables and font faces                                                      |
| `@uniformchicago/design/vars.css`   | Brand variables only, for applications managing their own fonts                     |
| `dist/tokens.js` + `.d.ts`          | `import { tokens } from "@uniformchicago/design/tokens"`: plain JS with exact types |
| `dist/tokens.py`                    | Constants for Python consumers                                                      |
| `@uniformchicago/design/waves`      | Contour math, SVG generation, and browser animation                                 |
| `dist/svg/`, `dist/fonts/`          | Brand marks and self-hosted fonts; separate licenses apply                          |
| `dist/manifest.json`                | SHA-256 hashes for generated files                                                  |

The package maps `"./*"` to `dist/*`, so every file in `dist/` can be imported by path. Only these paths are public API and follow semantic versioning; anything else in `dist/` (`vendor/`, `gallery/`, `lint.mjs`, `waves/`) can change in any release.

| Paths                                                                                                                                                                                                     | What they are                                                |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| `design.css`, `core.css`, `app.css`, `site.css`, `widgets.css`, `map.css`, `design.embed.css`, `tokens.css`, `vars.css`, `uniform.css`, `maplibre-gl.css`, `leaflet.css`                                  | Stylesheets, and `<brand>.css` for each brand                |
| `interactions.js` (or `behaviors/core.js` and `behaviors/<part>.js`), `context-menu.js`, `strings.js`, `format.js`, `calculator.js`, `charts.js`, `map-list.js`, `map.js`, `maplibre.js`, `atmosphere.js` | Optional browser scripts                                     |
| `tokens.js`, `tokens.d.ts`, `tokens.py`, `tokens/*.json`, `waves.js`, `waves.d.ts`, `agent-api.mjs`                                                                                                       | Values and modules for code (`tokens/*.json` are DTCG files) |
| `catalog.json`, `agent-contract.md`, `patterns/*.html`, `renames.json`, `manifest.json`                                                                                                                   | Contracts, examples and the rename map                       |
| `svg/*`, `fonts/*`                                                                                                                                                                                        | Brand marks (separate license) and self-hosted fonts         |
| `compat.css`                                                                                                                                                                                              | Opt-in aliases for 0.3.x names; transitional, removed in 2.0 |

For your own components, use semantic variables from `design.css`, plus spacing and radius tokens:

```css
.record-card {
  background: var(--u-color-surface-raised);
  color: var(--u-color-on-surface);
  padding: var(--u-space-5);
  border-radius: var(--u-radius-lg);
}
```

Python and other non-Node projects can obtain `dist/` from a pinned Git tag. Verify downloaded files against its manifest. The manifest detects mismatched files; establish trust in the release separately. Preserve the accompanying code, brand, and font license files when redistributing assets.

## Labs: Atmosphere

The optional wave effect shares one implementation between animated canvas and static SVG output. For a server-rendered page:

```html
<canvas id="atmosphere" class="u-atmosphere" aria-hidden="true"></canvas>
<script type="module" src="/design/atmosphere.js"></script>
```

For application-controlled mounting:

```js
import { mountAtmosphere } from "@uniformchicago/design/waves";

const dispose = mountAtmosphere(document.querySelector("#atmosphere"));
// Call dispose() when the owning view unmounts.
```

The canvas uses viewport dimensions. Animation pauses for reduced-motion preferences and hidden documents; cleanup removes listeners and its animation frame. Keep decorative canvas hidden from assistive technology and check its stacking order in your layout.

`contours(width, height, time, options)` returns polylines; `contoursSvg(width, height, options)` returns SVG text. See [the API types](https://github.com/UniformChicago/design/blob/main/atmosphere/waves.d.ts). These helpers validate dimensions, step values, strand counts and hexadecimal color values. Do not pass user-controlled strings into SVG generation or insert untrusted SVG into a page.

## Quality and accessibility

[CI](https://github.com/UniformChicago/design/blob/main/.github/workflows/ci.yml) runs three jobs.

- **check** runs `npm audit --audit-level=high` and `npm run check`: formatting, exact agreement between sources and committed `dist/`, the public-name, injection-sink, CSS and type lints, the token contrast matrix for every brand, mode and contrast level, the brand-asset allowlist with a limited credential-pattern scan, brand SVG colors, the Atmosphere input guards, docs-versus-package agreement, unit tests and gzip budgets.
- **a11y** runs `npm run test:a11y`: every Playwright spec on Chromium (desktop and Android), WebKit (desktop and iPhone) and Firefox, plus a script-off project. The specs run automated axe checks (rule sets for WCAG 2.0 to 2.2 A and AA, plus axe best practices), keyboard, focus, target-size, theme, locale and no-JavaScript checks on the gallery, the patterns and the docs site.
- **zizmor** lints the GitHub Actions workflows for security problems.

[The release workflow](https://github.com/UniformChicago/design/blob/main/.github/workflows/release.yml) is separate: it runs on tags only.

That is the whole of what is verified. Automated checks find only a subset of accessibility problems. No component has a recorded screen-reader pass yet. The checks also do not cover every rendered component state or browser. Test actual pages in both themes, including focus, errors, zoom, and reduced motion, and with the assistive technology your users rely on. Verify CSP compatibility against the consuming application's policy.

## Contribute

Read [AGENTS.md](https://github.com/UniformChicago/design/blob/main/AGENTS.md) for repository rules. Keep changes focused on reusable design assets and behavior, with placeholder data in examples.

```sh
nvm use
npm ci
npm run build
npm run check
```

1. Edit source files, not generated `dist/` files.
2. Change brand key colors in `tokens/brands/*.json` and system values in `tokens/*.json`; register any new role and the backgrounds it sits on in `tokens/registry.json` (see [docs/tokens.md](https://github.com/UniformChicago/design/blob/main/docs/tokens.md)).
3. Add brand files to `brand/assets.txt` when applicable.
4. Rebuild and commit `dist/` alongside the source change.
5. Inspect the gallery in both themes and verify affected consuming applications.

```text
tokens/        Token sources (DTCG), brands and the role registry
components/    Framework-independent CSS
atmosphere/    Shared wave implementation and types
brand/         Marks, fonts, and font licenses
build/         Deterministic asset generation
scripts/       Repository checks
gallery/       Playground source (built at /playground/; /gallery/ redirects there)
site/          Docs site source (built into _site/ by build/site.mjs)
docs/adr/      Decisions 0001 to 0004 and 0006: distribution, docs hosting, agent contract, map list (there is no 0005)
dist/          Committed release assets
```

See [release readiness](https://github.com/UniformChicago/design/blob/main/docs/release-readiness.md) for the outstanding review and release checks.

To release: bump `version` in `package.json`, update the version in this README (status line and install command; `npm run check:docs` fails until they match), add a `## vX.Y.Z` section to [CHANGELOG.md](https://github.com/UniformChicago/design/blob/main/CHANGELOG.md), merge, then push the tag `vX.Y.Z`. [The release workflow](https://github.com/UniformChicago/design/blob/main/.github/workflows/release.yml) requires passing CI for the tagged commit, reruns the build and contract checks, then creates the GitHub Release (it does not publish to npm) and deploys the docs. Consumers upgrade explicitly by updating their pinned dependency and lockfile. During `0.x`, review changes and validate integrations before adopting a new release.

## Licensing

**Code is reusable; Uniform's identity is reserved.**

- Code: [Apache-2.0](LICENSE), with attribution details in [NOTICE](NOTICE).
- Uniform names, logos, wordmarks, and icons: [all rights reserved](LICENSE-BRAND), identified in `package.json` as `LicenseRef-Uniform-Brand` (its text is the last section of [LICENSE](LICENSE)). Publishing assets does not grant permission to brand another product as Uniform.
- Fonts: SIL Open Font License; see [Public Sans](dist/fonts/OFL-PublicSans.txt) and [IBM Plex Mono](dist/fonts/OFL-IBMPlexMono.txt).

If you use the code for a different brand, supply your own identity assets and tokens.

## Agent contracts and reference patterns

The kit ships a versioned catalog of component and pattern contracts, and generated workflow pages. Read [the agent workflow](https://github.com/UniformChicago/design/blob/main/docs/agent-workflow.md) for discovery, exact markup, validation and known limitations.

```sh
npm run build
npm run design -- list
npm run design -- component select
npm run design -- pattern searchable-collection
npm run lint:design -- path/to/page.html
npm run check
npm run test:a11y
```

Generated `dist/catalog.json`, `dist/agent-contract.md` and `dist/patterns/` ship with the package. Optional `dist/interactions.js` supplies explicitly mounted native dialog, local file metadata and collection behaviors; `dist/behaviors/core.js` plus one `dist/behaviors/<part>.js` per behavior does the same for a page that loads only the parts it uses (see [distribution](https://github.com/UniformChicago/design/blob/main/docs/distribution.md)). CSS-only consumers need no additional script. See [the architecture decision](https://github.com/UniformChicago/design/blob/main/docs/adr/0003-agent-contract-and-native-interactions.md).

`patterns/` holds canonical body fragments and a shared review shell. Build regenerates `workflows/*.html`; edit the sources, not those generated files. `node build/site.mjs` produces `_site/agent/` and `_site/workflows/` for local review. The documentation build registers read-only WebMCP tools on `/agent/` when supported; local files and CLI remain available without that API.

Patterns are **preview**: no screen-reader review has been recorded, and build, contract and automated axe checks are not a substitute for it. Asset gzip budgets run in `npm run check`; every browser spec runs on Chromium (desktop and Android), WebKit (desktop and iPhone) and Firefox.
