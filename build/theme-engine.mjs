// The color engine. Takes the sources as data (registry, system inputs, base tokens, brand inputs; the Node
// loader in build/theme.mjs reads them from tokens/) and resolves every token for every brand × mode ×
// contrast combination. It uses no Node built-in, so the same code runs in a browser (dist/theme.js):
//   1. Tonal ramps: each key color becomes a ramp of tones, where tone N has OKLCH lightness N/100, the
//      key's hue and chroma, reduced only as far as the sRGB gamut requires.
//   2. Roles: each color role starts from its preferred tone (brand input, or system input for meaning
//      roles) and the solver moves OKLCH lightness by binary search only as far as the contrast policy
//      needs against every background the registry says the role is drawn on, state layers included.
//   3. Data visualization: a categorical palette searched for the largest minimum difference under
//      normal vision and three simulated color-vision deficiencies, kept away from the status roles and
//      from the system's "other" gray. The build searches it once over the shipped brands; a further
//      brand (the theme function) is solved alone against that plan, so it never changes the shipped
//      chart colors.
//   4. Glass: the smallest tint opacity that keeps each allowed text role readable over any backdrop.
import {
  parseHex,
  toHex,
  quantize,
  hexToOklch,
  gamutMap,
  composite,
  contrast,
  apca,
  deltaE,
  simulate,
  CVD,
} from "./color.mjs";
import { typeBase } from "./type.mjs";

export const MODES = ["light", "dark"];
export const CONTRASTS = ["standard", "more"];
const WHITE = [1, 1, 1];

const strip = (object) => Object.fromEntries(Object.entries(object).filter(([k]) => !k.startsWith("$")));

// A brand name: lowercase letters, digits and hyphens. "constructor" is reserved: brands are keyed by name
// in plain objects, where it would read Object.prototype.
export const BRAND_NAME = /^(?!constructor$)[a-z][a-z0-9-]*$/;

// Sources from data: the registry, system inputs and base tokens as parsed JSON, and the brands as an
// object of brand inputs with their keys inline. `shipped` names the brands on the registry's brand axis
// (all of them unless given); any further brand is solved with them but is not part of the shipped axis.
// Font sizes, tracking and line heights come from the type block of system.json (build/type.mjs).
// `dataviz`, when given, is the chart plan the build searched ({ hues, plan: { light, dark } }, see
// resolveTheme): the brands are then solved against it instead of searching again.
export function sourcesFromData({ registry, system, base, brands, shipped = Object.keys(brands), dataviz }) {
  return {
    registry,
    system,
    base: { ...base, ...typeBase(system) },
    brands: { ...brands },
    shipped: [...shipped],
    ...(dataviz ? { dataviz } : {}),
  };
}

// Names a brand cannot give a palette: the system palettes and every system-owned color role (focus,
// status, track and the chart colors).
export const meaningNames = (registry, system) =>
  new Set([
    ...Object.keys(strip(system?.palettes || {})),
    ...Object.entries(registry.roles)
      .filter(([path, role]) => path.startsWith("color.") && role.type === "color" && role.owner !== "brand")
      .map(([path]) => path.slice("color.".length)),
  ]);

// --- Inputs ----------------------------------------------------------------------------------------

const keyColor = (value, where) => {
  if (typeof value === "string") {
    const rgb = parseHex(value);
    return { rgb, lch: hexToOklch(value) };
  }
  if (Array.isArray(value) && value.length === 3 && value.every(Number.isFinite)) {
    const rgb = quantize(gamutMap(value));
    return { rgb, lch: value };
  }
  throw new Error(`${where}: a key color is "#rrggbb" or OKLCH [lightness, chroma, hue]`);
};

// Every contrast pair the registry declares: a role's `contrast` ({ kind, on, states }) and any further
// groups under `contrast.also`, each with its own kind (for example the focus ring, which needs 3:1 on
// the surfaces it can be drawn next to at every contrast level).
export const contrastPairs = (registry) =>
  Object.entries(registry.roles).flatMap(([path, role]) =>
    role.contrast
      ? [role.contrast, ...(role.contrast.also || [])].flatMap((group) =>
          (group.on || []).map((on) => ({ path, on, kind: group.kind, states: Boolean(group.states) })),
        )
      : [],
  );

