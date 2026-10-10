# Security policy

## Reporting a vulnerability

Report vulnerabilities privately through GitHub: **Security → Report a vulnerability** on this repository ([direct link](https://github.com/UniformChicago/design/security/advisories/new)). Please don't open a public issue, pull request or discussion for a suspected vulnerability.

Include what you found, where (file, component or package version), how to reproduce it, and the impact you expect. You'll get an acknowledgement within five business days and a status update at least every two weeks until it's resolved. Fixes are released with an advisory that credits the reporter unless you prefer otherwise.

## Supported versions

The latest 1.x release receives security fixes. Pre-1.0 tags are not maintained.

## What the kit does to stay safe

- No runtime dependencies. The optional map renderers are vendored with recorded hashes that CI re-checks.
- No inline styles or `data:` URIs, so pages can run under a strict Content Security Policy. Kit scripts write user-controlled text with `textContent`, never as HTML.
- No telemetry and no network requests unless a page opts into a map provider.
- Releases are published from CI with npm provenance and a signed build attestation (see [ADR 0006](docs/adr/0006-npm-with-trusted-publishing.md)).

## Scope

In scope: everything in this repository and the published package. Out of scope: map tile providers, the hosts and CMSs that embed the kit, and the applications built with it. Report those to their maintainers.
