# Focused refinement

Read only the requested dimension. Preserve the rest of the direction; correct necessary side effects in the changed region and its neighbors. Review-only requests produce findings rather than edits. Use [Finish](finish.md) proportionately after implementing.

## Layout

Fix content grouping, reading order and shared edges before gaps. Use existing composition primitives. Test long labels, layout transitions, sticky regions and reachable overflow. Preserve DOM/focus order. Maps and tables may need scoped two-dimensional interaction rather than clipping or deleted information.

## Type

Use existing families and roles. Check hierarchy, line length, line height, numbers, fallback fonts and narrow wrapping with real content. Avoid manual breaks that rescue one viewport. Keep essential truncated values accessible; check enlargement and adjacent layout.

## Color

Use semantic surface, text, border, action, focus and status roles. Check measured foreground/background contrast and relevant interaction states in supported themes. Keep non-color cues. In Uniform, change shared roles at the registry/token owner and verify the theme matrix; do not override generated roles.

## Copy

Name actions and recovery concretely. Keep terminology, IDs, string keys, prices, disclosures and service promises accurate. Confirm wrapping and accessible names. Success language must reflect an actual application outcome.

## Motion

Name its purpose: causality, continuity or confirmation. Remove purposeless motion; tune existing timing for repeated use. Keep essential state visible without animation. Test interruptions, rapid repetition and reduced motion. Follow the target's allowed properties; Uniform uses transform/opacity. Profiling is needed for performance claims. Use [Product demos](product-demo.md) for authored sequences.

## Accessibility

Check native semantics, labels, names, focus, keyboard completion, error associations and modal restoration. Repair the contract rather than adding compensating ARIA. Check reflow at 320 CSS px or equivalent 400% zoom, and text enlargement separately; width emulation does not establish zoom support. Measure contrast and target sizes. Automated checks do not establish conformance or screen-reader support.

## States

Exercise states reachable through the real rendering boundary, using props or fixtures rather than DOM surgery. Cover the changed loading, empty, populated, partial, invalid, failure, retry and success paths. Include relevant long strings, missing/zero values, singular/plural and image errors. Distinguish unknown from zero and loading from empty. Check recovery, focus and announcements; keep fixtures out of production.

## Simplify

Remove redundant wrappers, labels, competing emphasis and unused motion when meaning survives. Preserve progress, status, recovery, disclosures and necessary comparisons. Do not add an extra disclosure merely to conceal required work. Verify that the complete task still has reachable information and actions.
