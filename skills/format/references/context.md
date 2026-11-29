# Find the owning system

Resolve the target, editable source and applicable repository instructions. Inspect existing changes before editing. Identify whether the task concerns the design package, an app consuming it, a prototype or a screenshot-only review.

## Uniform projects

Use the project's pinned package and catalog. Read the selected entry's contract and markup from `dist/catalog/`, or use MCP discovery when available. Neither MCP nor another skill is required to read packaged files. A sibling checkout may have a different version.

Canonical producer sources are `catalog/`, `tokens/`, `components/src/`, `interactions/` and `patterns/`. Rebuild generated assets instead of patching `dist/` or vendor copies. Read `docs/direction.md` and relevant quality checklists for producer changes.

Preserve required native elements, ARIA/state hooks, dependency order and mount/disposal behavior. Use documented `u-*` blocks and `--u-*` tokens; status and focus meanings remain system-owned. Respect the target's browser floor, CSP, no-JS fallback and motion contracts. An app's composition is not dictated by the producer's docs layout.

## Other projects and evidence limits

Use their existing stack, components and direction; Format does not require adopting Uniform. Infer reversible details from the audience and task, stating consequential assumptions briefly.

Screenshots support visual critique, not claims about keyboard behavior or submissions. Without editable source, identify prototypes as prototypes. Test with local or synthetic data. Keep private context out of public artifacts; external publishing and services require their own authorization.
