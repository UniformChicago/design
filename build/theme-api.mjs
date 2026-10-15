// The theme function: one pure entry point shared by the web theme builder, the command line
// (scripts/brand.mjs) and agents. It takes a brand input and the kit's token data, runs the color engine,
// and returns the brand file, its stylesheet, its DTCG tokens and a report of every check. It uses no Node
// built-in; dist/theme.js is this module and the engine bundled with the kit's token data.
//
//   createTheme(input, data)                   → { brand, css, dtcg, report }
//   colorsFromPixels(rgba, width, height, {})  → candidate key colors from decoded image pixels
//   shareState(input) / fromShareState(text)   → a compact, URL-safe, versioned encoding of a simple input
import {
  parseHex,
  toHex,
  quantize,
  gamutMap,
  rgbToOklab,
  rgbToOklch,
  composite,
  contrast,
  CVD,
} from "./color.mjs";
import {
  MODES,
  CONTRASTS,
  BRAND_NAME,
  meaningNames,
  sourcesFromData,
  resolveTheme,
  contrastPairs,
  glassBackdrop,
  validateBrand,
} from "./theme-engine.mjs";
import { tokenTable, brandCss } from "./tokens-out.mjs";
import { emitDtcg } from "./dtcg.mjs";

export const COLOR_SLOTS = ["primary", "secondary", "tertiary", "neutral"];
export const MATERIALS = ["frosted", "glass", "solid"];
const WHITE = [1, 1, 1];
const HEX = /^#[0-9a-f]{6}$/i;
const strip = (object) => Object.fromEntries(Object.entries(object).filter(([k]) => !k.startsWith("$")));
const isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const round = (x, places = 4) => +x.toFixed(places);

// --- Inputs ----------------------------------------------------------------------------------------

// A key color in the simple form: "#rrggbb", or OKLCH [lightness 0-1, chroma 0-0.5, hue 0-360].
function checkColor(value, where) {
  if (typeof value === "string") {
    if (!HEX.test(value)) throw new Error(`${where}: ${JSON.stringify(value)} is not a color; use "#rrggbb"`);
    return value.toLowerCase();
  }
  if (
    Array.isArray(value) &&
    value.length === 3 &&
    value.every((n) => typeof n === "number" && Number.isFinite(n)) &&
    value[0] >= 0 &&
    value[0] <= 1 &&
    value[1] >= 0 &&
    value[1] <= 0.5 &&
    value[2] >= 0 &&
    value[2] <= 360
  )
    return [...value];
  throw new Error(
    `${where}: ${JSON.stringify(value)} is not a color; use "#rrggbb" or OKLCH [lightness 0-1, chroma 0-0.5, hue 0-360]`,
  );
}

// The simple form, checked and with defaults: { name, colors: { primary, secondary?, tertiary?, neutral? },
// material? }.
export function normalizeInput(input, { registry, system, brands = {} }) {
  if (!isObject(input)) throw new Error("createTheme: the input is an object { name, colors, material? }");
  for (const key of Object.keys(input))
    if (!["name", "colors", "material"].includes(key))
      throw new Error(`createTheme: unknown field ${key} (expected name, colors and material)`);
  const { name, colors, material = "frosted" } = input;
  if (name === "constructor") throw new Error("createTheme: the name constructor is reserved");
  if (typeof name !== "string" || !BRAND_NAME.test(name))
    throw new Error(
      `createTheme: name ${JSON.stringify(name)} must be lowercase letters, digits and hyphens, starting with a letter`,
    );
  if (Object.hasOwn(brands, name))
    throw new Error(
      `createTheme: ${name} is a shipped brand; choose another name (a whole brand file may replace a shipped brand with { replace: true })`,
    );
  if (!isObject(colors)) throw new Error("createTheme: colors is an object with at least a primary color");
  const meaning = meaningNames(registry, system);
  const out = {};
  for (const [slot, value] of Object.entries(colors)) {
    if (meaning.has(slot) || /^charts?(-|$)/.test(slot))
      throw new Error(
        `createTheme: colors.${slot} is a system-owned meaning role; a brand theme cannot set it (set ${COLOR_SLOTS.join(", ")})`,
      );
    if (!COLOR_SLOTS.includes(slot))
      throw new Error(`createTheme: unknown color ${slot} (expected ${COLOR_SLOTS.join(", ")})`);
    if (value === undefined || value === null) continue;
    out[slot] = checkColor(value, `createTheme: colors.${slot}`);
  }
  if (!out.primary) throw new Error("createTheme: colors.primary is required");
  if (!MATERIALS.includes(material))
    throw new Error(
      `createTheme: material ${JSON.stringify(material)} is not one of ${MATERIALS.join(", ")}`,
    );
  return { name, colors: out, material };
}

