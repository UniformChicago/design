// DTCG 2025.10: emits the token files and resolver, and validates and resolves them with no dependency.
//   Format module: groups and tokens, $-properties, naming, curly-brace and $ref aliases, type rules.
//   Color module: { colorSpace, components, alpha?, hex? }.
//   Resolver module: { version: "2025.10", sets, modifiers, resolutionOrder }.
import { MODES, CONTRASTS } from "./theme-engine.mjs";
import { dtcgColor } from "./tokens-out.mjs";

export const VERSION = "2025.10";
const EXT = "com.uniformrealestate.design";

// --- Validation ------------------------------------------------------------------------------------

const TOKEN_KEYS = new Set(["$value", "$type", "$description", "$extensions", "$deprecated"]);
const GROUP_KEYS = new Set(["$type", "$description", "$extensions", "$deprecated", "$extends", "$root"]);
const TYPES = new Set([
  "color",
  "dimension",
  "fontFamily",
  "fontWeight",
  "duration",
  "cubicBezier",
  "number",
  "strokeStyle",
  "border",
  "transition",
  "shadow",
  "gradient",
  "typography",
]);
const SPACES = {
  srgb: [
    [0, 1],
    [0, 1],
    [0, 1],
  ],
  "srgb-linear": [
    [0, 1],
    [0, 1],
    [0, 1],
  ],
  hsl: [
    [0, 360],
    [0, 100],
    [0, 100],
  ],
  hwb: [
    [0, 360],
    [0, 100],
    [0, 100],
  ],
  lab: [
    [0, 100],
    [-Infinity, Infinity],
    [-Infinity, Infinity],
  ],
  lch: [
    [0, 100],
    [0, Infinity],
    [0, 360],
  ],
  oklab: [
    [0, 1],
    [-Infinity, Infinity],
    [-Infinity, Infinity],
  ],
  oklch: [
    [0, 1],
    [0, Infinity],
    [0, 360],
  ],
  "display-p3": [
    [0, 1],
    [0, 1],
    [0, 1],
  ],
  "a98-rgb": [
    [0, 1],
    [0, 1],
    [0, 1],
  ],
  "prophoto-rgb": [
    [0, 1],
    [0, 1],
    [0, 1],
  ],
  rec2020: [
    [0, 1],
    [0, 1],
    [0, 1],
  ],
  "xyz-d65": [
    [0, 1],
    [0, 1],
    [0, 1],
  ],
  "xyz-d50": [
    [0, 1],
    [0, 1],
    [0, 1],
  ],
};
const WEIGHTS = new Set([
  "thin",
  "hairline",
  "extra-light",
  "ultra-light",
  "light",
  "normal",
  "regular",
  "book",
  "medium",
  "semi-bold",
  "demi-bold",
  "bold",
  "extra-bold",
  "ultra-bold",
  "black",
  "heavy",
  "extra-black",
  "ultra-black",
]);
const STROKES = new Set(["solid", "dashed", "dotted", "double", "groove", "ridge", "outset", "inset"]);
const ALIAS = /^\{([^{}$][^{}]*)\}$/;
const isAlias = (v) =>
  (typeof v === "string" && ALIAS.test(v)) || (v && typeof v === "object" && typeof v.$ref === "string");
const isObject = (v) => v && typeof v === "object" && !Array.isArray(v);
const only = (value, keys, where, errors) => {
  for (const k of Object.keys(value))
    if (!keys.includes(k)) errors.push(`${where}: unexpected property ${k}`);
};
const num = (v) => typeof v === "number" && Number.isFinite(v);

