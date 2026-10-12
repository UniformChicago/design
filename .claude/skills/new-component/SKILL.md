---
name: new-component
description: Scaffold and build a Uniform Design component (CSS source, catalog fragment, example, tests) to the depth and polish checklists. Use when adding a component or block to the kit.
---

# New component

1. Scaffold: `npm run new-component -- <id> --module <core|app|site|widgets|map> --title "<Title>" [--behavior]`.
   It creates `components/src/<id>.css`, `catalog/components/<id>.json`, `catalog/examples/<id>.html` and
   `tests/components/<id>.spec.mjs` (with `--behavior`, also `interactions/parts/<id>.js`), and never overwrites
   an existing file.
2. Fill every `TODO` in the catalog fragment. List each block the CSS defines in `blocks`, and each per-component
   custom property an adopter may set in `customization`. `css` and `behavior` name source files; the build checks
   their ownership and leaves `behavior` out of the shipped catalog.
3. Write the CSS with the conventions in `AGENTS.md`: BEM names, `--u-*` tokens only, state through ARIA or
   `data-u-state`, logical properties, container queries, no inline styles or `data:` URIs. Anything above the
   browser floor goes inside `@supports` with a working fallback.
4. Prefer the native element. Behavior goes in `interactions/`, mounted explicitly: a behavior that
   `UniformInteractions.mount()` runs is a part, scaffolded with `--behavior` as `interactions/parts/<id>.js` and
   owned by the fragment's `behavior` list (see `docs/quality-checklists.md`, Behavior parts). Strings come from
   the string catalog; user-controlled text is set with `textContent`.
5. Extend the spec until it covers every item in `docs/quality-checklists.md` that a test can check: states,
   keyboard, touch, no-JS, both themes, forced colors, 200% zoom, right-to-left.
6. Run the `component-gate` skill. A component is done only when every gate passes.

Only touch the files your task owns. Shared files (`build/`, `tokens/`, `scripts/`, `package.json`,
`playwright.config.mjs`) belong to the integrator; ask for a change there instead of making it.
