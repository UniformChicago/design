# Release readiness

Use this checklist for an explicitly authorized release. Local development and package verification do not require publishing.

1. Verify package metadata, lockfile, generated assets and changelog agree. Review public API and migration notes; maturity must match actual evidence.
2. Run the repository gate and required device/assistive-technology checks. Record any missing evidence; passing automation does not establish accessibility conformance or live adoption.
3. Inspect affected pages and the Playground in supported themes and layouts, including errors, recovery and navigation.
4. Verify the exact package archive in a clean consumer: exports, CLI, starter, copied assets, licenses and budgets. Exclude local data, backups, dependencies, research and generated site output.
5. Inspect the current release workflow and its prerequisites. Execute only authorized release actions; never claim a planned npm, CDN or hosting path is already operational.
6. Verify the resulting artifact checksums, provenance and actual destinations. Keep compatibility and security instructions accurate for adopters.

Changing a version or restoring a dependency does not undo a data migration. Starter upgrades and recovery follow the maintained starter guide.
