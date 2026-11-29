# Format

Format is the design workflow that travels with the system: review what exists, repair it, compose something new, refine a specific dimension, or improve the shared system. It uses the project's existing identity, contracts and tools. It adds no runtime dependency to a page.

## Calls

| Level   | Calls                                                                                                                                              | Result                                                                     |
| ------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| Inspect | `/format:review`                                                                                                                                   | Ranked findings; product files unchanged                                   |
| Repair  | `/format:fix`                                                                                                                                      | Corrected page, retaining working behavior and identity                    |
| Compose | `/format:compose`, `/format:explore`                                                                                                               | Working composition or comparable design options                           |
| Refine  | `/format:layout`, `/format:type`, `/format:color`, `/format:copy`, `/format:motion`, `/format:accessibility`, `/format:states`, `/format:simplify` | A focused improvement within the requested scope                           |
| Finish  | `/format:finish`                                                                                                                                   | Close the remaining craft details within the established direction         |
| Evolve  | `/format:system`                                                                                                                                   | Evidence-backed shared proposal, or an explicitly requested implementation |

`/format` chooses the smallest useful tool from the task. Code formatting and isolated specified edits bypass the design workflow. A good page can legitimately receive no changes.

Implemented repairs and compositions now include a finish pass automatically. It inspects repeated elements, typography, spacing, media, controls, edge states and theme hierarchy at reading size, then corrects and rechecks confirmed issues before handoff. `/format:finish` runs that pass directly on an established direction. Passing functional tests alone does not establish finished craft.

```text
/format fix the record collection; preserve the filters and brand
/format:review the intake at phone width; do not edit
/format:compose a task dashboard, with missing and failed data states
/format:explore two directions for the same intake; I will choose
/format:type improve wrapping without changing our fonts
/format:finish the approved map/list direction; preserve its behavior
/format:system propose a shared solution for these repeated toolbar problems
```

## Use in this repository

Canonical instructions live in `skills/format/`, alongside the generated `skills/uniform-design/` component reference. Format is hand-authored; do not put it in the catalog generator. `.agents/skills/format` and `.claude/skills/format` are relative links to the same bundle. Namespaced Claude command files are thin generated adapters.

Claude Code discovers `/format` and `/format:<command>` from those local adapters. In Codex use `$format fix <target>`; `/format fix <target>` works as a textual request when the host forwards it, but Format cannot register a custom slash command in every host. Other agents can read `skills/format/SKILL.md` directly. A running session may need to reload discovery after installation; this is not a guarantee that all host menus update immediately.

The portable command resolver prints the selected tool, effect and reference without editing files or invoking a model:

```sh
node skills/format/scripts/route.mjs --list
node skills/format/scripts/route.mjs /format:copy path/to/page.html
node skills/format/scripts/route.mjs compose a task dashboard
```

It resolves explicit command syntax. An `auto` result leaves contextual task selection to the agent; it is not a natural-language classifier or a design checker.

## Carry it into another project

From a pinned checkout or installed design package, run the bundled project-local installer:

```sh
node /path/to/design/skills/format/scripts/install.mjs --target /path/to/project --host both
```

`--host codex` installs only `.agents/skills/format`; `--host claude` installs the skill and namespaced commands in `.claude/`. The default copies the complete self-contained bundle for committing with a consumer. Commit the installation and update it deliberately with the design-system version. The installer refuses to overwrite differing files; review/remove an old copied installation before replacing it. It never changes global agent configuration.

Use `--link` for a checkout with a stable canonical source, as this repository does. Commit links only when their targets also travel with that checkout; links into another person's machine or an unpinned dependency are not portable. Use `--check` with the same options to verify the installation without writing. Do not install both a project copy and a plugin copy with the same command names inadvertently. Plugin loading may prefix commands with its own namespace; the documented short colon calls here refer to project-local installation.

## Grow with the system

Specialized references load only when the task needs them: [reference study](../skills/format/references/reference-study.md) translates visual references, materials and measured anatomy; [product demos](../skills/format/references/product-demo.md) covers readable framing, static posters and sequence rehearsal; [adoption](../skills/format/references/adoption.md) covers setup, copyable code and shared-component changes. These use the project's existing contracts and tools rather than installing upstream skill collections or animation runtimes.

`skills/format/commands.json` owns names, scopes and adapter metadata. A new tool needs a distinct job, an instruction reference, a mutation boundary, evidence requirements and a realistic evaluation case. Regenerate missing adapters with the installer. When changing existing adapter metadata, review and remove the affected generated adapter before regenerating it; the installer intentionally refuses differing files.

Promote learning through `format:system`: identify the cause, affected consumers, evidence, owner, compatibility implications and recurrence check. A one-page preference stays local unless broader use or a foundational invariant supports promotion. Implemented system changes update canonical sources, contracts, examples and checks together, then regenerate distribution. Publishing is separate.

## Evidence and limits

Format reuses lint/doctor, component contracts, tokens and the existing [visual gate](visual-gate.md). Review results distinguish source, rendered and interacted evidence. Neither a zero-warning detector nor a model's opinion proves visual quality, usability or accessibility.

Before changing routing or behavior, test a realistic affected request and a case where the skill should remain inactive. Command resolution, safe adapter installation and link integrity have deterministic tests; these do not establish improved agent output or visual quality. Verify actual rendered and interaction results before making those claims.
