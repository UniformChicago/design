# AGENTS.md

This is a **public** repository. Keep it to design: tokens, assets, components, and their build.

## Rules

1. **Nothing internal.** No business plans, company or product names that aren't public, people's names, license numbers, customer data, internal URLs, or explanations of why something is excluded. Example data in the gallery is placeholder data.
2. **Brand files are allowlisted.** A file in `brand/svg/` must be listed in `brand/assets.txt`; CI rejects anything else.
3. **Tokens are the only source of brand values.** Brand key colors live in `tokens/brands/*.json`, system values in `tokens/*.json`; rebuild and commit `dist/`. Consumers never hard-code hex values. Meaning roles (focus, success, warning, danger, info, chart colors) are system-owned: a brand never sets them.
4. **Accessibility is enforced.** The color engine solves every role pair to WCAG 2.2 AA in every brand, mode and contrast combination, and `npm run check:tokens` verifies the matrix from `tokens/registry.json`. A new role lists the backgrounds it can sit on in the registry.
5. **Components are plain CSS** (`u-*` classes) that work without JavaScript and under a strict CSP: no inline styles, no `data:` URIs, no third-party resources.
6. **The brand dot is `.u-dot`,** never a typed period.
7. **One component, one source.** Each `components/src/<name>.css` is owned by exactly one catalog fragment (`catalog/{foundations,components,patterns}/<id>.json`), which sets its module (`core`, `app`, `site`, `widgets`, `map`) and lists the blocks it defines. The build wraps everything in `@layer u.{reset,tokens,base,composition,blocks,utilities}`; sources never declare layers. Behavior follows the same rule: each `interactions/parts/<name>.js` is listed in exactly one fragment's `behavior`, registers itself with the core, and the build ships them both as `dist/behaviors/core.js` plus one `dist/behaviors/<name>.js` per part and assembled into the all-in `dist/interactions.js`; a part that reads another part's API or a standalone script's global declares it with a `// requires:` line (see `docs/quality-checklists.md`, Behavior parts). The guard lives once, in `interactions/guard.js`; scripts carry a `// guard:inject` line, never a copy.
8. **Public names follow one pattern** (enforced by `npm run lint:api`): classes `u-block`, `u-block__element`, `u-block--modifier`, with the block registered in its fragment; runtime state in ARIA or `data-u-state`, never a class; kit attributes `data-u-*` (adopter record fields go through a field configuration); custom properties `--u-*`; events `uniform:*`; globals `Uniform*`.
9. **Stay on the browser floor** (Baseline "widely available", enforced by `npm run lint:css`). Anything newer goes inside `@supports` with a working fallback. Animate only `transform` and `opacity`.
   Corners use the [shared primitive](docs/corners.md): consume `--u-corner-shape` and `--u-corner-scale`, scale finite radius tokens once before border/inset adjustments, and preserve zero/full geometry. Components own paired radii; pages own framing and flush joins. Do not create local squircle factors, masks or competing corner systems.
10. **Strings are drop-in.** Never hard-code user-visible text in kit scripts: take it from the string catalog, with an English default an adopter can override for any language. Format numbers, currency and dates with `Intl`. The kit ships English only.
11. Before saying done: `npm run gate` (build, `npm run check`, Playwright on Chromium, WebKit desktop and iPhone, and Firefox), and look at the Playground (`/playground/` on the docs site, source `gallery/index.html`) in both themes.

## Contributor tooling

For UI review, page repair, new composition or focused craft work, read [Format](skills/format/SKILL.md). `/format` routes by scope; `/format:review`, `/format:fix`, `/format:compose`, focused calls and `/format:system` share one source in `skills/format/`. See [docs/format.md](docs/format.md) for the command map and host support. Existing component/release gates still apply. Skills are also discoverable through `.agents/skills/format` and `.claude/skills/format`; both point to the canonical bundle. Verify adapters with `npm run check:format`.

For component catalog previews and state/variation demonstrations, read [Component Demo](skills/component-demo/SKILL.md). Its canonical bundle is discovered through `.agents/skills/component-demo` and `.claude/skills/component-demo`; finish one example and respect the current review checkpoint before continuing.

Skills follow the open Agent Skills format and live in `.claude/skills/`; subagent definitions live in `.claude/agents/`. Tools that do not load them directly can read the `SKILL.md` and agent files as instructions.

| Skill            | Use it to                                                                                      |
| ---------------- | ---------------------------------------------------------------------------------------------- |
| `new-component`  | scaffold a component (`npm run new-component -- <id>`) and build it to the checklists          |
| `component-gate` | run and report every gate                                                                      |
| `panel-review`   | review a change through five design lenses                                                     |
| `stage-run`      | run parallel tasks with owned files, task branches and a git-derived ledger (`npm run ledger`) |
| `release`        | cut and publish a version                                                                      |

Agents: `component-builder`, `gatekeeper`, and the reviewers `panel-typography`, `panel-honesty`, `panel-systems`, `panel-governance`, `panel-interaction`. The quality bar for every component is `docs/quality-checklists.md`.

Every commit made for a planned task ends with a `Task-Id: stage-N-of-8/<name>` trailer in its final paragraph.

## Map and list card layout

The layout rules for map and list cards (photo ratio and bounds, spacing, the handle bar, equal row heights)
are in [docs/photo-first-cards.md](docs/photo-first-cards.md). Read them before changing the card layout.
