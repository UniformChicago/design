// Turns the resolved theme (build/theme.mjs) into token values and the CSS that applies them.
//
// CSS applies the three axes in three stages, so no rule has to know more than one axis:
//   1. brand     a brand rule declares, for every token that varies, one companion per mode and contrast
//                (--u-light-color-surface, --u-dark-more-color-surface, …);
//   2. mode      a mode rule points each token at its mode's companion and keeps the more-contrast
//                companion beside it (--u-color-surface: var(--u-light-color-surface);
//                --u-more-color-surface: var(--u-light-more-color-surface));
//   3. contrast  a more-contrast rule points each token at its more companion.
// Every rule matches the root, every .u-root and every element that carries data-u-theme, data-u-brand
// or data-u-contrast, so var() always resolves on the element that declared it and a subtree can change
// any axis. Companions are internal: they are listed in the registry output as such and never in the
// public custom-property list.
import { cssColor, MODES, CONTRASTS } from "./theme.mjs";
import { remScaled } from "./type.mjs";

export const R_DESC = ".u-root, [data-u-theme], [data-u-brand], [data-u-contrast]";
export const R_ALL = `:root, ${R_DESC}`;

const GENERIC = new Set(["serif", "sans-serif", "monospace", "ui-monospace", "ui-sans-serif", "system-ui"]);
const fontList = (list) => list.map((f) => (GENERIC.has(f) || !/\s/.test(f) ? f : `"${f}"`)).join(", ");

const basePath = (base, path) => {
  const parts = path.split(".");
  let node = base;
  let type;
  for (const p of parts) {
    if (node?.$type) type = node.$type;
    node = node?.[p];
  }
  if (!node || !("$value" in node)) throw new Error(`base.tokens.json has no ${path}`);
  return { node, type: node.$type || type };
};

const round = (x, n = 4) => +x.toFixed(n);
export const dtcgColor = ({ rgb, alpha = 1 }) => {
  const hex = cssColor({ rgb, alpha: 1 });
  return {
    colorSpace: "srgb",
    components: rgb.map((c) => round(c)),
    ...(alpha < 1 ? { alpha: round(alpha, 3) } : {}),
    hex,
  };
};

// Every registry token as { css, dtcg } for one combination. Derived tokens carry their CSS expression.
export function tokenValue(sources, model, path, brand, mode, level) {
  const role = sources.registry.roles[path];
  if (!role) throw new Error(`Unknown token ${path}`);
  const solved = model.combos[brand][mode][level];
  if (role.derived?.alias) {
    const target = sources.registry.roles[role.derived.alias];
    return {
      css: `var(${target.css})`,
      dtcg: tokenValue(sources, model, role.derived.alias, brand, mode, level).dtcg,
      alias: role.derived.alias,
    };
  }
  if (role.derived) {
    const color = sources.registry.roles[role.derived.color];
    const opacity = sources.registry.roles[role.derived.opacity];
    const base = solved[role.derived.color.slice("color.".length)];
    const amount = model.states[role.derived.opacity.slice("state.".length)][mode];
    return {
      css: `color-mix(in srgb, var(${color.css}) calc(var(${opacity.css}) * 100%), transparent)`,
      dtcg: dtcgColor({ rgb: base.rgb, alpha: amount * (base.alpha ?? 1) }),
    };
  }
  if (path.startsWith("color.")) {
    const value = solved[path.slice("color.".length)];
    return { css: cssColor(value), dtcg: dtcgColor(value), solved: value };
  }
  if (path === "color-scheme") return { css: mode, dtcg: null };
  if (path.startsWith("state.") && role.type === "number" && model.states[path.slice("state.".length)]) {
    const amount = model.states[path.slice("state.".length)][mode];
    return { css: String(amount), dtcg: amount };
  }
  if (path.startsWith("glass.tint-alpha-")) {
    const amount = solved.__glass[path.slice("glass.tint-alpha-".length)];
    return { css: String(amount), dtcg: amount };
  }
  const { node, type } = basePath(sources.base, path);
  const v = node.$value;
  if (type === "fontFamily") return { css: Array.isArray(v) ? fontList(v) : v, dtcg: v };
  // Type sizes respect the reader's default size (rem) and the host's --u-rem-scale; JavaScript and Python
  // consumers get the plain rem value.
  if (type === "dimension" && role.category === "font-size" && v.unit === "rem")
    return { css: remScaled(v.value), dtcg: v, plain: `${v.value}rem` };
  if (type === "dimension") return { css: `${v.value}${v.unit}`, dtcg: v };
  if (type === "number") return { css: `${v}${role.unit || ""}`, dtcg: v };
  if (type === "duration") return { css: `${v.value}${v.unit}`, dtcg: v };
  if (type === "cubicBezier") return { css: `cubic-bezier(${v.join(", ")})`, dtcg: v };
  if (type === "shadow") {
    const dim = (d) => (d.value === 0 ? "0" : `${d.value}${d.unit}`);
    const layers = (Array.isArray(v) ? v : [v]).map(
      (l) =>
        `${l.inset ? "inset " : ""}${[l.offsetX, l.offsetY, l.blur, l.spread].map(dim).join(" ")} ${cssColor({ rgb: l.color.components, alpha: l.color.alpha ?? 1 })}`,
    );
    return { css: layers.join(", "), dtcg: v };
  }
  throw new Error(`${path}: no CSS form for type ${type}`);
}

