---
name: component-gate
description: Run and report every Uniform Design gate (build, lints, contrast, budgets, unit tests, Playwright on Chromium, WebKit desktop and iPhone, Firefox). Use before saying a change is done or before a merge.
---

# Component gate

Run from the repository root and report each result as pass or fail with the evidence. Never mark a gate passed
without running it.

1. `npm run build`: regenerates `dist/`, the catalog and generated fixtures. Commit any changes it makes.
2. `npm run check`: formatting, `dist/` current, public API lint, browser-floor and animation lint, role-pair
   contrast, asset allowlist and credential scan, SVG colors, unit tests and per-module gzip budgets.
3. `npx playwright test`: every spec on desktop Chromium, Android Chromium, desktop WebKit, iPhone WebKit and
   Firefox. For one component: `npx playwright test tests/components/<id>.spec.mjs`.
4. Look at `gallery/index.html` in both themes, at phone and desktop width.
5. Walk `docs/quality-checklists.md` for the component and list any item with no test or recorded check.

Report a failure with the command and its output. A flaky test is reported as flaky, never as passed. Fix the
cause rather than loosening a test; if a test is wrong, say why in the commit.
