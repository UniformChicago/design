---
name: stage-run
description: Integrate a planned Uniform Design build stage using owned tasks, isolated branches and verified merges. Use when coordinating stage work; a small direct task does not require orchestration.
---

# Stage run

Read the durable stage plan and actual git state. Keep tasks, owners, acceptance criteria and status in that plan before starting work. Use IDs `stage-N-of-8/<short-name>` for the existing ledger. Skip completed work with `npm run ledger -- done <task> --into <integration-branch>`.

Parallelize only independent ownership. Default to one worker for shared foundations; use two or three for disjoint tasks when delegation is authorized and useful. Respect the user's cap and available capacity. Merge or close finished branches before accumulating new work. Assign shared files to an explicit owner rather than giving every agent an overlapping list.

`npm run ledger -- start <task> --into <integration-branch>` creates the task branch and preserves an earlier committed attempt under `refs/attempts/`. Inspect and preserve dirty work separately first; the ledger does not save uncommitted files. Use a separate worktree per concurrent task and a brief with owned paths, acceptance criteria and relevant contracts. Commits carry `Task-Id: <task>`.

Before merging, verify the diff contains intended changes, gate the task and review it against the plan. `ledger verify` checks trailers; `ledger merge` permits a fast-forward only when the task includes the current integration tip. Rebase and rerun affected checks when necessary. Trailer checks do not prove implementation correctness or detect every cherry-picked task; inspect patch equivalence before restarting apparently unmerged work.

Run required integration checks, update the durable status and stop at the plan's human checkpoints. Apply review lenses at the stated boundaries. Report blocked checks instead of inventing completion percentages from branch names.