const lchOf = (color) => (Array.isArray(color) ? color : rgbToOklch(parseHex(color)));

// The brand file for the simple form. Surfaces, text and borders come from the neutral palette (the
// primary hue at almost no chroma unless a neutral is given); primary actions start from the primary key,
// links from the secondary key and the brand dot from the tertiary key, each falling back to primary. The
// engine then moves any preference that misses the contrast policy.
export function brandFromColors({ name, colors }) {
  const { primary, secondary, tertiary } = colors;
  const [, , hue] = lchOf(primary);
  const neutral = colors.neutral ?? [0.55, 0.008, round(hue, 2)];
  const keys = { primary, neutral };
  if (secondary) keys.secondary = secondary;
  if (tertiary) keys.tertiary = tertiary;
  const link = secondary ? "secondary" : "primary";
  const dot = tertiary ? "tertiary" : "primary";
  const palettes = { neutral: "neutral", primary: "primary", link: secondary ? "secondary" : "primary" };
  if (tertiary) palettes.accent = "tertiary";
  const pair = (light, dark) => ({ light, dark });
  return {
    name,
    keys,
    palettes,
    roles: {
      surface: pair("{palette.neutral.100}", "{palette.neutral.15}"),
      "surface-raised": pair("{palette.neutral.98}", "{palette.neutral.20}"),
      "on-surface": pair("{palette.neutral.20}", "{palette.neutral.95}"),
      "on-surface-muted": pair("{palette.neutral.50}", "{palette.neutral.70}"),
      border: pair("{palette.neutral.90}", "{palette.neutral.30}"),
      "border-strong": pair("{palette.neutral.60}", "{palette.neutral.50}"),
      primary: pair("{key.primary}", "{palette.primary.80}"),
      "on-primary": pair("{palette.neutral.100}", "{palette.neutral.15}"),
      link: pair(`{key.${link}}`, "{palette.link.80}"),
      brand: pair(`{key.${dot}}`, `{palette.${tertiary ? "accent" : "primary"}.70}`),
      "inverse-surface": pair("{palette.neutral.20}", "{palette.neutral.95}"),
      "on-inverse-surface": pair("{palette.neutral.95}", "{palette.neutral.20}"),
      scrim: pair("{palette.neutral.10}", "{palette.neutral.10}"),
    },
  };
}

// A brand file given whole (the form of tokens/brands/*.json, keys inline).
function checkBrandFile(input) {
  const brand = structuredClone(input);
  if (!isObject(brand.keys) || typeof brand.keys.$ref === "string")
    throw new Error("createTheme: a brand file's keys are an object of key colors, inline (no $ref)");
  for (const [key, value] of Object.entries(strip(brand.keys))) checkColor(value, `createTheme: keys.${key}`);
  return brand;
}

// --- Report ----------------------------------------------------------------------------------------

const over = (fg, bg) => ((fg.alpha ?? 1) < 1 ? quantize(composite(fg.rgb, fg.alpha, bg)) : fg.rgb);
const GRAYS = Array.from({ length: 256 }, (_, i) => [i / 255, i / 255, i / 255]);