export const colorRoles = (registry) =>
  Object.entries(registry.roles)
    .filter(([path, role]) => role.type === "color" && path.startsWith("color."))
    .map(([path]) => path.slice("color.".length));

const BRAND_FIELDS = ["$description", "name", "keys", "palettes", "roles", "radius", "display"];
const RADIUS_STEPS = ["sm", "md", "lg"];
const FONT_NAME = /^[A-Za-z][A-Za-z0-9 -]{0,63}$/;

// A brand may set only brand-owned color roles, and must set every one of them for both modes.
export function validateBrand(brand, registry, system) {
  const where = `tokens/brands/${brand.name}.json`;
  if (brand.name === "constructor") throw new Error(`${where}: the name constructor is reserved`);
  if (!BRAND_NAME.test(brand.name || ""))
    throw new Error(`${where}: name is lowercase letters, digits and hyphens`);
  for (const key of Object.keys(brand))
    if (!BRAND_FIELDS.includes(key)) throw new Error(`${where}: unknown field ${key}`);
  if (brand.radius !== undefined) {
    const radius = brand.radius;
    if (!radius || typeof radius !== "object" || Array.isArray(radius))
      throw new Error(`${where}: radius is an object of sm, md and lg in pixels`);
    for (const [step, px] of Object.entries(radius)) {
      if (!RADIUS_STEPS.includes(step))
        throw new Error(`${where}: radius.${step} is not one of ${RADIUS_STEPS.join(", ")}`);
      if (typeof px !== "number" || !Number.isFinite(px) || px < 0 || px > 32)
        throw new Error(`${where}: radius.${step} is a number of pixels from 0 to 32`);
    }
  }
  if (brand.display !== undefined) {
    const list = brand.display;
    if (!Array.isArray(list) || !list.length || list.some((f) => typeof f !== "string" || !FONT_NAME.test(f)))
      throw new Error(`${where}: display is a list of font family names (letters, digits, spaces, hyphens)`);
  }
  const roles = strip(brand.roles || {});
  for (const name of Object.keys(roles)) {
    const role = registry.roles[`color.${name}`];
    if (!role) throw new Error(`${where}: unknown role color.${name}`);
    if (role.owner !== "brand")
      throw new Error(`${where}: color.${name} is a system-owned meaning role; a brand theme cannot set it`);
  }
  for (const [path, role] of Object.entries(registry.roles))
    if (role.owner === "brand" && role.type === "color") {
      const name = path.slice("color.".length);
      for (const mode of MODES)
        if (!roles[name]?.[mode]) throw new Error(`${where}: missing ${path} for ${mode} mode`);
    }
  for (const [name, key] of Object.entries(strip(brand.palettes || {}))) {
    if (!(key in (brand.keys || {}))) throw new Error(`${where}: palette ${name} names unknown key ${key}`);
    if (meaningNames(registry, system).has(name) || /^charts?(-|$)/.test(name))
      throw new Error(
        `${where}: palette ${name} is a system-owned meaning palette; a brand theme cannot set it`,
      );
  }
}

// --- Ramps -----------------------------------------------------------------------------------------

export function ramp(lch, tones) {
  const [, C, h] = lch;
  return Object.fromEntries(
    tones.map((tone) => {
      const rgb = quantize(gamutMap([tone / 100, C, h]));
      return [tone, { rgb, hex: toHex(rgb), lch: [tone / 100, C, h] }];
    }),
  );
}

export function palettes(sources, brandName) {
  const { system } = sources;
  const brand = sources.brands[brandName];
  const out = {};
  for (const [name, lch] of Object.entries(strip(system.palettes)))
    out[name] = { key: { rgb: quantize(gamutMap(lch)), lch }, tones: ramp(lch, system.tones), system: true };
  for (const [name, keyName] of Object.entries(strip(brand.palettes))) {
    const key = keyColor(brand.keys[keyName], `${brandName}.keys.${keyName}`);
    out[name] = { key, tones: ramp(key.lch, system.tones), system: false };
  }
  return out;
}

// --- Solver ----------------------------------------------------------------------------------------

const render = (L, C, h) => quantize(gamutMap([L, C, h]));
const over = (color, bg) => (color.alpha < 1 ? quantize(composite(color.rgb, color.alpha, bg)) : color.rgb);

