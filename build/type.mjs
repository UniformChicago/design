// Type tokens and fallback faces, generated from the `type` block of tokens/system.json.
//
//   font-size       rem values on one ratio, anchored at the body size (1rem); display sizes are the 6th,
//                   10th, 14th and 18th powers of the ratio above the anchor. The CSS form multiplies by --u-rem-scale.
//   letter-spacing  three values in em.
//   line-height     unitless values.
//   fallback faces size-adjust and ascent/descent/line-gap overrides computed from measured metrics, so a
//                   local font stands in for the web font at the same text width and line box.

const round = (x, places = 4) => +x.toFixed(places);

// The CSS form of a font-size token: rem multiplied by a host-settable scale. A host whose root font size
// is 62.5% sets --u-rem-scale: 1.6 (or 16/10) to restore the reader's default size.
export const remScaled = (rem) => `calc(var(--u-rem-scale, 1) * ${rem}rem)`;

export function typeScale(type) {
  const { ratio, anchor, steps, display, floor } = type;
  const size = (power) => round(anchor.rem * ratio ** power);
  const text = {};
  for (const [name, power] of Object.entries(steps)) if (name !== "$description") text[name] = size(power);
  const displaySizes = {};
  for (const [name, power] of Object.entries(display))
    if (name !== "$description") displaySizes[`display-${name}`] = size(power);
  const all = { ...text, ...displaySizes };
  for (const [name, rem] of Object.entries(all))
    if (rem < floor.rem)
      throw new Error(`type: font-size ${name} is ${rem}rem, below the ${floor.rem}rem floor`);
  if (text[anchor.step] !== anchor.rem)
    throw new Error(`type: the anchor step ${anchor.step} is not ${anchor.rem}rem`);
  return all;
}

// DTCG nodes merged into the base tokens at load time.
export function typeBase(system) {
  const { type } = system;
  const sizes = typeScale(type);
  const group = (entries, make) =>
    Object.fromEntries(
      Object.entries(entries)
        .filter(([name]) => name !== "$description")
        .map(([name, v]) => [name, make(v)]),
    );
  return {
    "font-size": {
      $type: "dimension",
      ...group(sizes, (rem) => ({ $value: { value: rem, unit: "rem" } })),
    },
    "letter-spacing": { $type: "number", ...group(type.letterSpacing, (v) => ({ $value: v })) },
    "line-height": { $type: "number", ...group(type.lineHeight, (v) => ({ $value: v })) },
  };
}

// Pixel size of a scale step at the browser default (16px) and its scale exponent, for the docs and lint.
export const pxAtDefault = (rem) => round(rem * 16, 2);

const pct = (x) => `${round(x * 100, 2)}%`;

// @font-face rules for the metric-matched fallbacks. Order matters in the font stack: the Android
// fallback (local Roboto) comes before the Apple/Windows one (local Arial), so each platform finds its own.
export function fallbackFaces(system) {
  const rules = [];
  for (const kind of ["sans", "mono"]) {
    const spec = system.type.fallbacks[kind];
    for (const fallback of spec.fallbacks)
      for (const [weight, metrics] of Object.entries(fallback.weights)) {
        const target = spec.weights[weight];
        const adjust = target.avgWidth / metrics.avgWidth;
        const sources = (metrics.local || fallback.local).map((name) => `local("${name}")`).join(", ");
        rules.push(
          [
            "@font-face {",
            `  font-family: "${fallback.name}";`,
            `  font-weight: ${target.range || weight};`,
            "  font-style: normal;",
            `  src: ${sources};`,
            `  size-adjust: ${pct(adjust)};`,
            `  ascent-override: ${pct(spec.ascent / spec.unitsPerEm / adjust)};`,
            `  descent-override: ${pct(spec.descent / spec.unitsPerEm / adjust)};`,
            `  line-gap-override: ${pct(spec.lineGap / spec.unitsPerEm / adjust)};`,
            "}",
          ].join("\n"),
        );
      }
  }
  return rules.join("\n");
}
