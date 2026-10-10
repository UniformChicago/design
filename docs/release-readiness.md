# Release readiness

Run these before tagging. The version being released is the `version` in package.json; this page names none, so it cannot go stale.

## Baseline

- Deterministic build, manifest, token contrast, contract tests and asset budgets pass in `npm run check`.
- Package dry run includes the distributable assets and third-party licenses; it excludes tests, documentation output and development dependencies.
- CI installs Chromium, Firefox and WebKit; the release requires successful CI on the same commit and reruns the fast checks.
- Optional map libraries retain their licenses and are listed in NOTICE.

## Before tagging

1. Run the full browser suite in CI: Chromium desktop/mobile plus Firefox/WebKit workflow checks. Fix any failures. Check the compact header at narrow widths and on a short desktop viewport in both themes. Exercise keyboard navigation, context menus, unknown locations and all four map/list modes. Confirm Live/Markup switching and starter changes preserve geometry and drafts.
2. Review the new source and generated files together, including optional map assets and licenses. Commit all required files; local untracked files do not ship in a Git tag.
3. Keep component maturity at preview until assistive-technology and consumer review are complete. Set the version in package.json, package-lock.json and the README, and add the matching CHANGELOG section; `npm run check:docs` verifies they agree.
4. Run `npm run build && npm run check`, `npm run test:a11y` on a supported host, and `npm pack --dry-run`. Verify packaged contracts, modules, styles, fonts and licenses.
5. Merge with green CI, then push the matching `vX.Y.Z` tag. The existing release workflow publishes the GitHub Release, tarball, checksums and provenance, then deploys the documentation to GitHub Pages.
6. Confirm the release workflow and documentation deployment succeeded. Check the live page navigation, theme persistence, Playground and Agent contract; confirm the version and packaged links match the release.

Pixelmatch screenshot comparisons remain a separate proposal. They are not configured and are not required by the existing release workflow.
