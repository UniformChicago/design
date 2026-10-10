---
name: panel-review
description: Run the five-lens design review (typography and wayfinding, function and data honesty, platform systems and tokens, governance and adoption, interaction and usability) on a stage, component or change. Use at the end of a build stage or before promoting a component to stable.
---

# Panel review

1. Define the scope: the commit range (`git log <base>..HEAD`), the components touched and the checklist items
   they claim.
2. Start the five reviewers in parallel, each with the same scope and nothing else: `panel-typography`,
   `panel-honesty`, `panel-systems`, `panel-governance`, `panel-interaction` (in `.claude/agents/`). Tools
   without subagents can run the five briefs in turn.
3. Each reviewer returns findings as: severity (blocker, major, minor), the file and line or page, what is wrong,
   the evidence, and a concrete fix. Opinions without evidence are dropped.
4. Merge duplicates, keep the most severe rating, and check every factual claim against the repository before
   acting. A blocker stops the stage until it is fixed and re-reviewed.
5. Record the outcome in the stage's merge commit: findings fixed, findings deferred with reason.
