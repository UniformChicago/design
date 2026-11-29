// Turns the resolved theme (build/theme-engine.mjs) into token values and the CSS that applies them.
//
// CSS applies the three axes by inheritance, so the nearest ancestor that sets an axis always wins,
// whatever the nesting order and whatever order the stylesheets load in:
//   1. brand     a brand rule declares, for every token that varies, one companion per mode and contrast
//                (--u-light-color-surface, --u-dark-more-color-surface, …) on :root and on the element that
//                names the brand; descendants inherit them from the nearest one;
//   2. mode and  two pairs of space toggles (--u-mode-light/--u-mode-dark, --u-contrast-standard/
//      contrast  --u-contrast-more) are set on :root from the device and on every element that sets
//                data-u-theme or data-u-contrast; descendants inherit them from the nearest one. The
//                toggle of the active value is an empty value and the other one is the guaranteed-invalid
//                initial value, so var(--u-mode-dark, <light value>) yields the light value only in light
//                mode, and var(--u-mode-light, <dark value>) yields the dark value only in dark mode;
//   3. roles     one rule on the root, every .u-root and every element that sets an axis picks each
//                token's value with the toggles: --u-color-surface: var(--u-mode-dark, …light…)
//                var(--u-mode-light, …dark…). It is evaluated again wherever an axis changes, so a subtree
//                can change any axis.
// Companions and toggles are internal: they are listed in the registry output as such and never in the
// public custom-property list.
import { cssColor, MODES, CONTRASTS } from "./theme-engine.mjs";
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
  if (path === "glass.tint") {
    const value = solved.__glass.tint;
    return { css: cssColor(value), dtcg: dtcgColor(value), solved: value };
  }
  if (/^glass\.tint-(alpha|sheen)-/.test(path)) {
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

// Every brand boundary owns its complete supported radius scale, including missing-step defaults.
// Optional display faces retain their existing inherited behavior. These extras are emitted with the
// brand stage; custom overrides are not part of the role registry or the DTCG files.
const EXTRAS = new WeakMap(); // table → { brand: declarations }
export function brandExtras(sources, brand) {
  const { radius, display } = sources.brands[brand];
  return [
    ...["sm", "md", "lg"].map((step) => {
      const fallback = sources.base.radius[step].$value;
      return `--u-radius-${step}: ${radius?.[step] ?? fallback.value}${fallback.unit};`;
    }),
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
const indent = (css) => css.replace(/^(?=.)/gm, "  ");

// Space toggles, one per axis value. The active value's toggle is an empty value; the others are the
// guaranteed-invalid initial value. Both inherit, so the nearest element that sets an axis decides it.
export const TOGGLES = {
  mode: { light: "--u-mode-light", dark: "--u-mode-dark" },
  contrast: { standard: "--u-contrast-standard", more: "--u-contrast-more" },
};
export const toggles = (axis, value) =>
  Object.entries(TOGGLES[axis]).map(([v, name]) => `${name}: ${v === value ? " " : "initial"};`);

// Tokens on the brand stage: every token whose registry axes include the brand, whether or not the
// shipped brands differ on it, so an adopter's brand (scripts/brand.mjs) can set every one of them. They
// carry a more-contrast companion whenever the registry lets them vary by contrast.
const branded = (t) => !t.derived && t.role.axes.includes("brand");
const moreStaged = (t) => t.role.axes.includes("contrast");

// Companion declarations for one brand: every token on the brand stage, for both modes and levels.
export function brandDeclarations(table, brand) {
  const out = [];
  for (const t of Object.values(table)) {
    if (!branded(t)) continue;
    const { role, values } = t;
    for (const m of MODES) {
      out.push(`${prefix(m, false)}${bare(role.css)}: ${values[brand][m].standard.css};`);
      if (moreStaged(t)) out.push(`${prefix(m, true)}${bare(role.css)}: ${values[brand][m].more.css};`);
    }
  }
  return [...out, ...(EXTRAS.get(table)?.[brand] || [])];
}

// Internal companion and toggle names, so the catalog can keep them out of the public list.
export function companionNames(table) {
  const names = Object.values(TOGGLES).flatMap((axis) => Object.values(axis));
  for (const t of Object.values(table)) {
    if (!branded(t)) continue;
    for (const m of MODES) {
      names.push(`${prefix(m, false)}${bare(t.role.css)}`);
      if (moreStaged(t)) names.push(`${prefix(m, true)}${bare(t.role.css)}`);
    }
  }
  return names.sort();
}

// "Unless <other value>, this value": the expression yields `a` when the axis is `first`, `b` otherwise.
const choose = (axis, [first, a], [second, b]) =>
  a === b ? a : `var(${TOGGLES[axis][second]}, ${a}) var(${TOGGLES[axis][first]}, ${b})`;

// One declaration per token on the brand stage or varying by mode or contrast: the value for the
// inherited brand, mode and contrast.
export function roleDeclarations(table, defaultBrand) {
  const out = [];
  for (const t of Object.values(table)) {
    const { role, values, varies } = t;
    if (t.derived || (!branded(t) && t.constant)) continue;
    const name = bare(role.css);
    const level = (mode) => {
      if (branded(t)) {
        const standard = `var(${prefix(mode, false)}${name})`;
        if (!moreStaged(t)) return standard;
        return choose("contrast", ["standard", standard], ["more", `var(${prefix(mode, true)}${name})`]);
      }
      const { standard, more } = values[defaultBrand][mode];
      return varies.contrast
        ? choose("contrast", ["standard", standard.css], ["more", more.css])
        : standard.css;
    };
    out.push(`${role.css}: ${choose("mode", ["light", level("light")], ["dark", level("dark")])};`);
  }
  return out;
}

const derivedDeclarations = (table, defaultBrand) =>
  Object.values(table)
    .filter((t) => t.derived)
    .map((t) => `${t.role.css}: ${t.values[defaultBrand].light.standard.css};`);

// The role rule's selector: every element where an axis can change, plus the root and every .u-root.
const roleSelector = (extra = []) => `:where(${[R_ALL, ...extra].join(", ")})`;

// The axis rules: device defaults on :root, then the attributes. data-u-contrast="standard" restores the
// standard roles inside a more subtree, but never below the device's need: under prefers-contrast: more
// every element keeps the more-contrast roles.
const axisRules = (attribute = { theme: "data-u-theme", contrast: "data-u-contrast" }) => {
  const rules = [];
  if (attribute.theme)
    for (const mode of MODES) rules.push(block(`[${attribute.theme}="${mode}"]`, toggles("mode", mode)));
  if (attribute.contrast) {
    for (const level of CONTRASTS)
      rules.push(block(`[${attribute.contrast}="${level}"]`, toggles("contrast", level)));
    rules.push(
      `@media (prefers-contrast: more) {\n${indent(block(`[${attribute.contrast}="standard"]`, toggles("contrast", "more")))}}\n`,
    );
  }
  return rules.join("");
};

// Inputs of the compatibility stylesheet, kept from the last themeCss call (build/build.mjs builds the
// theme before compat.css).
let THEME = null;

// The core token CSS: constants, the default brand, the axis toggles, the role rule and derived tokens.
// Brand-specific stylesheets add only a brand-stage rule (brandCss).
export function themeCss(table, defaultBrand) {
  THEME = { table, defaultBrand };
  const constants = Object.values(table)
    .filter((t) => t.constant && !t.derived && !branded(t))
    .map((t) => `${t.role.css}: ${t.first};`);
  // Reduced motion: every duration the registry marks "reduced" resolves to its reduced value (instant), so
  // transitions and animations written with the tokens stop moving without any component knowing.
  const reduced = Object.values(table)
    .filter((t) => t.role.reduced)
    .map((t) => `${t.role.css}: ${t.role.reduced};`);
  return [
    block(":where(:root, .u-root)", constants),
    block(`:where(:root),\n[data-u-brand="${defaultBrand}"]`, brandDeclarations(table, defaultBrand)),
    block(":where(:root)", [...toggles("mode", "light"), ...toggles("contrast", "standard")]),
    `@media (prefers-color-scheme: dark) {\n${indent(block(":where(:root)", toggles("mode", "dark")))}}\n`,
    `@media (prefers-contrast: more) {\n${indent(block(":where(:root)", toggles("contrast", "more")))}}\n`,
    axisRules(),
    block(roleSelector(), [
      ...roleDeclarations(table, defaultBrand),
      ...derivedDeclarations(table, defaultBrand),
    ]),
    `@media (prefers-reduced-motion: reduce) {\n${indent(block(roleSelector(), reduced))}}\n`,
  ].join("");
}

// A brand stylesheet: the brand stage only, active under data-u-brand="<brand>" (the nearest brand wins
// by inheritance). With `everywhere`, the same declarations apply to the whole document without the
// attribute (used by the Playground preview, whose page cannot load a further stylesheet).
export function brandCss(table, brand, { everywhere = false } = {}) {
  const selector = everywhere ? ":where(:root)" : `[data-u-brand="${brand}"]`;
  return block(selector, brandDeclarations(table, brand));
}

// compat.css's token layer: the pre-1.0 theme attribute sets the mode like data-u-theme and the role rule
// is evaluated on it, and pre-1.0 custom properties are aliases of their new names, declared wherever
// the roles are.
export function aliasCss(renames) {
  const old = Object.entries(renames.attributes || {}).find(([, now]) => now === "data-u-theme")?.[0];
  const extra = old ? [`[${old}]`] : [];
  const decls = Object.entries(renames.customProperties || {})
    .filter(([old]) => old.startsWith("--u-"))
    .map(([old, now]) => `${old}: var(${now});`);
  if (old && !THEME) throw new Error("aliasCss: build the theme (themeCss) before compat.css");
  return [
    old ? axisRules({ theme: old }) : "",
    old
      ? block(`:where([${old}])`, [
          ...roleDeclarations(THEME.table, THEME.defaultBrand),
          ...derivedDeclarations(THEME.table, THEME.defaultBrand),
        ])
      : "",
    block(roleSelector(extra), decls),
  ].join("");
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
