# Shared system changes

Use for shared decisions and recurring needs. Locate the earliest owner: page composition, component, behavior, semantic token, catalog or guidance. A single foundational defect can justify a shared fix; a local preference usually cannot.

Search affected consumers before changing public contracts. An implementation request authorizes the scoped change; a request to capture an idea produces a proposal. Use the project's issue/decision location only for concrete findings, not automatic reports after every page edit.

A useful proposal states the problem, observed evidence, owner, smallest change, consumers, compatibility implications and verification. Distinguish inference, proposed work and accepted decisions. Keep private product context out of public records.

For implementation, update canonical source, contract/example and checks at the owning layer; rebuild distribution and verify affected consumers. Use [Adoption](adoption.md) for copied/exported interfaces. Follow compatibility rules; publishing remains separate.

In Uniform, shared shape changes follow `docs/corners.md`: consume the existing corner policy, preserve
the rounded fallback and zero/full geometry, and derive nested radii after scaling the authored token.
Components own paired corners; pages own outer frames and flush joins. Inspect both native smooth and
fallback rendering. A local page preference does not justify another corner primitive.

Change this skill only when its decisions need to change. Put specialized guidance in the relevant reference and keep routing short. Evaluate a realistic affected task and a case where the guidance should remain inactive before claiming improvement.