// Smallest contrast of a candidate against a set of opaque backgrounds.
const worst = (rgb, alpha, backgrounds) =>
  Math.min(...backgrounds.map((bg) => contrast(over({ rgb, alpha }, bg), bg)));

// Binary search on OKLCH lightness. Returns the preferred color when it already passes; otherwise the
// passing lightness closest to the preferred one (searching toward black and toward white), the number of
// halvings it took, and the final search interval width. `extra` lists further groups of backgrounds,
// each with its own ratio. When neither black nor white passes (a color drawn on both light and dark
// backgrounds), the passing band in between is found on a fine grid and its edge nearest the preferred
// lightness is refined by the same binary search.
const GRID = 400;
export function solveTone({ lch, rgb, alpha = 1 }, backgrounds, ratio, reach = 0, extra = []) {
  const [L0, C, h] = lch;
  const start = rgb || render(L0, C, h);
  const groups = [{ backgrounds, ratio }, ...extra];
  // `reach`: the ratio that text drawn on this color must still be able to meet. Black or white text is
  // the best any hue can offer, so a mid-tone background that neither can reach is refused up front.
  const ok = (candidate) =>
    groups.every(
      (g) => !g.ratio || !g.backgrounds.length || worst(candidate, alpha, g.backgrounds) >= g.ratio,
    ) &&
    (!reach || Math.max(contrast(candidate, [0, 0, 0]), contrast(candidate, WHITE)) >= reach);
  if (ok(start)) return { rgb: start, alpha, L: L0, adjusted: false, iterations: 0, width: 0 };
  const refine = (fail, pass) => {
    let iterations = 0;
    while (Math.abs(pass - fail) > 1e-5 && iterations < 60) {
      const mid = (fail + pass) / 2;
      if (ok(render(mid, C, h))) pass = mid;
      else fail = mid;
      iterations++;
    }
    return { L: pass, iterations, width: Math.abs(pass - fail) };
  };
  const candidates = [];
  for (const end of [0, 1]) if (ok(render(end, C, h))) candidates.push(refine(L0, end));
  if (!candidates.length) {
    const passing = [];
    for (let i = 0; i <= GRID; i++) if (ok(render(i / GRID, C, h))) passing.push(i / GRID);
    if (passing.length) {
      const nearest = passing.sort((a, b) => Math.abs(a - L0) - Math.abs(b - L0))[0];
      const step = nearest > L0 ? -1 / GRID : 1 / GRID;
      candidates.push(refine(Math.min(1, Math.max(0, nearest + step)), nearest));
    }
  }
  if (!candidates.length) {
    if (alpha < 1)
      return { ...solveTone({ lch, alpha: 1 }, backgrounds, ratio, reach, extra), alphaRaised: true };
    return null;
  }
  const best = candidates.sort((a, b) => Math.abs(a.L - L0) - Math.abs(b.L - L0))[0];
  return { rgb: render(best.L, C, h), alpha, L: best.L, adjusted: true, ...best };
}

// --- Resolution ------------------------------------------------------------------------------------

const REF = /^\{(palette|key|color)\.([\w-]+)(?:\.(\d+))?\}$/;

function preference(input, ctx, where) {
  const spec = typeof input === "string" ? { ref: input } : input;
  const m = REF.exec(spec?.ref || "");
  if (!m)
    throw new Error(`${where}: expected {palette.name.tone}, {key.name} or {color.role}, got ${spec?.ref}`);
  const [, kind, name, tone] = m;
  const alpha = spec.alpha ?? 1;
  if (kind === "palette") {
    const palette = ctx.palettes[name];
    if (!palette) throw new Error(`${where}: unknown palette ${name}`);
    const step = palette.tones[tone];
    if (!step) throw new Error(`${where}: palette ${name} has no tone ${tone}`);
    return { lch: step.lch, rgb: step.rgb, alpha, source: `palette.${name}.${tone}` };
  }
  if (kind === "key") {
    if (!(name in ctx.keys)) throw new Error(`${where}: unknown key ${name}`);
    const key = keyColor(ctx.keys[name], where);
    return { lch: key.lch, rgb: key.rgb, alpha, source: `key.${name}` };
  }
  const solved = ctx.solved[name];
  if (!solved) throw new Error(`${where}: color.${name} is not resolved yet`);
  return { lch: solved.lch, rgb: solved.rgb, alpha: solved.alpha, source: `color.${name}` };
}

