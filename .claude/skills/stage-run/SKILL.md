---
name: stage-run
description: Plan and run one build stage with parallel agents: assign file ownership, start each task on its own branch and worktree, gate every branch, and merge only verified work. Use when the integrator runs a stage of the build.
---

# Stage run

The integrator plans, assigns, merges and gates. Agents build.

## Plan

1. List the stage's tasks with ids `stage-N-of-8/<short-name>`. Skip any task already merged:
   `npm run ledger -- done <task> --into <integration-branch>` exits 0 when it is.
2. Give every task an owned file list. Two parallel tasks never own the same file. Shared files (`build/`,
   `tokens/`, `scripts/`, `package.json`, `playwright.config.mjs`, `catalog/meta.json`) stay with the integrator.
   Run tasks that would share a file in sequence.
3. Run 4 to 8 tasks at once at most. Match the model to the work: the strongest for schemas, the color engine and
   integration; a mid-tier model for components; a light model for mechanical checks.

## Run

4. `npm run ledger -- start <task> --into <integration-branch>` creates the task branch at the integration tip and
   keeps any previous attempt under `refs/attempts/<task>/<n>`.
5. Start each `component-builder` agent in its own git worktree on its task branch, with the task brief (owned
   files, acceptance criteria, relevant spec section) first and volatile detail last.
6. Every commit ends with the trailer `Task-Id: <task>` in its final paragraph.

## Merge

7. Before review, confirm the branch reverts nothing: `git diff --stat <integration-branch> <task>` lists only the task's files.
   Run the `gatekeeper` agent on the branch. It must report every gate passing.
8. `npm run ledger -- verify <task>`, then `npm run ledger -- merge <task> --into <integration-branch>`. The merge
   fast-forwards only when the branch already contains the current integration tip; otherwise rebase and gate
   again.
9. After each merge run the `component-gate` skill on the integration branch.
10. At the end of the stage run the `panel-review` skill. Stop at human checkpoints (device passes, publishing).
