# Uniform Design

A shared visual foundation for real estate websites and web apps. Plain HTML, CSS components, theme tokens, icons and self-hosted fonts, with optional JavaScript for interactive behavior.

[Explore the kit](https://design.uniformrealestate.com/) · [Playground](https://design.uniformrealestate.com/playground/) · [Starter](https://design.uniformrealestate.com/starter/) · [Theme builder](https://design.uniformrealestate.com/theme/)

## Start with a web app

The [starter](starter/README.md) is a small, editable web app with a shared layout, theme support and an animated blueprint illustration. Keep the landing page or replace it with your own content. An optional local inquiry example includes validation, saved submissions, Undo and a test mailbox that sends no real email.

The starter separates your pages from the maintained package. Updates check the small set of wiring files before replacing anything; database changes have their own preview and migration command. See the [starter guide](starter/README.md) for setup, ownership and recovery instructions.

## Use the components in an existing project

The package is `@uniformchicago/design`. During local development, install a tested package archive with `npm install --save-exact /path/to/uniformchicago-design.tgz`. Registry publication is separate from local use.

Copy the required stylesheets, icons and referenced fonts from the installed package's `dist/` directory into your static assets. Preserve relative font paths and license files. Load `design.css` and wrap the interface in `u-root`:

```html
<link rel="stylesheet" href="/design/design.css" />
<main class="u-root">
  <section class="u-panel">
    <h1 class="u-title">Your workspace<span class="u-dot" aria-hidden="true"></span></h1>
    <p class="u-lede">A clear place to begin.</p>
    <a class="u-button" href="/records">View records</a>
  </section>
</main>
```

The page follows the device's light or dark setting. Use `data-u-theme="light"` or `"dark"` to set a mode explicitly. The default theme is neutral; the theme builder exports your own brand stylesheet. Uniform's brand theme is available separately in `uniform.css`.

Load optional behavior modules only when needed. Use native links, buttons and labeled inputs, and follow each component's contract for keyboard behavior, errors and loading states. Authentication, production storage and delivery services belong to the consuming app. The starter form service is a local reference implementation.

For specialized integrations, see [distribution](https://github.com/UniformChicago/design/blob/main/docs/distribution.md), [tokens only](https://github.com/UniformChicago/design/blob/main/docs/tokens-only.md), [embedding](https://github.com/UniformChicago/design/blob/main/docs/embed.md) and the [CLI guide](https://github.com/UniformChicago/design/blob/main/docs/cli.md).

## Updating

Keep the dependency and lockfile pinned to a version you have tested. Review the release notes and security advisories before upgrading. A package upgrade cannot automatically repair copied or customized application code.

Starter users can run `npm run update:check` to inspect compatibility and `npm run update:apply` to update unchanged wiring with backups. These commands use the installed package, work locally, and do not fetch or install updates. They do not overwrite pages, layouts, content or the illustration. Schema changes require a separate `db:plan` and `db:migrate` step.

The offline check is not a vulnerability scanner. Review advisories for the design package, the framework and Node, and verify your app after updating. Historical migration instructions remain in the [changelog](https://github.com/UniformChicago/design/blob/main/CHANGELOG.md).

## Developer and agent references

The catalog describes component markup, states, dependencies and adoption requirements. Use the small catalog index and individual entries before loading the full catalog. The package includes an agent skill and the [Format workflow](https://github.com/UniformChicago/design/blob/main/docs/format.md) for interface composition and review. The [Component Demo skill](skills/component-demo/SKILL.md) covers focused previews, example states and matching copyable code.

These paths are public API and follow semantic versioning:

| Paths                                                                                                                                                                                                     | What they are                                                |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| `design.css`, `core.css`, `app.css`, `site.css`, `widgets.css`, `map.css`, `design.embed.css`, `tokens.css`, `vars.css`, `uniform.css`, `maplibre-gl.css`, `leaflet.css`                                  | Stylesheets, and `<brand>.css` for each brand                |
| `interactions.js` (or `behaviors/core.js` and `behaviors/<part>.js`), `context-menu.js`, `strings.js`, `format.js`, `calculator.js`, `charts.js`, `map-list.js`, `map.js`, `maplibre.js`, `atmosphere.js` | Optional browser scripts                                     |
| `tokens.js`, `tokens.d.ts`, `tokens.py`, `tokens/*.json`, `waves.js`, `waves.d.ts`, `agent-api.mjs`                                                                                                       | Values and modules for code (`tokens/*.json` are DTCG files) |
| `catalog.json`, `agent-contract.md`, `patterns/*.html`, `renames.json`, `manifest.json`                                                                                                                   | Contracts, examples and the rename map                       |
| `svg/*`, `fonts/*`                                                                                                                                                                                        | Brand marks (separate license) and self-hosted fonts         |
| `compat.css`                                                                                                                                                                                              | Opt-in aliases for 0.3.x names; transitional, removed in 2.0 |

The opt-in Node entry points `@uniformchicago/design/forms/local`, `@uniformchicago/design/forms/messages` and `@uniformchicago/design/starter/updates` support the local starter. They are not included in browser bundles unless explicitly imported; the update tooling is Node-only.

## Local development and checks

Use the Node version in `.nvmrc`, then:

```sh
npm ci
npm run build
npm run check
npm run gate
```

Edit maintained sources, then regenerate `dist/`. Read the [contributor instructions](https://github.com/UniformChicago/design/blob/main/AGENTS.md) before changing public APIs, tokens or components. The build and checks cover generated assets, naming, contrast, contracts, size budgets and browser behavior. Inspect the rendered result in both themes as well.

Automated accessibility tests cover only part of the experience. They do not establish accessibility conformance; check your complete pages with keyboards, zoom and assistive technology. The repository's automated jobs are **check**, **a11y** and **zizmor**; publishing is separate from the local workflow.

## Licensing

- Code: [Apache-2.0](LICENSE), with attribution in [NOTICE](NOTICE).
- Uniform's identity assets: [all rights reserved](LICENSE-BRAND). Supply your own identity when building another brand.
- Bundled fonts: SIL Open Font License; see [Public Sans](dist/fonts/OFL-PublicSans.txt) and [IBM Plex Mono](dist/fonts/OFL-IBMPlexMono.txt).

Keep the applicable notices when redistributing assets. Third-party map and icon libraries retain their accompanying licenses.