const dependencies = (input) => {
  const ref = typeof input === "string" ? input : input?.ref;
  const m = REF.exec(ref || "");
  return m && m[1] === "color" ? [m[2]] : [];
};

// Hover and pressed state layers: primary at the mode's state opacity over a background.
const stateBackgrounds = (bgs, primary, opacities) =>
  bgs.flatMap((bg) => [
    bg,
    ...opacities.map((opacity) => quantize(composite(primary.rgb, opacity * primary.alpha, bg))),
  ]);

function solveCombination(sources, brandName, mode, level, palettesFor) {
  const { registry, system } = sources;
  const brand = sources.brands[brandName];
  const policy = system.contrast[level];
  const sheen = sources.base.glass["tint-sheen"].$value;
  const opacities = ["hover-opacity", "pressed-opacity"].map((k) => system.states[k][mode]);
  const ctx = { palettes: palettesFor, keys: brand.keys, solved: {} };
  const inputs = {};
  for (const name of colorRoles(registry)) {
    const role = registry.roles[`color.${name}`];
    if (name.startsWith("chart-")) continue;
    const source = role.owner === "brand" ? brand.roles[name] : system.roles[name];
    if (!source?.[mode]) throw new Error(`No ${mode} input for color.${name}`);
    // An input may name a different preference for more contrast: { "light", "dark", "more": { … } }.
    inputs[name] = (level === "more" && source.more?.[mode]) || source[mode];
  }
  // Roles drawn on a role, with the ratio each needs: the role must leave room for them. Only the main
  // group counts; a further group (contrast.also) is a floor the drawn role meets by itself.
  const dependents = {};
  for (const [path, role] of Object.entries(registry.roles))
    if (role.contrast?.kind && path.startsWith("color."))
      for (const on of role.contrast.on || [])
        (dependents[on.slice("color.".length)] ??= []).push(role.contrast.kind);
  const also = (role) => role.contrast?.also || [];
  // Order: a role after every role it references or is drawn on.
  const order = [];
  const visit = (name, trail = []) => {
    if (order.includes(name)) return;
    if (trail.includes(name)) throw new Error(`Role cycle: ${[...trail, name].join(" → ")}`);
    const role = registry.roles[`color.${name}`];
    const deps = [
      ...dependencies(inputs[name]),
      ...(role.contrast?.on || []).map((p) => p.slice("color.".length)),
      ...also(role).flatMap((g) => g.on.map((p) => p.slice("color.".length))),
      ...(role.contrast?.states || also(role).some((g) => g.states) ? ["primary"] : []),
    ];
    for (const dep of deps) visit(dep, [...trail, name]);
    order.push(name);
  };
  for (const name of Object.keys(inputs)) visit(name);

  const report = [];
  for (const name of order) {
    const role = registry.roles[`color.${name}`];
    const where = `${brandName}/${mode}/${level} color.${name}`;
    const pref = preference(inputs[name], ctx, where);
    let backgrounds = (role.contrast?.on || []).map((p) => ctx.solved[p.slice("color.".length)].rgb);
    if (role.contrast?.states) backgrounds = stateBackgrounds(backgrounds, ctx.solved.primary, opacities);
    // Text allowed on glass also has to hold on the fully opaque tint under its sheen.
    if (Object.values(strip(system.glass.materials)).some((list) => list.includes(`color.${name}`))) {
      const fill = glassFill(system, sheen, ctx.solved.surface, mode);
      backgrounds = [...backgrounds, quantize(composite(WHITE, fill.sheen, fill.tint.rgb))];
    }
    const ratio = role.contrast ? policy[role.contrast.kind] : 0;
    const reach = Math.max(0, ...(dependents[name] || []).map((d) => policy[d]));
    const extra = also(role).map((g) => {
      const bgs = g.on.map((p) => ctx.solved[p.slice("color.".length)].rgb);
      return {
        backgrounds: g.states ? stateBackgrounds(bgs, ctx.solved.primary, opacities) : bgs,
        ratio: policy[g.kind],
      };
    });
    const result = solveTone(pref, backgrounds, ratio, reach, extra);
    if (!result) throw new Error(`${where}: no lightness reaches ${ratio}:1 against its backgrounds`);
    const value = { ...result, lch: [result.L, pref.lch[1], pref.lch[2]], source: pref.source };
    if (!result.adjusted) value.lch = pref.lch;
    ctx.solved[name] = value;
    report.push({
      role: `color.${name}`,
      source: pref.source,
      ratio,
      from: pref.lch[0],
      to: value.lch[0],
      adjusted: result.adjusted,
      iterations: result.iterations,
      width: result.width,
    });
  }
  return { solved: ctx.solved, report };
}

