# Corners

The shared corner policy uses native `corner-shape: squircle` where supported, with ordinary rounded
corners elsewhere. This is a smooth, iPad-like treatment, not a reproduction of Apple's corner geometry.
It needs no script, mask, SVG or extra markup. Radius tokens remain the nominal design scale and brand
overrides remain effective.

## Shared policy and surface ownership

`--u-corner-shape` is `round` and `--u-corner-scale` is `1` by default. Inside
`@supports (corner-shape: squircle)` they become `squircle` and `2`. The larger native radius compensates
optically for the squircle's tighter curvature at the same numeric radius. It is a shared rendering
policy, not a second brand radius scale or an exact visual equivalence between browsers.

Components consume the scale once for finite, rounded edges and apply `corner-shape` only inside the
support query. Their sources own shape variants, clipping, borders and nested parts. Pages own outer
frames and flush media joins. Do not add `.u-corner` to a component as a repair: its utility layer can
override the component's anatomy. Material utilities such as glass consume the component's resolved
radius rather than scale it again.

For an otherwise unstyled surface, `.u-corner` supplies the default `md` geometry. An adopter stylesheet
can supply `--u-corner-radius`, an already resolved length or radius shorthand:

```css
.example-frame {
  --u-corner-radius: calc(var(--u-radius-lg) * var(--u-corner-scale));
}
```

```html
<section class="example-frame u-corner">…</section>
```

Keep `--u-corner-radius` local to its owning surface. It inherits like other custom properties: a nested
`.u-corner` needs its own value when its geometry differs. No universal selector smooths every element.
`u-corner--round` sets both round-region policy properties; `u-corner--square` sets a zero resolved
radius. Use these modifiers with `.u-corner`. They do not add a fill, border, padding or dimensions.

## Nested corners

Choose one geometry owner and derive the other edge from its **effective** radius. For an outer radius
`R`, physical border width `B` and padding or gap `I`, use an inner radius `max(0px, R - B - I)`.
When the inner edge owns the design, derive the outer radius as `R + I + B`. Scale the authored token
before adding or subtracting those physical distances; never multiply the whole expression afterward.

```css
.example-frame {
  --u-example-inset: var(--u-space-2);
  --u-example-border: 1px;
  --u-example-inner-radius: calc(var(--u-radius-lg) * var(--u-corner-scale));
  --u-corner-radius: calc(var(--u-example-inner-radius) + var(--u-example-inset) + var(--u-example-border));
  padding: var(--u-example-inset);
  border: var(--u-example-border) solid var(--u-color-border);
}

.example-frame > .example-media {
  --u-corner-radius: var(--u-example-inner-radius);
}
```

Both surfaces use `.u-corner`. The frame owns its inset and border; the media does not repeat them.
This nesting example requires the companion adopter CSS shown above; no frame anatomy is implicit in
the utility, and docs canvas styles are not part of the exported primitive.
Subtracting radii gives concentric circular arcs in the rounded fallback where CSS radius clamping does
not intervene. Native squircles are superellipses: this arithmetic coordinates their visual rhythm but
does **not** produce an exact constant-width offset curve. Inspect the actual nested result, especially
at narrow dimensions where the browser reduces overlapping radii. Box shadows, outlines and strokes
also need rendered inspection; border radius alone cannot establish their perceived alignment.

## Square edges and circles

Zero remains zero, including per-corner zeros on flush joins and sheet edges. Do not replace the `full`
token with a scaled finite radius. Circle owners explicitly use `round` inside the same support
query, keeping the brand dot, loading spinners and native control thumbs geometrically round. Rectangular controls use the shared smooth
corner primitive, including search fields, switches, progress tracks, avatars, timeline markers and segmented controls.
For an authored round region set both policy properties:

```css
.example-round-region {
  --u-corner-shape: round;
  --u-corner-scale: 1;
}
```

For an isolated full-radius utility surface, combine that region policy with
`--u-corner-radius: var(--u-radius-full)`. A zero radius needs no smoothing adjustment; keep any other
edges under their owner.

## Review

Review a supporting browser and the rounded fallback in light and dark themes at phone and desktop
sizes. Check nested frame gaps and borders, selected segments, glass integrations, flush edges, circles,
clipping and focus visibility. Source checks verify the support guard and ownership contract;
only rendering establishes the resulting silhouette. See [the checklist](quality-checklists.md) and
[the radius assignments](tokens.md#shape-and-elevation).
