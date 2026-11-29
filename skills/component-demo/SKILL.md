---
name: component-demo
description: Build or refine a design-system component demonstration with useful examples, deliberate preview composition, and matching copyable code. Use for catalog previews, state and variation demonstrations, and their adoption checks; ordinary app screens use the project's interface workflow.
license: Apache-2.0
---

# Component Demo

Make one component easy to understand, try and adopt. Finish one representative demonstration before applying the approach to a family. Respect the current product direction, existing component contracts and the user's review boundaries.

## Establish the demonstration

Read the repository instructions, component owner, catalog contract and canonical example. Identify what already works and distinguish a real component defect from a demonstration-layout problem. Preserve other active work.

Write a short working brief: visitor task, default example, meaningful cases, interaction owner, assets and target canvas. Separate runtime states, supported variants, content stress and app operations. A loading example is useful for an async control; a static facts list may need only realistic and missing values. Cover supported common cases rather than inventing a universal settings panel.

When references are supplied, study their complete visitor journey: framing, hierarchy, controls, density, content, imagery, feedback and code access. Note the useful relationships and adapt them to the existing identity. Reading source text does not establish measured geometry or interaction quality. Use only permitted assets and existing dependencies.

## Compose the preview and handoff together

For mutually exclusive examples, prefer one active specimen with stable surrounding framing. Show comparisons together only when seeing them simultaneously helps the task. Choose the preview dimensions for the actual component and host: a toolbar, dialog and listing card need different canvases. Keep real typography and touch targets; bound the canvas rather than scaling the whole interface down.

Use available toolbar space deliberately. Expose a short set of choices directly; support keyboard access and narrow-screen overflow. Use a select or disclosure when the number or complexity of choices warrants it. Reuse native semantics and existing controls, without introducing a second tab/selection framework.

Use realistic, consistent fixtures. Normal examples should look like normal use; reserve placeholders and failures for the cases they demonstrate. State which assets are supplied by the adopter. Keep sample disclosures truthful and concise, with one appropriate owner. Never add demonstration media to the runtime package merely to improve the docs.

Keep one owner for the specimen and its exported source. Copy should contain the selected component, not the demo toolbar, state templates or page chrome. Local interactions must update both preview and exported state. State simulated effects accurately; example actions must not contact production services.

Docs composition may set canvas bounds and surrounding spacing. Component sources own anatomy, target sizes, focus, state appearance, media fitting and responsive behavior. Correct the owning rule rather than compensating with docs-only component styles. Use normal flow for labeled specimens unless a deliberate grid is needed; check how stretching distributes spare space.

## Inspect, exercise, correct

Review the whole demonstration before its details. Check host, toolbar, active specimen, caption, dividers and source as one composition. Full-width bars need structural containers; text-measure rules should constrain their text rather than shorten their borders.

Render in relevant phone and desktop widths and both themes. Inspect default, longest, loading/failure and layout-changing cases. Check whitespace, wrapping, image crops, full-height media, paired labels and control targets. Exercise keyboard navigation, focus retention, local actions, rapid example changes, copying and clipboard failure. Keep the no-JS default useful; respect reduced motion when there is motion.

Copy exact output into an isolated consumer with only declared package assets and explicit adopter fixtures. Check root and nested paths when URLs matter. Docs scripts may supply example operations; they must not repair basic component appearance. Verify that displayed source and copied bytes agree with the active specimen, including after an action.

Use the project's checks and add regressions for the actual failure. Run required gates, then inspect the final rendered result after the last source change. Static tests, test discovery and screenshots support different claims. If rendering is blocked, report the source work and open visual check explicitly; do not call the design visually verified.

Stop at the requested review boundary. Hand off the preview link, concrete changes, executed checks and remaining limits. Do not silently begin the next component family.

For Uniform producer paths and checks, read [the repo map](references/uniform.md). Other repositories should use their own owners and tooling.
