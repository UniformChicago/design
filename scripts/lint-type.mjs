#!/usr/bin/env node
// Type lint for the kit's own stylesheets (components/src, site, gallery).
//   Sizes       font-size, and the size in a font shorthand, is a type token (var(--u-font-size-*)), 0,
//               inherit or 1em, or a clamp/min/max/calc built only from tokens and viewport units. A literal
//               px, rem or other length is an error, so no text can fall under the floor. The floor itself
//               (12px, 0.75rem) is checked on the token values.
//   Tracking    letter-spacing is normal, 0, inherit or var(--u-letter-spacing-*).
//   Line height line-height is normal, inherit, var(--u-line-height-*) or a length (a box height); a bare
//               number is an error.
//   Uppercase   text-transform: uppercase only on an eyebrow selector.
//   Units       media queries use em, so they follow the reader's default size; px stays for targets,
//               borders and hairlines.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parse, walk, splitSelectors, declarations } from "../build/css.mjs";
import { typeScale } from "../build/type.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));

// Selectors whose text is an eyebrow: a short label above a heading. Everything else stays in sentence case.
export const EYEBROWS = [".u-eyebrow", ".s-group", ".s-spec-subtitle", ".s-hero-meta", ".s-typo-meta"];

const tokenNames = () => {
  const registry = JSON.parse(readFileSync(join(ROOT, "tokens/registry.json"), "utf8"));
  const names = { size: new Set(), tracking: new Set(), leading: new Set() };
  for (const role of Object.values(registry.roles)) {
    if (role.category === "font-size") names.size.add(role.css);
    if (role.category === "letter-spacing") names.tracking.add(role.css);
    if (role.category === "line-height") names.leading.add(role.css);
  }
  return names;
};

const tokenOnly = (value, names) => {
  // Only tokens, numbers, viewport/container units and arithmetic remain once the tokens are removed.
  let uses = 0;
  const rest = value.replace(/var\(\s*(--u-font-size-[\w-]+)\s*\)/g, (_, name) => {
    uses++;
    return names.size.has(name) ? " " : " ?unknown? ";
  });
  return (
    uses > 0 &&
    !/\?unknown\?/.test(rest) &&
    /^(?:clamp|min|max|calc|[\s,+*/()\-\d.]|vw|vh|vi|vb|cqw|cqi|%)*$/.test(rest)
  );
};