// Optional brand fields beyond color: a corner radius per step and a display face. They apply only
// under the brand's own attribute, so they are emitted with the brand stage and are not part of the
// role registry or the DTCG files.
const EXTRAS = new WeakMap(); // table → { brand: declarations }
export function brandExtras(sources, brand) {
  const { radius, display } = sources.brands[brand];
  return [
    ...Object.entries(radius || {}).map(([step, px]) => `--u-radius-${step}: ${px}px;`),
    ...(display ? [`--u-font-display: ${fontList([...display, "var(--u-font-sans)"])};`] : []),
  ];
}

// Values of every token across the matrix, plus which axes each one actually varies on.
export function tokenTable(sources, model) {
  const { registry } = sources;
  const table = {};
  for (const path of Object.keys(registry.roles)) {
    const role = registry.roles[path];
    const values = {};
    for (const b of model.brands)
      for (const m of MODES)
        for (const c of CONTRASTS)
          ((values[b] ??= {})[m] ??= {})[c] = tokenValue(sources, model, path, b, m, c);
    const first = values[model.brands[0]].light.standard.css;
    // Derived tokens share one CSS expression, so their variation is read from the resolved values.
    const css = (b, m, c) => (role.derived ? JSON.stringify(values[b][m][c].dtcg) : values[b][m][c].css);
    const varies = {
      brand: model.brands.some((b) =>
        MODES.some((m) => CONTRASTS.some((c) => css(b, m, c) !== css(model.brands[0], m, c))),
      ),
      mode: model.brands.some((b) => CONTRASTS.some((c) => css(b, "dark", c) !== css(b, "light", c))),
      contrast: model.brands.some((b) => MODES.some((m) => css(b, m, "more") !== css(b, m, "standard"))),
    };
    for (const axis of Object.keys(varies))
      if (varies[axis] && !role.axes.includes(axis))
        throw new Error(`${path} varies by ${axis}, which the registry does not allow`);
    const derived = Boolean(role.derived);
    const constant = !varies.brand && !varies.mode && !varies.contrast;
    table[path] = { role, values, varies, derived, constant, first };
  }
  EXTRAS.set(table, Object.fromEntries(model.brands.map((b) => [b, brandExtras(sources, b)])));
  return table;
}

const prefix = (mode, more) => `--u-${mode}${more ? "-more" : ""}-`;
const bare = (css) => css.slice("--u-".length);
const block = (selector, decls) =>
  decls.length ? `${selector} {\n${decls.map((d) => `  ${d}`).join("\n")}\n}\n` : "";

// Companion declarations for one brand: every token that varies by brand.
export function brandDeclarations(table, brand) {
  const out = [];
  for (const { role, values, varies, derived } of Object.values(table)) {
    if (derived || !varies.brand) continue;
    for (const m of MODES) {
      out.push(`${prefix(m, false)}${bare(role.css)}: ${values[brand][m].standard.css};`);
      if (varies.contrast) out.push(`${prefix(m, true)}${bare(role.css)}: ${values[brand][m].more.css};`);
    }
  }
  return [...out, ...(EXTRAS.get(table)?.[brand] || [])];
}

// Internal companion names, so the catalog can keep them out of the public list.
export function companionNames(table) {
  const names = [];
  for (const { role, varies, derived } of Object.values(table)) {
    if (derived || (!varies.brand && !varies.mode && !varies.contrast)) continue;
    if (varies.contrast) names.push(`--u-more-${bare(role.css)}`);
    if (varies.brand)
      for (const m of MODES) {
        names.push(`${prefix(m, false)}${bare(role.css)}`);
        if (varies.contrast) names.push(`${prefix(m, true)}${bare(role.css)}`);
      }
  }
  return names.sort();
}

const modeDeclarations = (table, mode, defaultBrand) => {
  const out = [];
  for (const { role, values, varies, derived } of Object.values(table)) {
    if (derived || (!varies.brand && !varies.mode && !varies.contrast)) continue;
    const name = bare(role.css);
    if (varies.brand) {
      out.push(`${role.css}: var(${prefix(mode, false)}${name});`);
      if (varies.contrast) out.push(`--u-more-${name}: var(${prefix(mode, true)}${name});`);
    } else {
      out.push(`${role.css}: ${values[defaultBrand][mode].standard.css};`);
      if (varies.contrast) out.push(`--u-more-${name}: ${values[defaultBrand][mode].more.css};`);
    }
  }
  return out;
};

const contrastDeclarations = (table) =>
  Object.values(table)
    .filter(({ varies, derived }) => !derived && varies.contrast)
    .map(({ role }) => `${role.css}: var(--u-more-${bare(role.css)});`);

