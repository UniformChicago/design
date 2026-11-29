---
name: format
description: Review, repair or compose interfaces within a project's design system. Use for /format requests, visual critique, coherent page composition and substantial interface polish. Routine code formatting, isolated specified edits and backend tasks do not need this workflow.
license: Apache-2.0
metadata:
  package: "@uniformchicago/design"
---

# Format

Make the interface clear, useful and recognizably its own. Preserve the user's brand, product facts and working behavior. Use the existing system before adding primitives.

## Select the scope

Accept `/format:<command>`, `/format <command>` and `$format <command>` when the host forwards them. With no command, choose the smallest useful scope from the request. If no target can be inferred, ask for it; do not scan the repository for work.

| Task                                             | Command                                                                            | Read                                               |
| ------------------------------------------------ | ---------------------------------------------------------------------------------- | -------------------------------------------------- |
| Diagnose without edits                           | `review`                                                                           | [Review](references/review.md)                     |
| Repair an existing screen                        | `fix`                                                                              | [Fix](references/fix.md)                           |
| Build a screen or compare requested alternatives | `compose`, `explore`                                                               | [Compose](references/compose.md)                   |
| Refine one dimension                             | `layout`, `type`, `color`, `copy`, `motion`, `accessibility`, `states`, `simplify` | Relevant section of [Detail](references/detail.md) |
| Finish an established direction                  | `finish`                                                                           | [Finish](references/finish.md)                     |
| Change a shared contract                         | `system`                                                                           | [System](references/system.md)                     |
| Draft an architectural illustration              | `floorplan`                                                                        | [Floor plans](references/floorplan.md)             |

Read [context](references/context.md), the selected reference and [verification](references/verification.md). Load only relevant additional guidance. A specified label or style change can be implemented directly with a local check. A good screen may need no change.

## Work from evidence

Start with the visitor's task, content hierarchy and actual states. Separate defects and contract violations from optional preferences. A particular font, card, gradient or material is not a defect by itself.

Identify the owning source and make the smallest coherent correction. Keep factual claims, semantics, focus and recovery intact. Compare the result with the same content, state, theme and viewport. Source, screenshots and exercised interactions support different conclusions; report blocked evidence honestly.

Complete [finish](references/finish.md) within the affected scope after an implemented repair or composition. Review-only requests remain read-only. Deliver requested alternatives without choosing a production winner unless authorized. Stop when the scoped result is verified, rather than accumulating cosmetic changes.

## Specialized work

- [Adoption](references/adoption.md): installation, copyable examples or shared-component changes.
- [Product demos](references/product-demo.md): authored illustrations and walkthroughs.
- [Reference study](references/reference-study.md): supplied visual references or measured anatomy.

The [command registry](commands.json) owns names and routing. `node <skill-dir>/scripts/route.mjs --list` lists commands without edits. [install.mjs](scripts/install.mjs) supplies project adapters; it is not a prerequisite for using these instructions. Host support is documented in the package's Format guide.
