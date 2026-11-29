# Uniform producer map

Use this reference inside the Uniform Design source repository. It describes existing owners, not a requirement to reproduce the card demo's exact layout for every component.

## Owners and useful examples

- `AGENTS.md`, `docs/direction.md`, `docs/quality-checklists.md`: repository and design contracts. Format's `skills/format/references/adoption.md` and `verification.md` cover producer handoff and evidence.
- `catalog/components/<id>.json`: contract, dependencies and canonical `source`. Follow that source instead of assuming every example lives in the same directory.
- `components/src/` and `interactions/parts/`: component anatomy and behavior. Generated `dist/` is rebuilt, never edited directly.
- `docs/corners.md`: shared smooth/rounded policy and nested radius ownership. Demo canvas styles may frame a specimen; its copyable shape belongs to the component or explicit adopter CSS.
- `build/docs-pages.mjs`, `site/docs-page.css`: reference-page composition. `build/site.mjs` copies docs scripts and builds `_site/`.
- `catalog/examples/card.html`, `build/card-demo.mjs`, `site/card-demo.js`: one bounded example stage, authored cases, synchronized source and transparent local save feedback. The card itself stays static CSS. Keep its controller out of copied card HTML and runtime-package dependencies.
- `site/copy.js`: existing clipboard handling and source-target binding. Reuse it when suitable; exercise manual recovery when a consumer needs it.
- `tests/unit/card-example.test.mjs`: authored-case completeness, one-specimen export and isolated root/subpath references with explicit adopter imagery.
- `tests/components/card.spec.mjs`, `listing-card.spec.mjs`: source/state agreement, no-JS default, dimensions, link/action separation and media-row geometry. Tests are examples of useful assertions, not proof they ran in the current environment.

## Verification

Run focused checks first, then `npm run gate` as required by AGENTS.md. Use the existing Playwright projects and capture helper; add no browser or rendering dependency just for this workflow. Inspect the final page and affected shared consumers. Check lint/doctor against an actual consumer document with its CSS/assets, rather than an unmounted source fragment.

Module and agent-document budgets already exist. Keep this skill entry within the skill budget and references within the reference budget. `npm pack --dry-run --json` verifies that canonical skills ship and that sample media stays out of the package. Local skill discovery points `.agents/skills/component-demo` and `.claude/skills/component-demo` to this one canonical bundle.

When browser startup is denied by the environment, keep rendered acceptance open. A passing unit suite or a list of browser test names does not substitute for looking at the result.
