# Security policy

## Reporting a vulnerability

Report vulnerabilities privately through GitHub: **Security → Report a vulnerability** on this repository ([direct link](https://github.com/UniformChicago/design/security/advisories/new)). Please don't open a public issue, pull request or discussion for a suspected vulnerability.

Include what you found, where (file, component or package version), how to reproduce it, and the impact you expect. You'll get an acknowledgement within five business days and a status update at least every two weeks until it's resolved. Fixes are released with an advisory that credits the reporter unless you prefer otherwise.

## Supported versions

0.3.x receives security fixes until 1.0.0 is released; after that the latest 1.x release does. Earlier tags are not maintained.

## What the kit does to stay safe

- No runtime dependencies. The optional map renderers are vendored with recorded hashes that CI re-checks.
- No inline styles or `data:` URIs, so pages can run under a strict Content Security Policy. Kit scripts write user-controlled text with `textContent`, never as HTML.
- No telemetry and no network requests unless a page opts into a map provider.
- The command line (`design`, run with `npx`) uses Node built-ins only and makes no network requests. `doctor` and `migrate` read the files you point them at and send nothing anywhere; `migrate` changes files only with `--write`, and `init` never replaces a file without `--force`.
- Each release tarball is built in CI and carries a signed build attestation (`gh attestation verify <tarball> -R UniformChicago/design`). Publishing to npm with provenance is decided in [ADR 0006](docs/adr/0006-npm-with-trusted-publishing.md) and is not yet available.

## Scope

In scope: everything in this repository and its release tarballs. Out of scope: map tile providers, the hosts and CMSs that embed the kit, and the applications built with it. Report those to their maintainers.