// Checks one $value against its type. Sub-values of composite types may be aliases.
export function checkValue(type, value, where, errors) {
  if (isAlias(value)) return;
  const sub = (t, v, w) => checkValue(t, v, w, errors);
  switch (type) {
    case "color": {
      if (!isObject(value)) return errors.push(`${where}: a color is an object`);
      only(value, ["colorSpace", "components", "alpha", "hex"], where, errors);
      const ranges = SPACES[value.colorSpace];
      if (!ranges) return errors.push(`${where}: unknown colorSpace ${value.colorSpace}`);
      if (!Array.isArray(value.components) || value.components.length !== 3)
        return errors.push(`${where}: components must be an array of 3`);
      value.components.forEach((c, i) => {
        if (c === "none") return;
        const [lo, hi] = ranges[i];
        if (!num(c)) errors.push(`${where}: component ${i} must be a number or "none"`);
        else if (c < lo || (hi === 360 ? c >= hi : c > hi))
          errors.push(`${where}: component ${i} (${c}) out of range`);
      });
      if ("alpha" in value && (!num(value.alpha) || value.alpha < 0 || value.alpha > 1))
        errors.push(`${where}: alpha must be a number from 0 to 1`);
      if ("hex" in value && !/^#[0-9a-fA-F]{6}$/.test(value.hex))
        errors.push(`${where}: hex must be 6-digit CSS hex`);
      return;
    }
    case "dimension":
    case "duration": {
      if (!isObject(value)) return errors.push(`${where}: a ${type} is { value, unit }`);
      only(value, ["value", "unit"], where, errors);
      if (!num(value.value)) errors.push(`${where}: value must be a number`);
      const units = type === "dimension" ? ["px", "rem"] : ["ms", "s"];
      if (!units.includes(value.unit)) errors.push(`${where}: unit must be ${units.join(" or ")}`);
      return;
    }
    case "fontFamily":
      if (typeof value === "string" && value) return;
      if (Array.isArray(value) && value.length && value.every((f) => typeof f === "string" && f)) return;
      return errors.push(`${where}: a fontFamily is a string or an array of strings`);
    case "fontWeight":
      if (num(value) && value >= 1 && value <= 1000) return;
      if (WEIGHTS.has(value)) return;
      return errors.push(`${where}: a fontWeight is 1-1000 or a weight keyword`);
    case "number":
      if (!num(value)) errors.push(`${where}: a number token's value is a number`);
      return;
    case "cubicBezier":
      if (!Array.isArray(value) || value.length !== 4 || !value.every(num))
        return errors.push(`${where}: a cubicBezier is 4 numbers`);
      if (value[0] < 0 || value[0] > 1 || value[2] < 0 || value[2] > 1)
        errors.push(`${where}: cubicBezier x values must be within 0 and 1`);
      return;
    case "strokeStyle":
      if (STROKES.has(value)) return;
      if (!isObject(value)) return errors.push(`${where}: unknown stroke style`);
      only(value, ["dashArray", "lineCap"], where, errors);
      if (!Array.isArray(value.dashArray)) errors.push(`${where}: dashArray must be an array`);
      else value.dashArray.forEach((d, i) => sub("dimension", d, `${where}.dashArray[${i}]`));
      if (!["round", "butt", "square"].includes(value.lineCap)) errors.push(`${where}: unknown lineCap`);
      return;
    case "border":
      if (!isObject(value)) return errors.push(`${where}: a border is an object`);
      only(value, ["color", "width", "style"], where, errors);
      sub("color", value.color, `${where}.color`);
      sub("dimension", value.width, `${where}.width`);
      sub("strokeStyle", value.style, `${where}.style`);
      return;
    case "transition":
      if (!isObject(value)) return errors.push(`${where}: a transition is an object`);
      only(value, ["duration", "delay", "timingFunction"], where, errors);
      sub("duration", value.duration, `${where}.duration`);
      sub("duration", value.delay, `${where}.delay`);
      sub("cubicBezier", value.timingFunction, `${where}.timingFunction`);
      return;
    case "shadow": {
      const layers = Array.isArray(value) ? value : [value];
      layers.forEach((layer, i) => {
        const w = Array.isArray(value) ? `${where}[${i}]` : where;
        if (isAlias(layer)) return;
        if (!isObject(layer)) return errors.push(`${w}: a shadow is an object`);
        only(layer, ["color", "offsetX", "offsetY", "blur", "spread", "inset"], w, errors);
        sub("color", layer.color, `${w}.color`);
        for (const k of ["offsetX", "offsetY", "blur", "spread"]) sub("dimension", layer[k], `${w}.${k}`);
        if ("inset" in layer && typeof layer.inset !== "boolean") errors.push(`${w}: inset must be boolean`);
      });
      return;
    }
    case "gradient":
      if (!Array.isArray(value)) return errors.push(`${where}: a gradient is an array of stops`);
      value.forEach((stop, i) => {
        if (isAlias(stop)) return;
        if (!isObject(stop)) return errors.push(`${where}[${i}]: a stop is an object`);
        only(stop, ["color", "position"], `${where}[${i}]`, errors);
        sub("color", stop.color, `${where}[${i}].color`);
        if (!isAlias(stop.position) && (!num(stop.position) || stop.position < 0 || stop.position > 1))
          errors.push(`${where}[${i}]: position must be within 0 and 1`);
      });
      return;
    case "typography":
      if (!isObject(value)) return errors.push(`${where}: a typography value is an object`);
      only(
        value,
        [
          "fontFamily",
          "fontSize",
          "fontWeight",
          "letterSpacing",
          "lineHeight",
          "textDecoration",
          "textTransform",
        ],
        where,
        errors,
      );
      sub("fontFamily", value.fontFamily, `${where}.fontFamily`);
      sub("dimension", value.fontSize, `${where}.fontSize`);
      sub("fontWeight", value.fontWeight, `${where}.fontWeight`);
      sub("dimension", value.letterSpacing, `${where}.letterSpacing`);
      sub("number", value.lineHeight, `${where}.lineHeight`);
      return;
    default:
      errors.push(`${where}: unknown $type ${type}`);
  }
}

const checkName = (name, where, errors) => {
  if (name.startsWith("$")) errors.push(`${where}: names never start with $`);
  if (/[{}.]/.test(name)) errors.push(`${where}: names never contain {, } or .`);
};

// Structural validation of one token document. Types that come from an alias are checked after
// resolution (resolveTokens), since the target may live in another file.
export function validateDocument(doc, file = "document") {
  const errors = [];
  if (!isObject(doc)) return [`${file}: a token document is a JSON object`];
  const visit = (node, path, inheritedType, root) => {
    const where = `${file}: ${path.join(".") || "(root)"}`;
    if (!isObject(node)) return errors.push(`${where}: groups and tokens are objects`);
    const isToken = "$value" in node;
    for (const key of Object.keys(node)) {
      if (!key.startsWith("$")) continue;
      if (root && key === "$schema") continue;
      if (!(isToken ? TOKEN_KEYS : GROUP_KEYS).has(key))
        errors.push(`${where}: ${key} is not allowed on a ${isToken ? "token" : "group"}`);
    }
    if ("$description" in node && typeof node.$description !== "string")
      errors.push(`${where}: $description must be a string`);
    if ("$extensions" in node && !isObject(node.$extensions))
      errors.push(`${where}: $extensions must be an object`);
    if ("$deprecated" in node && !["boolean", "string"].includes(typeof node.$deprecated))
      errors.push(`${where}: $deprecated must be a boolean or a string`);
    if ("$type" in node && !TYPES.has(node.$type)) errors.push(`${where}: unknown $type ${node.$type}`);
    const type = node.$type || inheritedType;
    if (isToken) {
      for (const key of Object.keys(node))
        if (!key.startsWith("$")) errors.push(`${where}: a token has no children (${key})`);
      if (isAlias(node.$value)) return;
      if (!type) return errors.push(`${where}: no $type on the token, its groups or an alias`);
      checkValue(type, node.$value, where, errors);
      return;
    }
    for (const [key, child] of Object.entries(node)) {
      if (key === "$root") {
        visit(child, [...path, "$root"], type, false);
        continue;
      }
      if (key.startsWith("$")) continue;
      checkName(key, `${file}: ${[...path, key].join(".")}`, errors);
      visit(child, [...path, key], type, false);
    }
  };
  visit(doc, [], undefined, true);
  return errors;
}

// --- Resolver --------------------------------------------------------------------------------------

const RESOLVER_KEYS = new Set([
  "name",
  "version",
  "description",
  "sets",
  "modifiers",
  "resolutionOrder",
  "$schema",
  "$extensions",
  "$defs",
]);

export function validateResolver(doc, file = "resolver.json") {
  const errors = [];
  const e = (m) => errors.push(`${file}: ${m}`);
  if (!isObject(doc)) return [`${file}: a resolver document is a JSON object`];
  for (const key of Object.keys(doc)) if (!RESOLVER_KEYS.has(key)) e(`unexpected property ${key}`);
  if (doc.version !== VERSION) e(`version must be "${VERSION}"`);
  for (const key of ["name", "description"])
    if (key in doc && typeof doc[key] !== "string") e(`${key} must be a string`);
  const sources = (list, where) => {
    if (!Array.isArray(list)) return e(`${where} must be an array`);
    list.forEach((item, i) => {
      if (!isObject(item)) return e(`${where}[${i}] must be a reference object or inline tokens`);
      if ("$ref" in item) {
        if (typeof item.$ref !== "string") e(`${where}[${i}].$ref must be a string`);
        else if (item.$ref.startsWith("#/modifiers/"))
          e(`${where}[${i}]: sets and contexts never reference modifiers`);
      } else errors.push(...validateDocument(item, `${file} ${where}[${i}]`));
    });
  };
  for (const [name, set] of Object.entries(doc.sets || {})) {
    if (!isObject(set)) {
      e(`sets.${name} must be an object`);
      continue;
    }
    only(set, ["sources", "description", "$extensions"], `${file}: sets.${name}`, errors);
    sources(set.sources, `sets.${name}.sources`);
  }
  const checkModifier = (mod, where) => {
    only(
      mod,
      ["contexts", "description", "default", "$extensions", "type", "name"],
      `${file}: ${where}`,
      errors,
    );
    if (!isObject(mod.contexts) || !Object.keys(mod.contexts).length)
      return e(`${where} must declare contexts`);
    for (const [ctx, list] of Object.entries(mod.contexts)) sources(list, `${where}.contexts.${ctx}`);
    if ("default" in mod && !(mod.default in mod.contexts))
      e(`${where}.default must name one of its contexts`);
  };
  for (const [name, mod] of Object.entries(doc.modifiers || {})) {
    if (!isObject(mod)) {
      e(`modifiers.${name} must be an object`);
      continue;
    }
    checkModifier(mod, `modifiers.${name}`);
  }
  if (!Array.isArray(doc.resolutionOrder) || !doc.resolutionOrder.length)
    e("resolutionOrder must be a non-empty array");
  else {
    const seen = new Set();
    doc.resolutionOrder.forEach((item, i) => {
      const where = `resolutionOrder[${i}]`;
      if (!isObject(item)) return e(`${where} must be an object`);
      let name;
      if ("$ref" in item) {
        const m = /^#\/(sets|modifiers)\/([^/]+)$/.exec(item.$ref || "");
        if (!m) return e(`${where}: $ref must point at #/sets/<name> or #/modifiers/<name>`);
        if (!doc[m[1]]?.[m[2]]) return e(`${where}: ${item.$ref} does not exist`);
        name = `${m[1]}:${m[2]}`;
      } else if (item.type === "set") {
        if (typeof item.name !== "string") return e(`${where}: an inline set needs a name`);
        sources(item.sources, `${where}.sources`);
        name = `sets:${item.name}`;
      } else if (item.type === "modifier") {
        if (typeof item.name !== "string") return e(`${where}: an inline modifier needs a name`);
        checkModifier(item, where);
        name = `modifiers:${item.name}`;
      } else return e(`${where}: expected a $ref or an inline set or modifier`);
      if (seen.has(name)) e(`${where}: ${name.replace(":", " ")} appears twice`);
      seen.add(name);
    });
  }
  return errors;
}

const deepMerge = (target, source) => {
  for (const [k, v] of Object.entries(source)) {
    if (isObject(v) && !("$value" in v) && isObject(target[k]) && !("$value" in target[k]))
      deepMerge(target[k], v);
    else target[k] = structuredClone(v);
  }
  return target;
};

// Resolve a resolver document for one set of inputs. `load(ref)` returns the parsed file a $ref names.
// Returns the merged tree and a flat map path -> { type, value } with every alias resolved.
export function resolveTokens(doc, inputs, load) {
  const errors = validateResolver(doc);
  if (errors.length) throw new Error(errors.join("\n"));
  for (const [k, v] of Object.entries(inputs))
    if (typeof v !== "string") throw new Error(`Input ${k} must be a string`);
  const lower = Object.fromEntries(
    Object.entries(inputs).map(([k, v]) => [k.toLowerCase(), v.toLowerCase()]),
  );
  const pointer = (ref) => {
    const [file, frag] = ref.split("#");
    let node = file ? load(file) : doc;
    for (const part of (frag || "").split("/").filter(Boolean))
      node = node?.[part.replaceAll("~1", "/").replaceAll("~0", "~")];
    if (node === undefined) throw new Error(`Unresolvable reference ${ref}`);
    return node;
  };
  const tree = {};
  const apply = (list) => {
    for (const item of list) deepMerge(tree, "$ref" in item ? pointer(item.$ref) : item);
  };
  const used = new Set();
  for (const item of doc.resolutionOrder) {
    let kind;
    let entry;
    let name;
    if ("$ref" in item) {
      const [, k, n] = /^#\/(sets|modifiers)\/(.+)$/.exec(item.$ref);
      [kind, entry, name] = [k === "sets" ? "set" : "modifier", doc[k][n], n];
    } else [kind, entry, name] = [item.type, item, item.name];
    if (kind === "set") apply(entry.sources);
    else {
      used.add(name.toLowerCase());
      const contexts = Object.keys(entry.contexts);
      const chosen = lower[name.toLowerCase()] ?? entry.default?.toLowerCase();
      if (chosen === undefined) throw new Error(`Missing input for modifier ${name}`);
      const context = contexts.find((c) => c.toLowerCase() === chosen);
      if (!context) throw new Error(`Modifier ${name} has no context ${chosen}`);
      apply(entry.contexts[context]);
    }
  }
  for (const key of Object.keys(lower)) if (!used.has(key)) throw new Error(`Unknown modifier ${key}`);

  // Flatten, then resolve aliases with cycle detection and type checks.
  const flat = new Map();
  const walk = (node, path, type) => {
    const t = node.$type || type;
    if ("$value" in node) return flat.set(path.join("."), { type: node.$type || type, raw: node.$value });
    for (const [k, v] of Object.entries(node))
      if (!k.startsWith("$") || k === "$root")
        if (isObject(v)) walk(v, k === "$root" ? path : [...path, k], t);
  };
  walk(tree, [], undefined);
  const out = new Map();
  const resolveOne = (path, trail = []) => {
    if (out.has(path)) return out.get(path);
    if (trail.includes(path)) throw new Error(`Alias cycle: ${[...trail, path].join(" → ")}`);
    const entry = flat.get(path);
    if (!entry)
      throw new Error(`Alias to missing token ${path}${trail.length ? ` (from ${trail.at(-1)})` : ""}`);
    let { type, raw } = entry;
    if (typeof raw === "string" && ALIAS.test(raw)) {
      const target = resolveOne(ALIAS.exec(raw)[1], [...trail, path]);
      if (type && type !== target.type)
        throw new Error(`${path}: $type ${type} but its alias is ${target.type}`);
      const result = { type: target.type, value: target.value };
      out.set(path, result);
      return result;
    }
    if (!type) throw new Error(`${path}: no $type`);
    const errs = [];
    checkValue(type, raw, path, errs);
    if (errs.length) throw new Error(errs.join("\n"));
    const result = { type, value: raw };
    out.set(path, result);
    return result;
  };
  for (const path of flat.keys()) resolveOne(path);
  return { tree, tokens: out };
}

// --- Emission --------------------------------------------------------------------------------------

const setPath = (tree, path, token) => {
  const parts = path.split(".");
  let node = tree;
  for (const p of parts.slice(0, -1)) node = node[p] ??= {};
  node[parts.at(-1)] = token;
};
const dtcgType = (role) => (role.type === "keyword" ? null : role.type);
// A token belongs in the brand files when the registry lets it vary by brand or it varies by mode or
// contrast; everything else is in the base file. It depends on the registry, not on which brands are
// solved together, so a brand solved alone (the theme function) gets the same groups as a shipped one.
const inBrand = (t) => !t.constant || t.role.axes.includes("brand");

// The emitted files, keyed by their path under dist/.
export function emitDtcg(sources, model, table) {
  const { registry } = sources;
  const combo = (m, c) => `${m}-${c}`;
  const base = {
    $description: "Tokens that never change with brand, mode or contrast, and the system palettes.",
  };
  for (const [path, t] of Object.entries(table)) {
    if (inBrand(t) || t.derived || !dtcgType(t.role)) continue;
    const v = t.values[model.brands[0]].light.standard;
    setPath(base, path, { $type: dtcgType(t.role), $value: v.dtcg, $description: t.role.description });
  }
  base.palette = { $type: "color", $description: "System palettes: tone N has OKLCH lightness N/100." };
  const anyBrand = model.palettes[model.brands[0]];
  for (const [name, palette] of Object.entries(anyBrand))
    if (palette.system)
      base.palette[name] = Object.fromEntries(
        Object.entries(palette.tones).map(([tone, step]) => [tone, { $value: dtcgColor(step) }]),
      );

  const files = { "tokens/base.tokens.json": base };
  for (const b of model.brands) {
    const doc = {
      $description: `Brand context "${b}": its palettes and every varying token for each mode and contrast level. The mode and contrast contexts select from theme.<mode>-<contrast>.`,
      palette: { $type: "color", $description: "Brand palettes: tone N has OKLCH lightness N/100." },
      theme: {},
    };
    for (const [name, palette] of Object.entries(model.palettes[b]))
      if (!palette.system)
        doc.palette[name] = Object.fromEntries(
          Object.entries(palette.tones).map(([tone, step]) => [tone, { $value: dtcgColor(step) }]),
        );
    for (const m of MODES)
      for (const c of CONTRASTS) {
        const group = (doc.theme[combo(m, c)] = {});
        for (const [path, t] of Object.entries(table)) {
          if (!inBrand(t) || !dtcgType(t.role)) continue;
          const v = t.values[b][m][c];
          let token;
          if (v.alias) token = { $value: `{theme.${combo(m, c)}.${v.alias}}` };
          else if (v.solved && !v.solved.adjusted && /^palette\.[\w-]+\.\d+$/.test(v.solved.source))
            token = { $value: `{${v.solved.source}}` };
          else if (v.solved && !v.solved.adjusted && /^color\./.test(v.solved.source))
            token = { $value: `{theme.${combo(m, c)}.${v.solved.source}}` };
          else if (v.solved)
            token = {
              $value: v.dtcg,
              $extensions: {
                [EXT]: {
                  from: v.solved.source,
                  ...(v.solved.adjusted ? { solvedLightness: +v.solved.L.toFixed(5) } : {}),
                },
              },
            };
          else token = { $value: v.dtcg };
          setPath(group, path, { $type: dtcgType(t.role), ...token });
        }
      }
    files[`tokens/brand-${b}.tokens.json`] = doc;
  }
  const varying = Object.entries(table).filter(([, t]) => inBrand(t) && dtcgType(t.role));
  for (const m of MODES) {
    const doc = {
      $description: `Mode context "${m}": points mode.<contrast> at the brand's ${m} tokens.`,
      mode: {},
    };
    for (const c of CONTRASTS)
      for (const [path, t] of varying)
        setPath((doc.mode[c] ??= {}), path, {
          $type: dtcgType(t.role),
          $value: `{theme.${combo(m, c)}.${path}}`,
        });
    files[`tokens/mode-${m}.tokens.json`] = doc;
  }
  for (const c of CONTRASTS) {
    const doc = { $description: `Contrast context "${c}": the public tokens, read from mode.${c}.` };
    for (const [path, t] of varying)
      setPath(doc, path, { $type: dtcgType(t.role), $value: `{mode.${c}.${path}}` });
    files[`tokens/contrast-${c}.tokens.json`] = doc;
  }
  const axes = registry.axes;
  files["tokens/resolver.json"] = {
    name: "Uniform Design tokens",
    version: VERSION,
    description:
      'Brand, mode and contrast axes. Resolve with inputs such as { "brand": "uniform", "mode": "dark", "contrast": "more" }. The theme.* and mode.* groups are intermediate; read color.*, state.*, glass.* and the base groups.',
    sets: { base: { sources: [{ $ref: "base.tokens.json" }] } },
    modifiers: {
      brand: {
        description:
          "Brand theme. Meaning roles (focus and status) are system-owned and identical in intent across brands.",
        contexts: Object.fromEntries(axes.brand.values.map((b) => [b, [{ $ref: `brand-${b}.tokens.json` }]])),
        default: axes.brand.default,
      },
      mode: {
        description: "Light or dark.",
        contexts: Object.fromEntries(axes.mode.values.map((m) => [m, [{ $ref: `mode-${m}.tokens.json` }]])),
        default: axes.mode.default,
      },
      contrast: {
        description: "Standard or more contrast.",
        contexts: Object.fromEntries(
          axes.contrast.values.map((c) => [c, [{ $ref: `contrast-${c}.tokens.json` }]]),
        ),
        default: axes.contrast.default,
      },
    },
    resolutionOrder: [
      { $ref: "#/sets/base" },
      { $ref: "#/modifiers/brand" },
      { $ref: "#/modifiers/mode" },
      { $ref: "#/modifiers/contrast" },
    ],
  };
  return files;
}
