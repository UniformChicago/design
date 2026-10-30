# Visual gate: a critic looks at the rendered pages

Automated checks cannot tell whether a page looks finished. The visual gate puts every rendered page in front of a design critic before a change merges. Tests cover what a rule can measure; the critic covers alignment, rhythm, density, hierarchy and finish.

## The flow

1. **Capture.** `node scripts/visual-critic/capture.mjs` builds the docs site (or reuses `_site` with `--reuse`), serves it on a free port and takes full-page screenshots of every page at 390, 768 and 1440 px in light and dark. It writes the PNGs and an `index.json` (page, group, width, theme, path) to `/tmp/claude-501/visual/<timestamp>/`.
2. **Critic.** A design-critic agent follows [`scripts/visual-critic/brief.md`](../scripts/visual-critic/brief.md): it reads `index.json`, opens up to N screenshots in priority order, judges them against the Craft section of [`quality-checklists.md`](quality-checklists.md) and returns findings as JSON lines. It never edits files.
3. **Report.** `node scripts/visual-critic/report.mjs findings.jsonl --out report.md` merges the findings into one markdown report grouped by rule, with counts per page.
4. **Fix before merge.** Fix every finding, preferably in the shared component or rule rather than page by page, then capture again and check the findings are gone. A change does not merge with open high or medium findings.

## Capture options

| Option               | Effect                                                                          |
| -------------------- | ------------------------------------------------------------------------------- |
| `--out-dir <dir>`    | Where screenshots and `index.json` go.                                          |
| `--pages <glob,...>` | Only pages whose URL matches, for example `'/,/theme/,/icons/'` or `'/docs/*'`. |
| `--widths 390,1440`  | Override the widths.                                                            |
| `--themes dark`      | Limit to `light` or `dark`.                                                     |
| `--reuse`            | Use the existing `_site` instead of rebuilding.                                 |
| `--concurrency <n>`  | Parallel browser tabs (default 4).                                              |

## What is photographed

The docs home, every `/docs/` page, the icon browser, the theme builder, the agent page, the Playground and each pattern's Playground deep link, every workflow page and every property page. Frames that only appear inside another page, redirects and distributed copies are excluded with a stated reason in `scripts/visual-critic/pages.mjs`. A unit test fails when a built page is neither listed nor excluded.

## Findings format

One JSON object per line: `{page, width, theme, severity, rule, where, what, fix}`. `severity` is `high`, `medium` or `low`; `rule` is an id from the Craft checklist.
