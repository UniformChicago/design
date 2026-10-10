---
name: release
description: Prepare and publish a Uniform Design release with the 1.0 checklist, a single tested tarball, npm trusted publishing and a GitHub Release. Use when cutting a version.
---

# Release

Every step can be re-run safely: an existing tag at the same commit is skipped, npm refuses a repeated version, the
GitHub Release is updated by tag, and docs deploy by content hash.

## Checklist (all must hold)

- Every catalog component is stable (`docs/quality-checklists.md` passed and used live).
- `npm run gate` passes on the release commit; device passes are recorded.
- `CHANGELOG.md` has the version's section; `package.json` has the version; no "1.x follow-up" list remains.
- Budgets met; templates score Core Web Vitals "good".

## Publish

1. Tag `vX.Y.Z` on the release commit. CI must have passed on that commit.
2. `npm pack` once. Install that exact tarball in a clean directory and run the documented first-page flow
   (`npx @uniformchicago/design init`) against it.
3. Publish that tarball from the release workflow with trusted publishing and provenance
   (`docs/adr/0006-npm-with-trusted-publishing.md`). A human confirms the publish. No token is ever stored or
   pasted into a session.
4. The GitHub Release carries the same tarball, `SHA256SUMS` and the build attestation.
5. Verify: `npm view @uniformchicago/design@X.Y.Z dist.integrity`, the jsDelivr URL and
   `gh attestation verify <tarball> -R UniformChicago/design`.
