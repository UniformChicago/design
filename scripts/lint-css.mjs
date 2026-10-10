#!/usr/bin/env node
// Stylesheet lint for the kit's own sources.
//   Browser floor  Every property, value keyword, function, selector, at-rule and media feature is
//                  Baseline "widely available" (web-features data), or sits inside @supports with a
//                  working fallback outside it.
//   Animation      Transitions animate only transform and opacity, or color/background-color for at most
//                  200ms; keyframes change only transform and opacity. Layout properties never animate.
//   Focus          A rule may remove an outline (outline: none or 0) only when the same rule draws another
//                  indicator (box-shadow or border). Keyboard focus is never hidden by a viewport or input flag.
//   Hover          :hover styles sit behind a hover media query, so touch screens never keep a sticky hover.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { createRequire } from "node:module";
import { parse, walk, splitSelectors, declarations } from "../build/css.mjs";

const ROOT = new URL("..", import.meta.url).pathname;
const { features } = createRequire(import.meta.url)("web-features/data.json");
const status = new Map(); // compat key -> baseline status
for (const feature of Object.values(features)) {
  for (const key of feature.compat_features || []) status.set(key, feature.status?.baseline);
  for (const [key, value] of Object.entries(feature.status?.by_compat_key || {}))
    status.set(key, value.baseline);
}
const typeFunctions = new Map(); // function name -> compat keys under css.types
for (const key of status.keys())
  if (key.startsWith("css.types.")) {
    const name = key.split(".").pop().toLowerCase();
    typeFunctions.set(name, [...(typeFunctions.get(name) || []), key]);
  }

// Known findings that a later stage removes. An entry that no longer matches is itself an error, so the
// list can only shrink.
const KNOWN = [];

// Features that fail safe: a browser without them ignores the declaration and renders its default, so no
// @supports fallback is needed. Anything that changes layout or meaning never belongs here.
const FAIL_SAFE = [
  [/^css\.properties\.cursor(\.|$)/, "pointer-only; touch browsers have no cursor"],
  [/^css\.properties\.accent-color(\.|$)/, "native controls keep their default color"],
  [/^css\.properties\.scrollbar-(width|gutter|color)(\.|$)/, "default scrollbars remain"],
  [/^css\.properties\.overscroll-behavior(-[xy])?(\.|$)/, "scroll chaining keeps its default"],
  [/^css\.properties\.backdrop-filter(\.|$)/, "the translucent background stays readable without blur"],
  [/^css\.properties\.user-select(\.|$)/, "Safari reads the -webkit- prefixed declaration beside it"],
  [
    /^css\.selectors\.popover-open$/,
    "popover is used deliberately; scripts check support and keep content inline",
  ],
];

const problems = [];
const used = new Set();
const report = (file, rule, detail) => {
  const known = KNOWN.find((k) => file.endsWith(k.file) && k.rule === rule && detail.includes(k.match));
  if (known) return used.add(known);
  problems.push(`${file}: [${rule}] ${detail}`);
};
const floor = (file, key, where) => {
  const value = status.get(key);
  if (value === undefined || value === "high" || FAIL_SAFE.some(([pattern]) => pattern.test(key))) return;
  report(
    file,
    "browser-floor",
    `${where} is ${value === "low" ? "newly available" : "not Baseline"} (${key}); put it inside @supports with a fallback`,
  );
};

const ALLOWED_TRANSITION = new Set(["transform", "opacity", "color", "background-color", "none"]);
const parseMs = (text) => {
  const m = text.match(/(-?[\d.]+)(ms|s)\b/);
  return m ? Number(m[1]) * (m[2] === "s" ? 1000 : 1) : 0;
};

