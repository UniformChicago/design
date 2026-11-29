# Verification

Use the target project's actual checks and installed tools. Format adds no browser, framework or capture dependency.

## Uniform

Run the installed kit's commands against the files you changed:

```sh
node /path/to/design/cli/design.mjs lint path/to/page.html path/to/styles.css
node /path/to/design/cli/design.mjs doctor path/to/page.html path/to/styles.css --json
```

These are static source checks, not visual or accessibility certification. MCP equivalents are `validate_markup` and `doctor`; consumers also run their own build and interaction checks. In the producer, follow AGENTS.md's `npm run gate` and Playground inspection requirements.

The producer can capture selected pages with its existing helper:

```sh
node scripts/visual-critic/capture.mjs --pages '/,/playground/' --widths 390,1440 --themes light,dark --out-dir /tmp/format-review
```

Use current sources and relevant breakpoints; `--reuse` requires a current `_site`. This helper targets the producer docs site, not arbitrary apps.

## Evidence and completion

Record source, rendered and interacted evidence separately, with the relevant path, viewport, theme and state. Inspect captures; merely creating them proves nothing about finish. Exercise changed interactions, failure/retry and focus. Check motion interruption/reduced motion when relevant and other consumers when a shared primitive changes.

Use [Finish](finish.md) for the final visual sweep. A source change invalidates affected earlier captures. Report blocked checks and explicit exceptions without weakening gates or claiming self-review is independent. Recheck what the change invalidates plus required wider gates; stop once the scoped criteria are met.
