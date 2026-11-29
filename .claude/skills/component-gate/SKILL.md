---
name: component-gate
description: Verify a Uniform Design change with repository checks and rendered inspection. Use before merging or reporting completion.
---

# Component gate

Run from the repository root. `npm run gate` builds generated artifacts, runs local checks and exercises the configured browser suite. Inspect `/playground/` in both themes at relevant phone/desktop widths and exercise the changed states. Read the affected quality-checklist items; automation cannot replace missing interaction or assistive-technology evidence.

For diagnosis, run the relevant test or check directly. After correcting a failure, rerun the affected checks and any repository-required aggregate gate. Review generated diffs before including them in a commit; leave unrelated work alone.

Report commands, outcomes and evidence limits. Distinguish failure, flaky behavior and blocked execution from a pass. Correct the cause; change a test only when its expected behavior is demonstrably wrong. Do not claim visual finish from source inspection or passing tests alone.