function themeReport(sources, model, name, material) {
  const { registry, system } = sources;
  const sheen = sources.base.glass["tint-sheen"].$value;
  const pairs = [];
  const glass = [];
  for (const mode of MODES)
    for (const level of CONTRASTS) {
      const solved = model.combos[name][mode][level];
      const policy = system.contrast[level];
      const layers = ["hover-opacity", "pressed-opacity"].map((k) => system.states[k][mode]);
      for (const { path, on, kind, states } of contrastPairs(registry)) {
        const fg = solved[path.slice(6)];
        const base = over(solved[on.slice(6)], WHITE);
        const backgrounds = [[null, base]];
        if (states)
          layers.forEach((opacity, i) =>
            backgrounds.push([
              i ? "pressed" : "hover",
              quantize(composite(solved.primary.rgb, opacity * (solved.primary.alpha ?? 1), base)),
            ]),
          );
        for (const [state, bg] of backgrounds) {
          const ratio = contrast(over(fg, bg), bg);
          pairs.push({
            mode,
            contrast: level,
            role: path,
            on,
            ...(state ? { state } : {}),
            kind,
            ratio: round(ratio, 2),
            needs: policy[kind],
            pass: ratio >= policy[kind],
          });
        }
      }
      // Glass: each material's text over every gray backdrop at the solved tint opacity, sheen on top.
      const opacities = { solid: 1 };
      for (const [mat, roles] of Object.entries(strip(system.glass.materials))) {
        const alpha = solved.__glass[mat];
        opacities[mat] = alpha;
        let worst = Infinity;
        for (const gray of GRAYS) {
          const bg = glassBackdrop(solved.__glass.tint, alpha, gray, sheen);
          for (const role of roles) worst = Math.min(worst, contrast(solved[role.slice(6)].rgb, bg));
        }
        for (const role of roles)
          pairs.push({
            mode,
            contrast: level,
            role,
            on: `glass.${mat}`,
            kind: "text",
            ratio: round(worst, 2),
            needs: policy.text,
            pass: worst >= policy.text,
          });
      }
      glass.push({ mode, contrast: level, ...opacities });
    }
  const mine = (row) => row.brand === name;
  const drop = ({ brand, ...row }) => row;
  const apca = model.report.apca.filter(mine).map((r) => ({ ...drop(r), Lc: round(r.Lc, 1) }));
  const { minDifference, minDifferenceWithOther, minStatusDifference, minStatusCvdDifference } =
    system.dataviz;
  const dataviz = model.report.dataviz.combos.filter(mine).map((r) => ({
    ...drop(r),
    minDifference: round(r.minDifference),
    minDifferenceWithOther: round(r.minDifferenceWithOther),
    minStatusDifference: round(r.minStatusDifference),
    minStatusCvdDifference: round(r.minStatusCvdDifference),
    pass:
      r.minDifference >= minDifference &&
      r.minDifferenceWithOther >= minDifferenceWithOther &&
      r.minStatusDifference >= minStatusDifference,
    // Reported next to pass, not part of it: the status roles are the kit's, so an adopter's brand cannot
    // change this distance. The shipped palette is held to the floor by scripts/contrast.mjs.
    statusCvdAtFloor: r.minStatusCvdDifference >= minStatusCvdDifference,
  }));
  const moved = model.report.solver
    .filter((r) => mine(r) && r.adjusted)
    .map((r) => ({
      mode: r.mode,
      contrast: r.contrast,
      role: r.role,
      from: r.source,
      lightness: round(r.from),
      solvedLightness: round(r.to),
      by: round(r.to - r.from),
    }));
  return {
    brand: name,
    // Every contrast pair meets the policy and the chart palette keeps its CVD minimums. APCA is advisory.
    pass: pairs.every((p) => p.pass) && dataviz.every((d) => d.pass),
    pairs,
    apca: { advisory: true, pairs: apca },
    cvd: {
      pass: dataviz.every((d) => d.pass),
      simulated: ["normal vision", ...Object.keys(CVD)],
      hues: model.report.dataviz.hues,
      needs: { minDifference, minDifferenceWithOther, minStatusDifference, minStatusCvdDifference },
      combos: dataviz,
    },
    glass: { material, opacities: glass },
    moved,
  };
}

// --- The theme function ------------------------------------------------------------------------------