// --- Data visualization ----------------------------------------------------------------------------

// The "other" series: a system gray per mode (OKLCH in system.dataviz.other), the same for every brand.
const otherPreference = (system, mode) => {
  const lch = system.dataviz.other[mode];
  if (!Array.isArray(lch) || lch.length !== 3 || !lch.every(Number.isFinite))
    throw new Error(`system.dataviz.other.${mode}: expected OKLCH [lightness, chroma, hue]`);
  return { lch, rgb: render(...lch), alpha: 1, source: "dataviz.other" };
};

const CVD_TYPES = Object.keys(CVD);
// Smallest difference between two colors under normal vision and each simulated deficiency.
export const cvdDistance = (a, b) =>
  Math.min(deltaE(a, b), ...CVD_TYPES.map((t) => deltaE(simulate(a, t), simulate(b, t))));

export const minPairwise = (colors) => {
  let min = Infinity;
  for (let i = 0; i < colors.length; i++)
    for (let j = i + 1; j < colors.length; j++) min = Math.min(min, cvdDistance(colors[i], colors[j]));
  return min;
};

// Choose the hue set jointly for both modes: the best light-mode sets from a greedy search, each paired
// with its best dark-mode lightness per hue, keeping the pair whose smaller minimum difference is largest.
function searchDataviz(sources, statuses, surfaces, others, statusCvd) {
  const { dataviz } = sources.system;
  // Candidates already meet the strictest non-text policy, so the solver never moves a chart color and
  // every contrast level draws the same, equally distinct series.
  const policy = Math.max(...CONTRASTS.map((level) => sources.system.contrast[level].ui));
  const gap = (a, b) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));
  const prepare = (mode) => {
    const cands = dataviz.hues.flatMap((h) =>
      dataviz.lightness[mode]
        .map((L) => ({ h, L, rgb: render(L, dataviz.chroma, h) }))
        .filter(
          (c) =>
            surfaces[mode].every((bg) => contrast(c.rgb, bg) >= policy) &&
            statuses[mode].every((st) => deltaE(c.rgb, st) >= dataviz.minStatusDifference),
        ),
    );
    return {
      cands,
      d: cands.map((a) => cands.map((b) => cvdDistance(a.rgb, b.rgb))),
      // The neutral "other" series of every brand counts as a fixed member of the set.
      toOther: cands.map((c) => Math.min(...others[mode].map((o) => cvdDistance(c.rgb, o)))),
    };
  };
  const scoreOf = ({ d, toOther }, set) => {
    let score = Math.min(...set.map((i) => toOther[i]));
    for (let i = 0; i < set.length; i++)
      for (let j = i + 1; j < set.length; j++) score = Math.min(score, d[set[i]][set[j]]);
    return score;
  };
  // A reviewed system plan avoids repeating the combinatorial search. It must use configured
  // candidates and pass the same rendered-color floors; malformed or inaccessible plans fail loudly.
  if (dataviz.count > 5 && dataviz.plan === undefined)
    throw new Error("Data visualization: larger palettes require a validated system plan");
  if (dataviz.plan !== undefined) {
    const fail = (reason) => {
      throw new Error(`Data visualization: invalid system plan: ${reason}`);
    };
    if (!dataviz.plan || typeof dataviz.plan !== "object") fail("expected a light/dark plan");
    const selected = {};
    for (const mode of MODES) {
      const plan = dataviz.plan[mode];
      if (!Array.isArray(plan) || plan.length !== dataviz.count)
        fail(`${mode} needs ${dataviz.count} colors`);
      selected[mode] = plan.map((lch) => {
        if (!Array.isArray(lch) || lch.length !== 3 || !lch.every(Number.isFinite))
          fail(`${mode} coordinates must be finite OKLCH triples`);
        const [L, C, h] = lch;
        if (C !== dataviz.chroma || !dataviz.hues.includes(h) || !dataviz.lightness[mode].includes(L))
          fail(`${mode} color is outside configured candidates`);
        return render(L, C, h);
      });
      const colors = selected[mode];
      if (colors.some((c) => surfaces[mode].some((bg) => contrast(c, bg) < policy)))
        fail(`${mode} surface contrast is below ${policy}:1`);
      if (minPairwise(colors) < dataviz.minDifference) fail(`${mode} series difference is below its floor`);
      if (minPairwise([...colors, ...others[mode]]) < dataviz.minDifferenceWithOther)
        fail(`${mode} other-series difference is below its floor`);
      if (colors.some((c) => statuses[mode].some((st) => deltaE(c, st) < dataviz.minStatusDifference)))
        fail(`${mode} status difference is below its floor`);
      if (
        colors.some((c) => statusCvd[mode].some((st) => cvdDistance(c, st) < dataviz.minStatusCvdDifference))
      )
        fail(`${mode} simulated status difference is below its floor`);
    }
    const hues = dataviz.plan.light.map((lch) => lch[2]);
    if (dataviz.plan.dark.some((lch, i) => lch[2] !== hues[i]))
      fail("modes must keep series hues in the same order");
    if (hues.some((h, i) => hues.slice(i + 1).some((other) => gap(h, other) < dataviz.minHueGap)))
      fail("hues are too close for the configured search heuristic");
    return { hues, plan: dataviz.plan };
  }
  const light = prepare("light");
  const dark = prepare("dark");
  const n = light.cands.length;
  const clash = (a, b) => gap(light.cands[a].h, light.cands[b].h) < dataviz.minHueGap;
  const sets = new Map();
  for (let a = 0; a < n; a++)
    for (let b = a + 1; b < n; b++) {
      if (clash(a, b)) continue;
      const set = [a, b];
      while (set.length < dataviz.count) {
        let pick = -1;
        let pickScore = -1;
        for (let c = 0; c < n; c++) {
          if (set.some((i) => clash(i, c))) continue;
          const sc = Math.min(light.toOther[c], ...set.map((i) => light.d[i][c]));
          if (sc > pickScore) [pick, pickScore] = [c, sc];
        }
        if (pick < 0) break;
        set.push(pick);
      }
      if (set.length < dataviz.count) continue;
      const key = [...set].sort((x, y) => x - y).join(",");
      if (!sets.has(key)) sets.set(key, { set, score: scoreOf(light, set) });
    }
  const bestDark = (hues) => {
    const byHue = hues.map((h) => dark.cands.map((c, i) => [c, i]).filter(([c]) => c.h === h));
    let best = { score: -1, set: [] };
    if (byHue.some((list) => !list.length)) return best;
    const walk = (k, chosen) => {
      if (k === byHue.length) {
        const score = scoreOf(dark, chosen);
        if (score > best.score) best = { score, set: [...chosen] };
        return;
      }
      for (const [, i] of byHue[k]) walk(k + 1, [...chosen, i]);
    };
    walk(0, []);
    return best;
  };
  let winner = null;
  for (const entry of [...sets.values()].sort((x, y) => y.score - x.score).slice(0, dataviz.shortlist)) {
    const hues = entry.set.map((i) => light.cands[i].h);
    const darkSet = bestDark(hues);
    const score = Math.min(entry.score, darkSet.score);
    if (!winner || score > winner.score) winner = { score, light: entry.set, dark: darkSet.set };
  }
  if (!winner || winner.score < 0) throw new Error("Data visualization: no hue set meets the constraints");
  // Series order: the most distinct pair first, then each next color as far from the earlier ones as possible.
  const pairs = winner.light.map((li, k) => ({ light: light.cands[li], dark: dark.cands[winner.dark[k]] }));
  const ordered = [];
  const rest = [...pairs];
  const far = (a, b) => Math.min(cvdDistance(a.light.rgb, b.light.rgb), cvdDistance(a.dark.rgb, b.dark.rgb));
  let first = [0, 1];
  let farthest = -1;
  for (let i = 0; i < rest.length; i++)
    for (let j = i + 1; j < rest.length; j++)
      if (far(rest[i], rest[j]) > farthest) [farthest, first] = [far(rest[i], rest[j]), [i, j]];
  ordered.push(rest[first[0]], rest[first[1]]);
  for (const i of first.sort((a, b) => b - a)) rest.splice(i, 1);
  while (rest.length) {
    let pick = 0;
    let best = -1;
    rest.forEach((c, i) => {
      const sc = Math.min(...ordered.map((o) => far(o, c)));
      if (sc > best) [pick, best] = [i, sc];
    });
    ordered.push(...rest.splice(pick, 1));
  }
  return {
    hues: ordered.map((c) => c.light.h),
    plan: {
      light: ordered.map((c) => [c.light.L, dataviz.chroma, c.light.h]),
      dark: ordered.map((c) => [c.dark.L, dataviz.chroma, c.dark.h]),
    },
  };
}

