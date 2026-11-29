#!/usr/bin/env node
// Type lint for the kit's own stylesheets (components/src, site, gallery).
//   Sizes       font-size, and the size in a font shorthand, is a type token (var(--u-font-size-*)), 0,
//               inherit or 1em, or a clamp/min/max/calc built only from tokens and viewport units. A literal
//               px, rem or other length is an error, so no text can fall under the floor. The floor itself
//               (12px, 0.75rem) is checked on the token values.
//   Fluid sizes A viewport unit in a font size is only ever added to a token inside calc(), as in
//               clamp(var(--u-font-size-display-1), calc(var(--u-font-size-display-1) + 2vw), ...). A bare
//               vw (clamp(a, 4vw, b)) does not grow with browser zoom or text size, which fails WCAG 1.4.4.
//   Tracking    letter-spacing is normal, 0, inherit or var(--u-letter-spacing-*).
//   Line height line-height is normal, inherit, var(--u-line-height-*) or a length (a box height); a bare
//               number is an error.
//   Uppercase   text-transform: uppercase only on .u-eyebrow (the one eyebrow selector); the source text of an
//               eyebrow stays in sentence case, and the transform is CSS only.
//   Measures    a text block (paragraph, heading, lede, hint, ...) limits its line length in ch or em, never
//               px or rem, so the measure follows the text size. Widgets and layout columns may use lengths.
//   Figures     the numbers in list prices, map markers, property facts, the calculator hint, meter values
//               and activity times use font-variant-numeric: tabular-nums (see REQUIRED_TABULAR).
//   Units       media queries use em, so they follow the reader's default size; px stays for targets,
//               borders and hairlines.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parse, walk, splitSelectors, declarations } from "../build/css.mjs";
import { typeScale } from "../build/type.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));

// The one selector whose text is uppercased: an eyebrow, a short label above a heading. Everything else stays
// in sentence case, including sidebar group links and tags.
export const EYEBROWS = [".u-eyebrow"];
const isEyebrow = (compound) => EYEBROWS.some((e) => compound === e || compound.startsWith(`${e}:`));

// Where figures must keep their width: selectors (matched on their ending) that need tabular-nums.
export const REQUIRED_TABULAR = [
  ".u-property__price",
  ".u-property__facts dd",
  ".u-map-marker",
  ".u-map-card strong",
  ".u-calculator__label-row .u-hint",
  ".u-calculator__percent",
  ".u-meter",
  ".u-activity small",
];

const VIEWPORT = /\d(?:vw|vh|vi|vb|vmin|vmax|cqw|cqh|cqi|cqb|cqmin|cqmax)(?![\w-])/;
// Top-level arguments of a function call's body.
const topLevelArgs = (body) => {
  const args = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < body.length; i++) {
    if (body[i] === "(") depth++;
    else if (body[i] === ")") depth--;
    else if (body[i] === "," && depth === 0) {
      args.push(body.slice(start, i));
      start = i + 1;
    }
  }
  args.push(body.slice(start));
  return args;
};
// A viewport unit must sit next to a type token in the same calc(), so the term grows with the text size.
function bareViewport(value) {
  const m = value.match(/^(clamp|min|max|calc)\(([\s\S]*)\)$/);
  if (!m) return false;
  const args = m[1] === "calc" ? [m[2]] : topLevelArgs(m[2]);
  return args.some((arg) => {
    const a = arg.trim();
    if (/^(clamp|min|max)\(/.test(a)) return bareViewport(a);
    return VIEWPORT.test(a) && !/var\(\s*--u-font-size-/.test(a);
  });
}

// A text block: an element or class that holds running text.
const TEXT_COMPOUND =
  /^(?:p|h[1-6]|li|dd|blockquote|figcaption|small)(?![\w-])|\.[\w-]*(?:lede|prose|hint|meta|caption|intro|copy|description|note|title|heading)(?![\w])/;
const ABSOLUTE_LENGTH = /^[\d.]+(?:px|rem|pt|pc|cm|mm|in)$/;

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
  if (/^(clamp|min|max|calc)\(/.test(v) && tokenOnly(v, names))
    return bareViewport(v)
      ? `font size ${v} uses a bare viewport unit; add it to a token inside calc(), as in calc(var(--u-font-size-display-1) + 2vw), so it grows with browser zoom and text size`
      : null;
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
        if (!selectors.every((s) => isEyebrow(s.split(/[\s>+~]+/).at(-1))))
          report("uppercase", `${rule.selector}: uppercase is for eyebrows only (${EYEBROWS.join(", ")})`);
      } else if (
        (property === "max-width" || property === "max-inline-size") &&
        ABSOLUTE_LENGTH.test(value.trim())
      ) {
        const text = selectors.filter((s) => TEXT_COMPOUND.test(s.split(/[\s>+~]+/).at(-1)));
        if (text.length)
          report(
            "measure",
            `${text.join(", ")}: ${property}: ${value.trim()} is a px or rem measure; set a text measure in ch or em`,
          );
      }
    }
  });
  return problems;
}

// Whether every REQUIRED_TABULAR selector declares tabular figures somewhere in the given stylesheets.
export function tabularProblems(texts) {
  const declared = [];
  for (const text of texts)
    walk(parse(text), (rule) => {
      if (rule.type !== "rule") return;
      if (declarations(rule.body).some(([p, v]) => p === "font-variant-numeric" && /tabular-nums/.test(v)))
        declared.push(...splitSelectors(rule.selector).map((s) => s.replace(/\s+/g, " ").trim()));
    });
  return REQUIRED_TABULAR.filter((need) => !declared.some((d) => d === need || d.endsWith(` ${need}`))).map(
    (need) => `[tabular] ${need}: numbers here need font-variant-numeric: tabular-nums`,
  );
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
    ...tabularProblems(sourceFiles(root).map((file) => readFileSync(join(root, file), "utf8"))),
  ];
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const problems = lintType();
  if (problems.length) {
    console.error(`${problems.length} type problem(s):\n  ${problems.join("\n  ")}`);
    process.exit(1);
  }
  console.log(
    `Type lint: every font size, tracking and line height in ${sourceFiles().length} stylesheets comes from the tokens; sizes stay at or above the floor; no bare viewport units in font sizes; text measures in ch or em; tabular figures where numbers appear; uppercase only on .u-eyebrow; media queries in em.`,
  );
}