// `data`: the kit's token data { registry, system, base, brands (the shipped brands, keys inline),
// dataviz (the chart plan the build searched), package: { name, version } }. dist/theme.js passes the
// data it was built with.
// `input`: the simple form { name, colors: { primary, secondary?, tertiary?, neutral? }, material? }, or a
// whole brand file ({ name, keys, palettes, roles, radius?, display? }, keys inline). The brand is solved
// alone against the build's chart plan, so the chart colors are the kit's own. A shipped brand's name is
// refused, except for a whole brand file with { replace: true } (which regenerates that brand).
export function createTheme(input, data, { replace = false } = {}) {
  const { registry, system } = data;
  let brand;
  let material = "frosted";
  if (!data.dataviz) throw new Error("createTheme: the token data has no chart plan (data.dataviz)");
  if (isObject(input) && "keys" in input) {
    brand = checkBrandFile(input);
    if (Object.hasOwn(data.brands, brand.name) && !replace)
      throw new Error(
        `createTheme: ${brand.name} is a shipped brand; pass { replace: true } to regenerate it from a brand file`,
      );
  } else {
    const simple = normalizeInput(input, data);
    brand = brandFromColors(simple);
    material = simple.material;
  }
  validateBrand(brand, registry, system);
  const sources = sourcesFromData({ ...data, brands: { [brand.name]: brand }, shipped: [brand.name] });
  const model = resolveTheme(sources);
  const table = tokenTable(sources, model);
  const { name } = brand;
  const pkg = data.package || { name: "design", version: "0.0.0" };
  const css =
    `/* ${pkg.name} ${pkg.version}. Brand "${name}", generated by the theme function (createTheme); do not edit. */\n` +
    `@layer u.reset, u.tokens, u.base, u.composition, u.blocks, u.utilities;\n` +
    `@layer u.tokens {\n${brandCss(table, name)
      .trim()
      .replace(/^(?=.)/gm, "  ")}\n}\n`;
  const dtcg = emitDtcg(sources, model, table)[`tokens/brand-${name}.tokens.json`];
  return { brand, css, dtcg, report: themeReport(sources, model, name, material) };
}

// --- Colors from an image ----------------------------------------------------------------------------

// Candidate key colors from decoded pixels (RGBA, 8 bits per channel, row by row), for starting a theme
// from a logo or a photo. Transparent pixels and near-white or near-black pixels (backgrounds, paper,
// shadows) are skipped; the rest are grouped in OKLab and the most common distinct groups are returned,
// most common first: [{ color: "#rrggbb", share }], where share is the group's part of the counted pixels.
export function colorsFromPixels(rgba, width, height, { count = 4, distinct = 0.08 } = {}) {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1)
    throw new Error("colorsFromPixels: width and height are positive whole numbers");
  if (!rgba || typeof rgba.length !== "number" || rgba.length !== width * height * 4)
    throw new Error(`colorsFromPixels: expected ${width * height * 4} RGBA values (width × height × 4)`);
  if (!Number.isInteger(count) || count < 1) throw new Error("colorsFromPixels: count is a whole number ≥ 1");
  // Sample at most about 65,536 pixels on a regular grid, so large photos stay fast.
  const total = width * height;
  const step = Math.max(1, Math.floor(Math.sqrt(total / 65536)));
  const groups = new Map();
  let counted = 0;
  for (let y = 0; y < height; y += step)
    for (let x = 0; x < width; x += step) {
      const i = (y * width + x) * 4;
      if (rgba[i + 3] < 128) continue;
      const rgb = [rgba[i] / 255, rgba[i + 1] / 255, rgba[i + 2] / 255];
      const [L, a, b] = rgbToOklab(rgb);
      if (L > 0.94 && Math.hypot(a, b) < 0.03) continue;
      if (L < 0.16) continue;
      counted++;
      const key = `${Math.round(L / 0.04)},${Math.round(a / 0.025)},${Math.round(b / 0.025)}`;
      const g = groups.get(key) || { n: 0, L: 0, a: 0, b: 0 };
      g.n++;
      g.L += L;
      g.a += a;
      g.b += b;
      groups.set(key, g);
    }
  if (!counted) return [];
  const ranked = [...groups.entries()]
    .map(([key, g]) => ({ key, n: g.n, lab: [g.L / g.n, g.a / g.n, g.b / g.n] }))
    .sort((p, q) => q.n - p.n || (p.key < q.key ? -1 : 1));
  // Merge each group into a nearby, more common one, so gradients do not split a color, and into the
  // color it is a blend of (with white, black or another kept color), so anti-aliased edges do not count
  // as colors of their own. Keep the largest groups that are clearly different from each other.
  const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
  const toSegment = (x, a, b) => {
    const ab = a.map((v, k) => b[k] - v);
    const len = ab.reduce((t, v) => t + v * v, 0);
    const t = len ? Math.min(1, Math.max(0, ab.reduce((u, v, k) => u + v * (x[k] - a[k]), 0) / len)) : 0;
    return dist(
      x,
      a.map((v, k) => v + t * ab[k]),
    );
  };
  const ENDS = [rgbToOklab([1, 1, 1]), rgbToOklab([0, 0, 0])];
  const picked = [];
  for (const g of ranked) {
    const near =
      picked.find((p) => dist(p.lab, g.lab) < distinct) ||
      picked.find((p) =>
        [...ENDS, ...picked.filter((q) => q !== p).map((q) => q.lab)].some(
          (end) => toSegment(g.lab, p.lab, end) < distinct / 4,
        ),
      );
    if (near) near.n += g.n;
    else picked.push({ ...g });
  }
  return picked
    .sort((p, q) => q.n - p.n)
    .filter((p) => p.n / counted >= 0.01)
    .slice(0, count)
    .map((p) => {
      const [L, a, b] = p.lab;
      const C = Math.hypot(a, b);
      const h = C < 1e-6 ? 0 : ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360;
      return { color: toHex(quantize(gamutMap([L, C, h]))), share: round(p.n / counted, 3) };
    });
}