// --- Glass -----------------------------------------------------------------------------------------

const GRAYS = Array.from({ length: 256 }, (_, i) => [i / 255, i / 255, i / 255]);

// Tint and fill sheen per mode (system.glass).
function glassFill({ glass }, sheen, { L, lch, rgb }, mode) {
  const shift = glass.tint[mode];
  return {
    tint: {
      rgb: shift ? quantize(gamutMap([L + shift, lch[1], lch[2]])) : rgb,
      L: L + shift,
      source: "color.surface",
      adjusted: !!shift,
    },
    sheen: glass.sheen[mode] === "fill" ? sheen : 0,
  };
}

export const glassBackdrop = (tint, alpha, gray, sheen) =>
  quantize(composite(WHITE, sheen, composite(tint, alpha, gray)));

// A browser composites the tint and the sheen with its own rounding, which can land one 8-bit step to
// either side of ours: the renderings the solved opacity has to hold over.
export const glassBackdrops = (tint, alpha, gray, sheen) => {
  const bg = glassBackdrop(tint, alpha, gray, sheen);
  return [-1, 0, 1].map((step) => bg.map((c) => Math.min(1, Math.max(0, c + step / 255))));
};

// Smallest opacity (in hundredths) at which every allowed text role reaches the ratio over every gray
// backdrop, as any browser rounds it, and stays there at every higher opacity.
export function solveGlass(tint, texts, ratio, sheen) {
  const passes = (alpha) =>
    GRAYS.every((gray) =>
      glassBackdrops(tint, alpha, gray, sheen).every((bg) => texts.every((t) => contrast(t, bg) >= ratio)),
    );
  if (!passes(1)) return null;
  let alpha = 100;
  while (alpha > 0 && passes((alpha - 1) / 100)) alpha--;
  return alpha / 100;
}

