# Floor plans

Create or repair editable architectural SVG illustrations that remain legible in the actual card, viewer and room-hotspot contexts. Preserve the represented property's layout and room IDs across related media.

## Geometry

Establish the source dimensions, scale and orientation before drafting. Use proportional wall thickness, fixtures and openings; pixels are drawing units, not fixed physical clearances. Label fictional or approximate plans accordingly. Do not invent measurements or present an illustration as a verified architectural survey.

Break walls at doors and cased openings. Door leaves and swing arcs share a hinge and respect the illustrated operation; avoid collisions with walls, fixtures, furniture and stairs. Give stairs coherent treads, landings and direction labels. Place wet fixtures, counters and circulation plausibly, using supplied dimensions rather than universal example sizes.

## SVG authoring contract

Use a viewBox, inherited `currentColor` or approved tokens, and these layer IDs when using the packaged geometric checker:

- `rooms-floor-layer`: one shape per `room-<id>` group; no nested room groups.
- `architectural-fixtures`: counters, plumbing fixtures, stairs and built-ins.
- `doors`: leaves and swing arcs.
- `windows`: glazing and frames.
- `walls`: structural segments with explicit opening gaps.

Keep labels readable and interactive rooms connected to the actual room data. Follow the owning hotspot contract for accessible names, keyboard access and focus. Maintain an intelligible text alternative; the picture alone cannot carry all property facts.

## Check

```sh
node <skill-dir>/scripts/floorplan-check.mjs plan.svg --json
```

The zero-dependency helper checks its documented SVG subset for geometric conflicts. Review findings against the actual drawing; its discretized geometry is not a building-code or dimensional certification. Inspect the plan at thumbnail and viewer sizes in both themes, then exercise any room/gallery links. Optional `--overlay <dir>` output is for local inspection, not a production layer.
