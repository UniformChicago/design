---
name: release
description: Prepare a verified Uniform Design release and execute authorized release actions. Use for an explicit release task, not ordinary local development.
---

# Release

Read `docs/release-readiness.md`, the current package metadata and the actual release workflow before acting. The workflow is the source of truth for what publishes where; a planned distribution path is not an implemented one.

Prepare a reviewable result first: required checks and device evidence, accurate maturity, changelog, version alignment, compatibility notes and a tested package archive. Use `node scripts/pack.mjs --out <local-directory>` to pack, verify a clean installation and produce checksums. Exercise the documented CLI and starter from that exact artifact. Check package contents, licenses and budgets.

Tagging, pushing, publishing and deployment require release authorization. Local preparation does not imply it. Reuse the tested artifact where the workflow supports it; verify checksums, provenance and the actual release destinations afterward. Never claim npm or CDN availability from a successful local pack.

On retries, verify an existing tag points to the intended commit and an existing artifact matches its checksum. Refuse mismatches rather than moving tags or silently replacing a different release. Report which destinations succeeded and what remains incomplete.