// The core token CSS: constants, the default brand, the three mode forms, more contrast and derived
// tokens. Brand-specific stylesheets add only a brand-stage rule (brandCss).
export function themeCss(table, defaultBrand) {
  const constants = Object.values(table)
    .filter((t) => t.constant && !t.derived)
    .map((t) => `${t.role.css}: ${t.first};`);
  const derived = Object.values(table)
    .filter((t) => t.derived)
    .map((t) => `${t.role.css}: ${t.values[defaultBrand].light.standard.css};`);
  const light = modeDeclarations(table, "light", defaultBrand);
  const dark = modeDeclarations(table, "dark", defaultBrand);
  const more = contrastDeclarations(table);
  const indent = (css) => css.replace(/^(?=.)/gm, "  ");
  // Reduced motion: every duration the registry marks "reduced" resolves to its reduced value (instant), so
  // transitions and animations written with the tokens stop moving without any component knowing.
  const reduced = Object.values(table)
    .filter((t) => t.role.reduced)
    .map((t) => `${t.role.css}: ${t.role.reduced};`);
  return [
    block(":where(:root, .u-root)", constants),
    block(
      `:where(${R_ALL}),\n[data-u-brand="${defaultBrand}"] :where(${R_DESC}),\n[data-u-brand="${defaultBrand}"][data-u-brand]`,
      brandDeclarations(table, defaultBrand),
    ),
    block(":where(:root, .u-root, [data-u-brand], [data-u-contrast])", light),
    `@media (prefers-color-scheme: dark) {\n${indent(block(":where(:root, .u-root, [data-u-brand], [data-u-contrast])", dark))}}\n`,
    block(
      ':where([data-u-theme="dark"] :is(.u-root, [data-u-brand], [data-u-contrast])),\n[data-u-theme="dark"]',
      dark,
    ),
    block(
      ':where([data-u-theme="light"] :is(.u-root, [data-u-brand], [data-u-contrast])),\n[data-u-theme="light"]',
      light,
    ),
    `@media (prefers-contrast: more) {\n${indent(block(`:is(${R_ALL})`, more))}}\n`,
    block(`[data-u-contrast="more"],\n[data-u-contrast="more"] :where(${R_DESC})`, more),
    block(`:where(${R_ALL})`, derived),
    `@media (prefers-reduced-motion: reduce) {\n${indent(block(`:where(${R_ALL})`, reduced))}}\n`,
  ].join("");
}

// A brand stylesheet: the brand stage only, active under data-u-brand="<brand>". With `everywhere`, the
// same declarations apply to the whole document without the attribute (used by the Playground preview,
// whose page cannot load a further stylesheet).
export function brandCss(table, brand, { everywhere = false } = {}) {
  const selector = everywhere
    ? `:where(${R_ALL})`
    : `[data-u-brand="${brand}"] :where(${R_DESC}),\n[data-u-brand="${brand}"][data-u-brand]`;
  return block(selector, brandDeclarations(table, brand));
}

// Pre-1.0 custom properties as aliases of their new names, declared wherever the roles are.
export function aliasCss(renames) {
  const decls = Object.entries(renames.customProperties || {})
    .filter(([old]) => old.startsWith("--u-"))
    .map(([old, now]) => `${old}: var(${now});`);
  return block(`:where(${R_ALL})`, decls);
}

const plainValue = (role, v) => {
  if (v.dtcg && typeof v.dtcg === "object" && "colorSpace" in v.dtcg)
    return cssColor({ rgb: v.dtcg.components, alpha: v.dtcg.alpha ?? 1 });
  if (typeof v.dtcg === "number" && !role.unit) return v.dtcg;
  return v.plain ?? v.css;
};

// Plain values for JavaScript, TypeScript and Python consumers.
export function plainTokens(sources, model, table, { palettes = true } = {}) {
  const constants = {};
  for (const [path, t] of Object.entries(table)) {
    if (!t.constant || t.derived) continue;
    const [group, name] = path.split(".");
    if (name === undefined) continue;
    (constants[group] ??= {})[name] = plainValue(t.role, t.values[model.brands[0]].light.standard);
  }
  const themes = {};
  for (const b of model.brands)
    for (const m of MODES)
      for (const c of CONTRASTS) {
        const out = {};
        for (const [path, t] of Object.entries(table)) {
          if (t.constant && !t.derived) continue;
          const v = t.values[b][m][c];
          const value = plainValue(t.role, v);
          if (path === "color-scheme") out.colorScheme = value;
          else {
            const [group, name] = path.split(".");
            (out[group] ??= {})[name] = value;
          }
        }
        ((themes[b] ??= {})[m] ??= {})[c] = out;
      }
  const result = {
    ...constants,
    color: themes[model.brands[0]].light.standard.color,
    themes,
  };
  if (palettes) {
    result.palettes = {};
    for (const b of model.brands)
      for (const [name, palette] of Object.entries(model.palettes[b])) {
        const group = palette.system ? "system" : b;
        (result.palettes[group] ??= {})[name] = Object.fromEntries(
          Object.entries(palette.tones).map(([tone, step]) => [tone, step.hex]),
        );
      }
  }
  return result;
}
