# 0006: Publish to npm with trusted publishing and provenance

- Status: accepted. The package name, the GitHub Release and the command-line entry (with its migrate command) are in place; the npm publish is not yet available.
- Date: 2026-10-09
- Supersedes: [0001](0001-releases-not-a-registry.md)

## Context

ADR 0001 kept the kit off package registries while every consumer was internal. The kit is now meant for anyone to adopt, by hand, from a CDN or through an agent, and its revisit condition ("someone outside wants to depend on the kit") has been met. Adopters expect `npm install` and `npx`, and jsDelivr serves npm packages directly.

The `@uniform` scope on npmjs.com belongs to another publisher. Publishing under it is impossible, and documenting `npx @uniform/design` would invite dependency confusion: a stranger's package could answer that name.

## Decision

- The package is **`@uniformchicago/design`**, matching the GitHub organization. The command-line entry is `npx @uniformchicago/design`.
- Releases will publish to npmjs.com from GitHub Actions with **trusted publishing** (OIDC, no stored token) and **provenance**, so each version links to the commit and workflow that built it.
- The exact tarball is packed once, installed and exercised in a clean directory, then published. npm cannot republish a version, so a broken release would otherwise be permanent.
- Each `v*` tag produces a GitHub Release with the tarball, `SHA256SUMS` and a signed build-provenance attestation (`gh attestation verify <tarball> -R UniformChicago/design`).
- Vendored third-party code keeps its recorded hashes, re-checked in CI.
- The first public version is 1.0.0. Earlier tags remain installable from Git and are not republished.
- 0.3.x is supported until 1.0.0 is released ([SECURITY.md](../../SECURITY.md)).

## What exists now

- `package.json` is named `@uniformchicago/design`.
- `.github/workflows/release.yml` turns a `v*` tag into a GitHub Release (notes from `CHANGELOG.md`, the tarball, `SHA256SUMS`, a signed attestation) and deploys the docs. It does not publish to npm.
- `dist/renames.json` lists every renamed class, attribute, custom property and file, and `dist/compat.css` keeps the old class, attribute and custom-property names styled. Both are generated from `build/renames-1.0.json`, and the build fails if a listed target does not exist.
- The package ships a command line, `design` (`bin` in `package.json`, sources in `cli/`, Node built-ins only): `init`, `add`, `theme`, `doctor`, `lint` and `migrate` ([docs/cli.md](../cli.md)). `migrate` rewrites the old package name and every renamed class, attribute and custom property from `dist/renames.json`, as a dry-run diff first. Until the npm publish, `npx` runs it from a release tarball (`npx --yes file:./uniformchicago-design-X.Y.Z.tgz`) or from a project that installed the Git tag (`npx design`).
- `npm run design` lists the catalog and prints a component or pattern from a checkout of this repository.

## Not yet available

- Publishing to npm, so `npm install @uniformchicago/design`, `npx @uniformchicago/design` by name and jsDelivr's npm URLs do not resolve yet; install from the Git tag or run the command line from a release tarball.

## Consequences

- Consumers will switch `github:UniformChicago/design#vX.Y.Z` to `@uniformchicago/design@X.Y.Z`; `migrate` rewrites the package name.
- The release workflow will need `id-token: write` for the publish job only.
- If trusted publishing cannot perform a package's very first publish, a maintainer publishes once by hand from a clean checkout of the tag, then trusted publishing takes over.
