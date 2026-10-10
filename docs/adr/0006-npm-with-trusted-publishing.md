# 0006: Publish to npm with trusted publishing and provenance

- Status: accepted (supersedes [0001](0001-releases-not-a-registry.md))
- Date: 2026-10-09

## Context

ADR 0001 kept the kit off package registries while every consumer was internal. The kit is now meant for anyone to adopt, by hand, from a CDN or through an agent, and its revisit condition ("someone outside wants to depend on the kit") has been met. Adopters expect `npm install` and `npx`, and jsDelivr serves npm packages directly.

The `@uniform` scope on npmjs.com belongs to another publisher. Publishing under it is impossible, and documenting `npx @uniform/design` would invite dependency confusion: a stranger's package could answer that name.

## Decision

- The package is **`@uniformchicago/design`**, matching the GitHub organization. The command-line entry is `npx @uniformchicago/design`.
- Releases publish to npmjs.com from GitHub Actions with **trusted publishing** (OIDC, no stored token) and **provenance**, so each version links to the commit and workflow that built it.
- The exact tarball is packed once, installed and exercised in a clean directory, then published. npm cannot republish a version, so a broken release would otherwise be permanent.
- Each `v*` tag still produces a GitHub Release with the tarball, `SHA256SUMS` and a signed build-provenance attestation (`gh attestation verify <tarball> -R UniformChicago/design`).
- Vendored third-party code keeps its recorded hashes, re-checked in CI.
- The first public version is 1.0.0. Earlier tags remain installable from Git and are not republished.

## Consequences

- Consumers switch `github:UniformChicago/design#vX.Y.Z` to `@uniformchicago/design@X.Y.Z`; the migration command rewrites the package name.
- The release workflow needs `id-token: write` for the publish job only.
- If trusted publishing cannot perform a package's very first publish, a maintainer publishes once by hand from a clean checkout of the tag, then trusted publishing takes over.
