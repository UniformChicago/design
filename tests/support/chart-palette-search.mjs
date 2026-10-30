// Reproduce the bounded threshold-graph search that selected the authored eight-color system plan.
// It preserves all accessibility floors, prunes partial cliques, and keeps hue identity across modes.
import { loadSources, resolveTheme, cvdDistance, readBrand } from "../../build/theme.mjs";
import { brandFromColors, normalizeInput } from "../../build/theme-api.mjs";
import { gamutMap, quantize, contrast, deltaE, toHex } from "../../build/color.mjs";
const data = loadSources(new URL("../..", import.meta.url).pathname);
// Adopter surfaces can move system status roles, so include the existing awkward-brand cases
// as search constraints rather than accepting a palette that only works on the shipped surfaces.
for (const [name, colors] of Object.entries({
  red: { primary: "#d0021b" },
  sand: { primary: "#8a6d3b", neutral: "#c2b280" },
  pale: { primary: "#fff2a8", secondary: "#e8f7ff", neutral: "#fffbe0" },
  lime: { primary: "#a4ff00", neutral: "#b5ff3d" },
  black: { primary: "#000000" },
  white: { primary: "#ffffff" },
  extreme: { primary: [1, 0.4, 359.9] },
}))
  data.brands[name] = brandFromColors(normalizeInput({ name, colors }, data));
data.brands.butter = readBrand(new URL("../fixtures/brands/butter.json", import.meta.url).pathname);
// Use the existing plan only to resolve role backgrounds; the threshold search below chooses afresh.
data.dataviz = { hues: data.system.dataviz.plan.light.map((v) => v[2]), plan: data.system.dataviz.plan };
const model = resolveTheme(data);
const cfg = structuredClone(data.system.dataviz);
let nodes = 0,
  attempts = 0;
const started = Date.now();
const deadline = started + 28000;
const check = () => {
  if (++nodes % 100 === 0 && Date.now() > deadline) throw Error("28-second diagnostic bound");
};
const candidates = {};
const info = {};
const policy = Math.max(...["standard", "more"].map((k) => data.system.contrast[k].ui));
const gap = (a, b) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));
for (const mode of ["light", "dark"]) {
  const combos = Object.values(model.combos).flatMap((b) => Object.values(b[mode]));
  const surfaces = combos.flatMap((c) => [c.surface.rgb, c["surface-raised"].rgb]);
  const statuses = combos.flatMap((c) =>
    ["success", "warning", "danger", "info", "focus"].map((k) => c[k].rgb),
  );
  const statusesCvd = combos.flatMap((c) => ["success", "warning", "danger", "info"].map((k) => c[k].rgb));
  const other = quantize(gamutMap(cfg.other[mode]));
  candidates[mode] = cfg.hues
    .flatMap((h) => cfg.lightness[mode].map((L) => ({ L, h, rgb: quantize(gamutMap([L, cfg.chroma, h])) })))
    .filter(
      (c) =>
        surfaces.every((s) => contrast(c.rgb, s) >= policy) &&
        statuses.every((s) => deltaE(c.rgb, s) >= cfg.minStatusDifference) &&
        statusesCvd.every((s) => cvdDistance(c.rgb, s) >= cfg.minStatusCvdDifference) &&
        cvdDistance(c.rgb, other) >= cfg.minDifferenceWithOther,
    );
  info[mode] = { surfaces, statuses, statusesCvd, other };
}
const c = candidates.light;
const adj = c.map(
  (a, i) =>
    new Set(
      c.flatMap((b, j) =>
        j !== i && gap(a.h, b.h) >= cfg.minHueGap && cvdDistance(a.rgb, b.rgb) >= cfg.minDifference
          ? [j]
          : [],
      ),
    ),
);
const darkPlan = (hues) => {
  const walk = (groups, chosen) => {
    check();
    if (!groups.length) return chosen;
    if (groups.some((g) => !g.length)) return null;
    const sorted = [...groups].sort((a, b) => a.length - b.length);
    for (const a of sorted[0]) {
      const r = walk(
        sorted.slice(1).map((g) => g.filter((b) => cvdDistance(a.rgb, b.rgb) >= cfg.minDifference)),
        [...chosen, a],
      );
      if (r) return r;
    }
    return null;
  };
  return walk(
    hues.map((h) => candidates.dark.filter((c) => c.h === h)),
    [],
  );
};
let result;
const walk = (available, chosen) => {
  check();
  if (chosen.length === cfg.count) {
    attempts++;
    const d = darkPlan(chosen.map((i) => c[i].h));
    if (d) return { light: chosen.map((i) => c[i]), dark: chosen.map((i) => d.find((v) => v.h === c[i].h)) };
    return null;
  }
  if (available.length + chosen.length < cfg.count) return null;
  // Degree ordering finds a dense feasible pocket first; forward filtering only visits cliques.
  const sorted = [...available].sort((a, b) => b[1] - a[1]);
  while (sorted.length + chosen.length >= cfg.count) {
    const [i] = sorted.shift();
    const next = sorted.filter(([j]) => adj[i].has(j));
    const r = walk(next, [...chosen, i]);
    if (r) return r;
  }
  return null;
};
try {
  result = walk(
    c.map((_, i) => [i, adj[i].size]),
    [],
  );
} catch (e) {
  console.log(e.message);
}
const summarize = (plan, mode) => {
  const { surfaces, statuses, statusesCvd, other } = info[mode];
  return {
    plan: plan.map((v) => [v.L, cfg.chroma, v.h]),
    hex: plan.map((v) => toHex(v.rgb)),
    minContrast: Math.min(...plan.flatMap((c) => surfaces.map((s) => contrast(c.rgb, s)))),
    minDifference: Math.min(
      ...plan.flatMap((a, i) => plan.slice(i + 1).map((b) => cvdDistance(a.rgb, b.rgb))),
    ),
    minDifferenceWithOther: Math.min(...plan.map((c) => cvdDistance(c.rgb, other))),
    minStatusDifference: Math.min(...plan.flatMap((c) => statuses.map((s) => deltaE(c.rgb, s)))),
    minStatusCvdDifference: Math.min(...plan.flatMap((c) => statusesCvd.map((s) => cvdDistance(c.rgb, s)))),
  };
};
const out = {
  elapsedMs: Date.now() - started,
  nodes,
  attempts,
  config: cfg,
  candidateCount: Object.fromEntries(Object.entries(candidates).map(([k, v]) => [k, v.length])),
  found: !!result,
  ...(result
    ? {
        hues: result.light.map((c) => c.h),
        light: summarize(result.light, "light"),
        dark: summarize(result.dark, "dark"),
      }
    : {}),
};
console.log(JSON.stringify(out, null, 2));
if (!result) process.exitCode = 1;