for (const name of readdirSync(join(ROOT, "components/src")).sort()) {
  const file = `components/src/${name}`;
  const items = parse(readFileSync(join(ROOT, file), "utf8"));
  walk(items, (rule, context) => {
    const enhanced = context.some((at) => at.name === "supports");
    for (const at of context) {
      if (!enhanced) floor(file, `css.at-rules.${at.name}`, `@${at.name}`);
      if (at.name === "media" && !enhanced)
        for (const m of at.prelude.matchAll(/\(\s*(?:min-|max-)?([a-z-]+)\s*[:)]/g))
          floor(file, `css.at-rules.media.${m[1]}`, `@media (${m[1]})`);
    }
    if (rule.type === "raw" && rule.name === "keyframes") {
      for (const frame of parse(rule.body))
        for (const [property] of declarations(frame.body || ""))
          if (!["transform", "opacity"].includes(property))
            report(
              file,
              "animation",
              `@keyframes ${rule.prelude} changes ${property}; animate transform or opacity`,
            );
      return;
    }
    if (rule.type !== "rule") return;
    if (!enhanced)
      for (const selector of splitSelectors(rule.selector))
        for (const m of selector.matchAll(/(::?)([a-z][a-z-]*)/g))
          floor(file, `css.selectors.${m[2]}`, `${m[1]}${m[2]} in ${selector}`);
    const own = declarations(rule.body);
    const removesOutline = own.some(
      ([property, value]) =>
        (property === "outline" && /^(none|0)(\s|$)/.test(value.trim())) ||
        (property === "outline-style" && value.trim() === "none") ||
        (property === "outline-width" && /^0(px)?$/.test(value.trim())),
    );
    const indicator = own.some(
      ([property, value]) =>
        (property === "box-shadow" && value.trim() !== "none") ||
        (/^border(-(top|right|bottom|left|inline|block)(-(start|end))?)?(-width)?$/.test(property) &&
          !/^(none|0)(\s|$)/.test(value.trim())),
    );
    if (removesOutline && !indicator)
      report(
        file,
        "focus",
        `${rule.selector} removes the outline without a box-shadow or border in the same rule`,
      );
    if (
      !context.some((at) => at.name === "media" && /\bhover\s*:\s*hover\b/.test(at.prelude)) &&
      splitSelectors(rule.selector).some((selector) => /:hover\b/.test(selector))
    )
      report(file, "hover", `${rule.selector} styles :hover outside a hover media query`);
    for (const [property, value] of own) {
      if (property.startsWith("--") || property.startsWith("-")) continue;
      if (!enhanced) {
        floor(file, `css.properties.${property}`, property);
        const plain = value.replace(/var\([^)]*\)/g, "").replace(/"[^"]*"/g, "");
        for (const m of plain.matchAll(/\b([a-z][a-z-]*)\s*\(/g))
          for (const key of typeFunctions.get(m[1]) || []) floor(file, key, `${m[1]}() in ${property}`);
        for (const m of plain.matchAll(/(?<![\w-])([a-z][a-z-]*)(?![\w(-])/g))
          floor(file, `css.properties.${property}.${m[1]}`, `${property}: ${m[1]}`);
      }
      if (property === "transition" || property === "transition-property") {
        for (const part of splitSelectors(value)) {
          const animated = part.trim().split(/\s+/)[0];
          if (!ALLOWED_TRANSITION.has(animated))
            report(file, "animation", `transition: ${animated}; animate transform or opacity, never layout`);
          else if ((animated === "color" || animated === "background-color") && parseMs(part) > 200)
            report(
              file,
              "animation",
              `transition: ${animated} over ${parseMs(part)}ms; keep color changes to 200ms or less`,
            );
        }
      }
    }
  });
}
for (const known of KNOWN)
  if (!used.has(known))
    problems.push(`scripts/lint-css.mjs: KNOWN entry for ${known.file} no longer matches; remove it`);

if (problems.length) {
  console.error(`${problems.length} stylesheet problem(s):\n  ${problems.join("\n  ")}`);
  process.exit(1);
}
console.log(
  "Stylesheets meet the browser floor, the animation rules, the focus rule and the hover rule" +
    (KNOWN.length ? ` (${KNOWN.length} known finding(s) scheduled).` : "."),
);