// --- Share links -------------------------------------------------------------------------------------

// A share state is "1." followed by the name, the four key colors (hex digits, empty when not set) and the
// material's first letter, joined with dots: 1.harbor.1b6a8a..c8402a..f. Only unreserved URL characters
// are used, so it goes in a query or fragment as is. It carries the inputs and nothing else. An OKLCH color
// is stored as the "#rrggbb" it renders to, so it comes back as hex.
export const SHARE_VERSION = "1";
const MATERIAL_CODES = Object.fromEntries(MATERIALS.map((m) => [m[0], m]));

export function shareState(input) {
  if (!isObject(input) || "keys" in input)
    throw new Error("shareState: share links carry the simple form { name, colors, material? }");
  const name = input.name;
  if (typeof name !== "string" || !BRAND_NAME.test(name))
    throw new Error("shareState: name must be lowercase letters, digits and hyphens");
  const colors = input.colors || {};
  for (const slot of Object.keys(colors))
    if (!COLOR_SLOTS.includes(slot)) throw new Error(`shareState: unknown color ${slot}`);
  const hex = (slot) => {
    const value = colors[slot];
    if (value === undefined || value === null) return "";
    const color = checkColor(value, `shareState: colors.${slot}`);
    return (typeof color === "string" ? color : toHex(quantize(gamutMap(color)))).slice(1);
  };
  if (!hex("primary")) throw new Error("shareState: colors.primary is required");
  const material = input.material ?? "frosted";
  if (!MATERIALS.includes(material)) throw new Error(`shareState: unknown material ${material}`);
  return [SHARE_VERSION, name, ...COLOR_SLOTS.map(hex), material[0]].join(".");
}

export function fromShareState(text) {
  if (typeof text !== "string" || text.length > 200) throw new Error("fromShareState: not a share state");
  const parts = text.split(".");
  if (parts[0] !== SHARE_VERSION)
    throw new Error(`fromShareState: unknown share state version ${JSON.stringify(parts[0])}`);
  if (parts.length !== 2 + COLOR_SLOTS.length + 1)
    throw new Error("fromShareState: a version 1 share state has 7 dot-separated fields");
  const [, name, ...rest] = parts;
  const code = rest.pop();
  if (!BRAND_NAME.test(name)) throw new Error("fromShareState: the name field is not a brand name");
  const colors = {};
  COLOR_SLOTS.forEach((slot, i) => {
    if (!rest[i]) return;
    if (!/^[0-9a-f]{6}$/i.test(rest[i])) throw new Error(`fromShareState: ${slot} is not six hex digits`);
    colors[slot] = `#${rest[i].toLowerCase()}`;
  });
  if (!colors.primary) throw new Error("fromShareState: the primary color is missing");
  const material = Object.hasOwn(MATERIAL_CODES, code) ? MATERIAL_CODES[code] : undefined;
  if (!material) throw new Error(`fromShareState: unknown material code ${JSON.stringify(code)}`);
  return { name, colors, material };
}