// Returns the problem text for a font-size value, or null.
export function sizeProblem(value, names) {
  const v = value.trim();
  if (/^(0|inherit|initial|unset|revert|1em|100%)$/.test(v)) return null;
  const single = v.match(/^var\(\s*(--u-font-size-[\w-]+)\s*\)$/);
  if (single) return names.size.has(single[1]) ? null : `${single[1]} is not a type token`;
  if (/^(clamp|min|max|calc)\(/.test(v) && tokenOnly(v, names)) return null;
  return `font size ${v} is not a type token; use var(--u-font-size-*)`;
}
export function trackingProblem(value, names) {
  const v = value.trim();
  if (/^(normal|0|inherit|initial|unset)$/.test(v)) return null;
  const single = v.match(/^var\(\s*(--u-letter-spacing-[\w-]+)\s*\)$/);
  if (single && names.tracking.has(single[1])) return null;
  return `letter-spacing ${v} is not a tracking token; use var(--u-letter-spacing-*)`;
}
export function leadingProblem(value, names) {
  const v = value.trim();
  if (/^(normal|inherit|initial|unset)$/.test(v)) return null;
  const single = v.match(/^var\(\s*(--u-line-height-[\w-]+)\s*\)$/);
  if (single && names.leading.has(single[1])) return null;
  if (/^[\d.]+(px|rem|em)$/.test(v) || /^calc\(/.test(v)) return null; // a box height, not a text leading
  return `line-height ${v} is not a line-height token; use var(--u-line-height-*)`;
}

// Splits a font shorthand into its size and line-height parts; null when it has no size (inherit, system fonts).
function fontParts(value) {
  const v = value.trim();
  if (/^(inherit|initial|unset|revert)$/.test(v)) return { skip: true };
  const m = v.match(
    /^(?:(?:italic|oblique|normal|small-caps|bold|[1-9]00|var\(--u-font-weight-[\w-]+\))\s+)*((?:clamp|min|max|calc|var)\((?:[^()]|\([^()]*\))*\)|[^\s/]+)(?:\/((?:var|calc)\((?:[^()]|\([^()]*\))*\)|[^\s]+))?\s+\S/,
  );
  return m ? { size: m[1], leading: m[2] } : { missing: true };
}

export function lintCss(file, text, names = tokenNames()) {
  const problems = [];
  const report = (rule, detail) => problems.push(`${file}: [${rule}] ${detail}`);
  walk(parse(text), (rule, context) => {
    for (const at of context)
      if (at.name === "media" && /\d(?:\.\d+)?px/.test(at.prelude))
        report(
          "media-units",
          `@media ${at.prelude} uses px; use em so breakpoints follow the reader's default size`,
        );
    if (rule.type !== "rule") return;
    const selectors = splitSelectors(rule.selector);
    for (const [property, value] of declarations(rule.body)) {
      if (property === "font-size") {
        const problem = sizeProblem(value, names);
        if (problem) report("font-size", `${rule.selector}: ${problem}`);
      } else if (property === "font") {
        const parts = fontParts(value);
        if (parts.missing)
          report("font", `${rule.selector}: font: ${value} has no size; set font-family instead`);
        if (parts.size) {
          const problem = sizeProblem(parts.size, names);
          if (problem) report("font-size", `${rule.selector}: ${problem}`);
        }
        if (parts.leading) {
          const problem = leadingProblem(parts.leading, names);
          if (problem) report("line-height", `${rule.selector}: ${problem}`);
        }
      } else if (property === "letter-spacing") {
        const problem = trackingProblem(value, names);
        if (problem) report("letter-spacing", `${rule.selector}: ${problem}`);
      } else if (property === "line-height") {
        const problem = leadingProblem(value, names);
        if (problem) report("line-height", `${rule.selector}: ${problem}`);
      } else if (property === "text-transform" && /uppercase/.test(value)) {
        if (
          !selectors.every((s) =>
            EYEBROWS.some((e) =>
              s
                .split(/[\s>+~]+/)
                .at(-1)
                .startsWith(e),
            ),
          )
        )
          report("uppercase", `${rule.selector}: uppercase is for eyebrows only (${EYEBROWS.join(", ")})`);
      }
    }
  });
  return problems;
}

export function sourceFiles(root = ROOT) {
  return [
    ...readdirSync(join(root, "components/src")).map((f) => `components/src/${f}`),
    ...readdirSync(join(root, "site")).map((f) => `site/${f}`),
    ...readdirSync(join(root, "gallery")).map((f) => `gallery/${f}`),
  ].filter((f) => f.endsWith(".css"));
}

// The floor is a property of the token values themselves.
export function floorProblems(root = ROOT) {
  const system = JSON.parse(readFileSync(join(root, "tokens/system.json"), "utf8"));
  const problems = [];
  try {
    typeScale(system.type);
  } catch (error) {
    problems.push(`tokens/system.json: [floor] ${error.message}`);
  }
  return problems;
}

export function lintType(root = ROOT) {
  const names = tokenNames();
  return [
    ...floorProblems(root),
    ...sourceFiles(root).flatMap((file) => lintCss(file, readFileSync(join(root, file), "utf8"), names)),
  ];
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const problems = lintType();
  if (problems.length) {
    console.error(`${problems.length} type problem(s):\n  ${problems.join("\n  ")}`);
    process.exit(1);
  }
  console.log(
    `Type lint: every font size, tracking and line height in ${sourceFiles().length} stylesheets comes from the tokens; sizes stay at or above the floor; uppercase only on eyebrows; media queries in em.`,
  );
}
