---
name: new-component
description: Add a Uniform Design component with owned CSS, catalog contract, example and behavior tests. Use when the existing catalog cannot meet an authorized component need.
---

# New component

Read AGENTS.md and the relevant `docs/quality-checklists.md` sections. Confirm that an existing component or page composition cannot express the need.

Scaffold without overwriting existing files:

```sh
npm run new-component -- <id> --module <core|app|site|widgets|map> --title "<Title>" [--behavior]
```

Complete the catalog's purpose, selection guidance, states, requirements, limitations, dependencies and verification. Register each CSS block and public customization point at its owner. Keep examples faithful to the contract.

Use native elements, semantic tokens and the repository's naming/CSP/browser rules. A mountable behavior is a fragment-owned part in `interactions/parts/`; document dependencies, mounting, disposal and no-JS behavior. Keep strings replaceable and user content text-only.

Test meaningful states and recovery, keyboard/focus, touch, themes, forced colors, enlargement and RTL as applicable. Inspect the rendered result and run the component gate. Preserve preview maturity until required evidence exists.

When delegated, stay within assigned files and coordinate shared-owner changes with the integrator. When working directly, update the necessary owners within the authorized scope; do not invent an approval dependency.
