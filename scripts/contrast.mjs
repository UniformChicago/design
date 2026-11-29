#!/usr/bin/env node
// Contrast matrix. Resolves the published DTCG tokens (dist/tokens/resolver.json) for every brand × mode ×
// contrast combination and checks every rendered pair the role registry declares: each role against
// every background it is drawn on, with the hover and pressed state layers composited over those
// backgrounds where the registry says so, and each glass material's allowed text over every gray backdrop
// at its published tint opacity. Fails below the contrast policy in tokens/system.json (WCAG 2 ratios).
// APCA Lc is printed as advisory output only; it never fails the check.
//   node scripts/contrast.mjs            summary and failures
//   node scripts/contrast.mjs --verbose  every pair with its ratio and APCA Lc
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { contrast, composite, quantize, apca } from "../build/color.mjs";
import { resolveTokens } from "../build/dtcg.mjs";
import { contrastPairs } from "../build/theme.mjs";
import { cvdDistance } from "../build/theme-engine.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const VERBOSE = process.argv.includes("--verbose");
const read = (p) => JSON.parse(readFileSync(join(ROOT, p), "utf8"));
const registry = read("tokens/registry.json");
const system = read("tokens/system.json");
const resolver = read("dist/tokens/resolver.json");
const load = (file) => read(`dist/tokens/${file}`);

const rgbOf = (token, path) => {
  if (!token || token.type !== "color") throw new Error(`${path} is not a resolved color`);
  return { rgb: token.value.components, alpha: token.value.alpha ?? 1 };
};
const over = ({ rgb, alpha }, bg) => (alpha < 1 ? quantize(composite(rgb, alpha, bg)) : rgb);
const WHITE = [1, 1, 1];

let pairs = 0;
const failures = [];
const advisory = [];
const combos = [];
let statusCvd = { min: Infinity, at: "" };
for (const brand of registry.axes.brand.values)
  for (const mode of registry.axes.mode.values)
    for (const level of registry.axes.contrast.values) combos.push({ brand, mode, contrast: level });

for (const inputs of combos) {
  const label = `${inputs.brand}/${inputs.mode}/${inputs.contrast}`;
  const { tokens } = resolveTokens(resolver, inputs, load);
  const get = (path) => rgbOf(tokens.get(path), `${label} ${path}`);
  const policy = system.contrast[inputs.contrast];
  const layers = ["state.hover-layer", "state.pressed-layer"].map(get);
  for (const { path, on, kind, states } of contrastPairs(registry)) {
    const need = policy[kind];
    const fg = get(path);
    const base = over(get(on), WHITE);
    const backgrounds = [[on, base]];
    if (states)
      layers.forEach((layer, i) =>
        backgrounds.push([`${on} + ${i ? "pressed" : "hover"} layer`, over(layer, base)]),
      );
    for (const [name, bg] of backgrounds) {
      pairs++;
      const ratio = contrast(over(fg, bg), bg);
      const lc = apca(over(fg, bg), bg);
      if (kind === "text") advisory.push({ label, pair: `${path} on ${name}`, lc });
      const line = `${label}: ${path} on ${name} ${ratio.toFixed(2)}:1 (needs ${need}:1, ${kind}) APCA Lc ${lc.toFixed(1)}`;
      if (ratio < need) failures.push(line);
      else if (VERBOSE) console.log(`  ✓ ${line}`);
    }
  }
  // Chart colors against the status roles, under normal vision and each simulated deficiency (system.dataviz).
  const floor = system.dataviz.minStatusCvdDifference;
  for (let i = 1; i <= system.dataviz.count; i++)
    for (const status of ["success", "warning", "danger", "info"]) {
      pairs++;
      const distance = cvdDistance(get(`color.chart-${i}`).rgb, get(`color.${status}`).rgb);
      if (distance < statusCvd.min) statusCvd = { min: distance, at: `${label} chart-${i} vs ${status}` };
      if (distance < floor)
        failures.push(
          `${label}: chart-${i} vs ${status} differ by ${distance.toFixed(4)} under the simulated deficiencies (floor ${floor})`,
        );
    }
  // Glass: every allowed text role over every gray backdrop, tint at the published opacity, under the
  // sheen the mode draws over the fill.
  const tint = get("glass.tint");
  const sheen = tokens.get("glass.tint-sheen-fill").value;
  for (const [material, roles] of Object.entries(system.glass.materials)) {
    if (material.startsWith("$")) continue;
    const alpha = tokens.get(`glass.tint-alpha-${material}`).value;
    let worst = Infinity;
    for (let g = 0; g < 256; g++) {
      const gray = [g / 255, g / 255, g / 255];
      const bg = quantize(composite(WHITE, sheen, composite(tint.rgb, alpha, gray)));
      for (const path of roles) {
        pairs++;
        worst = Math.min(worst, contrast(get(path).rgb, bg));
      }
    }
    const line = `${label}: ${material} glass (tint ${alpha}) carries ${roles.join(", ")} at ${worst.toFixed(2)}:1 or more over every gray (needs ${policy.text}:1)`;
    if (worst < policy.text) failures.push(line);
    else if (VERBOSE) console.log(`  ✓ ${line}`);
  }
}

const weakest = advisory.sort((a, b) => Math.abs(a.lc) - Math.abs(b.lc)).slice(0, 5);
console.log(
  `APCA (advisory, not a gate): lowest |Lc| for text pairs: ${weakest.map((a) => `${a.label} ${a.pair} ${a.lc.toFixed(1)}`).join("; ")}`,
);
if (failures.length) {
  console.error(`${failures.length} pair(s) below the contrast policy:\n  ✗ ${failures.join("\n  ✗ ")}`);
  process.exit(1);
}
console.log(
  `Chart vs status (color-vision simulated): smallest OKLab distance ${statusCvd.min.toFixed(4)} (${statusCvd.at}), floor ${system.dataviz.minStatusCvdDifference}.`,
);
console.log(
  `Contrast matrix: ${pairs} rendered pairs across ${combos.length} brand × mode × contrast combinations meet the policy.`,
);
