---
name: release
description: Prepare and publish a Uniform Design release with the 1.0 checklist, a tested tarball and a GitHub Release. Use when cutting a version.
---

# Release

Every step can be re-run safely: an existing tag at the same commit is skipped, the GitHub Release is updated by
tag, and docs deploy by content hash.

## Checklist (all must hold)

- Every catalog component is stable (`docs/quality-checklists.md` passed and used live).
- `npm run gate` passes on the release commit; device passes are recorded.
- `CHANGELOG.md` has the version's section; `package.json` has the version; no "1.x follow-up" list remains.
- Budgets met; templates score Core Web Vitals "good".

## Publish (what exists now)

1. Tag `vX.Y.Z` on the release commit. CI must have passed on that commit.
2. `.github/workflows/release.yml` checks the tag against `package.json`, requires CI for the commit, reruns
   `npm run check`, packs the tarball with `SHA256SUMS`, attests it and creates the GitHub Release with the
   CHANGELOG notes. It also deploys the docs.
3. `npm pack` once and install that exact tarball in a clean directory to exercise the documented first-page flow
   (copy `dist/`, link `design.css`) before tagging. Run the command line from that tarball too:
   `npx --yes --offline file:<tarball> --version` and `init` in an empty folder (`tests/unit/cli-pack.test.mjs`
   does this in `npm run check`).
4. Verify: `gh attestation verify <tarball> -R UniformChicago/design` and the checksums in `SHA256SUMS`.

## Not yet available

These are decided in `docs/adr/0006-npm-with-trusted-publishing.md` but do not exist, so a release does not
include them and no step may claim them: publishing to npm (trusted publishing, provenance), resolving
`npx @uniformchicago/design` by name from the registry (the command line itself ships in the tarball), and the
npm and jsDelivr checks (`npm view`). Until the publish exists, 0.3.x stays supported and consumers install from the Git tag.
When one of them is added, move it above and add its verification step.