// --- Everything ------------------------------------------------------------------------------------

export function resolveTheme(sources) {
  const { registry, system } = sources;
  for (const brand of Object.values(sources.brands)) validateBrand(brand, registry, system);
  const brandNames = Object.keys(sources.brands);
  const shipped = sources.shipped || brandNames;
  // With a chart plan given, any set of brands may be solved (the theme function solves one); without
  // one, the plan is searched over exactly the shipped brands.
  if (!sources.dataviz && JSON.stringify(shipped) !== JSON.stringify(registry.axes.brand.values))
    throw new Error(`Brands in tokens/brands (${shipped}) must match the registry's brand axis`);
  const pal = Object.fromEntries(brandNames.map((b) => [b, palettes(sources, b)]));
  const combos = {};
  const solverReport = [];
  for (const b of brandNames)
    for (const mode of MODES)
      for (const level of CONTRASTS) {
        const { solved, report } = solveCombination(sources, b, mode, level, pal[b]);
        (combos[b] ??= {})[mode] ??= {};
        combos[b][mode][level] = solved;
        solverReport.push(...report.map((r) => ({ brand: b, mode, contrast: level, ...r })));
      }

  // Data visualization, searched against every brand's surfaces and status roles at every contrast level,
  // unless the sources carry the plan.
  const statusNames = ["success", "warning", "danger", "info", "focus"];
  const per = (mode, pick) =>
    brandNames.flatMap((b) => CONTRASTS.flatMap((level) => pick(combos[b][mode][level])));
  const surfaces = Object.fromEntries(
    MODES.map((m) => [m, per(m, (s) => [s.surface.rgb, s["surface-raised"].rgb])]),
  );
  const statuses = Object.fromEntries(MODES.map((m) => [m, per(m, (s) => statusNames.map((n) => s[n].rgb))]));
  const others = Object.fromEntries(MODES.map((m) => [m, [otherPreference(system, m).rgb]]));
  const statusCvd = Object.fromEntries(
    MODES.map((m) => [m, per(m, (s) => statusNames.slice(0, 4).map((n) => s[n].rgb))]),
  );
  const dataviz = sources.dataviz || searchDataviz(sources, statuses, surfaces, others, statusCvd);
  const datavizReport = [];
  for (const b of brandNames)
    for (const mode of MODES)
      for (const level of CONTRASTS) {
        const solved = combos[b][mode][level];
        const ratio = system.contrast[level].ui;
        const bgs = [solved.surface.rgb, solved["surface-raised"].rgb];
        dataviz.plan[mode].forEach((lch, i) => {
          const result = solveTone({ lch }, bgs, ratio);
          if (!result) throw new Error(`${b}/${mode}/${level} color.chart-${i + 1}: unreachable`);
          solved[`chart-${i + 1}`] = {
            ...result,
            lch: [result.L, lch[1], lch[2]],
            source: `dataviz.${i + 1}`,
          };
        });
        const otherPref = otherPreference(system, mode);
        const other = solveTone(otherPref, bgs, ratio);
        if (!other) throw new Error(`${b}/${mode}/${level} color.chart-other: unreachable`);
        solved["chart-other"] = {
          ...other,
          lch: [other.L, otherPref.lch[1], otherPref.lch[2]],
          source: otherPref.source,
        };
        const series = Array.from({ length: system.dataviz.count }, (_, i) => solved[`chart-${i + 1}`].rgb);
        datavizReport.push({
          brand: b,
          mode,
          contrast: level,
          minDifference: minPairwise(series),
          minDifferenceWithOther: minPairwise([...series, solved["chart-other"].rgb]),
          minStatusDifference: Math.min(
            ...series.flatMap((c) => statusNames.slice(0, 4).map((n) => deltaE(c, solved[n].rgb))),
          ),
          // The same pairs under each simulated color-vision deficiency too (the smallest of the four views).
          minStatusCvdDifference: Math.min(
            ...series.flatMap((c) => statusNames.slice(0, 4).map((n) => cvdDistance(c, solved[n].rgb))),
          ),
        });
      }

  // Glass tint opacities.
  const sheen = sources.base.glass["tint-sheen"].$value;
  const glassReport = [];
  for (const b of brandNames)
    for (const mode of MODES)
      for (const level of CONTRASTS) {
        const solved = combos[b][mode][level];
        const fill = glassFill(system, sheen, solved.surface, mode);
        const ratio = system.contrast[level].text;
        const out = {};
        for (const [material, roles] of Object.entries(strip(system.glass.materials))) {
          const texts = roles.map((p) => solved[p.slice("color.".length)].rgb);
          const alpha = solveGlass(fill.tint.rgb, texts, ratio, fill.sheen);
          if (alpha === null)
            throw new Error(`${b}/${mode}/${level}: ${material} cannot carry ${roles.join(", ")}`);
          out[material] = alpha;
        }
        solved.__glass = { tint: fill.tint, fill: fill.sheen, ...out };
        glassReport.push({ brand: b, mode, contrast: level, ...out });
      }

  // APCA, advisory only.
  const apcaReport = [];
  for (const b of brandNames)
    for (const mode of MODES)
      for (const level of CONTRASTS) {
        const solved = combos[b][mode][level];
        for (const [path, role] of Object.entries(registry.roles))
          if (role.contrast?.kind === "text")
            for (const on of role.contrast.on) {
              const fg = solved[path.slice(6)];
              const bg = solved[on.slice(6)].rgb;
              apcaReport.push({
                brand: b,
                mode,
                contrast: level,
                role: path,
                on,
                Lc: apca(over(fg, bg), bg),
              });
            }
      }

  return {
    brands: brandNames,
    palettes: pal,
    combos,
    states: system.states,
    dataviz: { hues: dataviz.hues, plan: dataviz.plan },
    report: {
      solver: solverReport,
      dataviz: { hues: dataviz.hues, combos: datavizReport },
      glass: glassReport,
      apca: apcaReport,
    },
  };
}

// CSS text for a solved color.
export const cssColor = ({ rgb, alpha = 1 }) =>
  alpha < 1 ? `rgb(${rgb.map((c) => Math.round(c * 255)).join(" ")} / ${+alpha.toFixed(3)})` : toHex(rgb);
