#!/usr/bin/env node
// Stylesheet lint for the kit's own sources.
//   Browser floor  Every property, value keyword, function, selector, at-rule and media feature is
//                  Baseline "widely available" (web-features data), or sits inside @supports with a
//                  working fallback outside it.
//   Animation      Transitions animate only transform and opacity, or color/background-color for at most
//                  200ms; keyframes change only transform and opacity. Layout properties never animate.
//   Focus          A rule may remove an outline (outline: none or 0) only when the same rule draws another
//                  indicator (box-shadow or border). Keyboard focus is never hidden by a viewport or input flag.
//   Logical sides  Kit styles never name a physical side: no left/right offsets, margins, paddings, borders or
//                  corner radii, no text-align or float left/right, no gradient or position keyword that
//                  assumes left-to-right, and no 4-value shorthand whose left and right differ. Horizontal
//                  transforms (translateX, rotate, scaleX) say in an allow comment how they mirror or why they
//                  are symmetric. A shadow layer with a horizontal offset, no vertical offset and no blur is a
//                  physical side stripe (it stays on the left in right-to-left text and is lost in forced
//                  colors): draw it as a logical border instead. A documented exception sits under a comment
//                  `lint-allow physical: <reason>` placed directly above the declaration.
//   Hover          :hover styles sit behind a hover media query, so touch screens never keep a sticky hover.
//   Mixes          A role color (--u-color-*) inside color-mix() is mixed only at a token opacity
//                  (calc(var(--u-…) * 100%)), never at a literal percentage: an opacity outside the tokens
//                  is a color the contrast matrix never sees. Translucent roles belong in the registry.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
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

// Known findings still to be fixed. An entry that no longer matches is itself an error, so the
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

let problems = [];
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

// Durations a stylesheet can name through the motion tokens, read from the token source so a tokenized
// transition is held to the same 200ms rule as a literal one.
const motion = JSON.parse(readFileSync(join(ROOT, "tokens/base.tokens.json"), "utf8")).motion;
const DURATIONS = new Map();
for (const [name, token] of Object.entries(motion))
  if (name.startsWith("duration-") && token.$value)
    DURATIONS.set(`--u-motion-${name}`, token.$value.value * (token.$value.unit === "s" ? 1000 : 1));

const TIME = /^-?[\d.]+m?s$/;
// Whitespace-separated tokens of a value, keeping parenthesized groups whole.
const tokens = (value) => {
  const out = [];
  let depth = 0,
    current = "";
  for (const c of value.replace(/!important/g, "").trim()) {
    if (c === "(") depth++;
    if (c === ")") depth--;
    if (/\s/.test(c) && depth === 0) {
      if (current) out.push(current);
      current = "";
    } else current += c;
  }
  if (current) out.push(current);
  return out;
};
// Milliseconds for a literal time or a motion-duration token; null when a time cannot be resolved.
const duration = (token) => {
  if (TIME.test(token)) return parseFloat(token) * (token.endsWith("ms") ? 1 : 1000);
  const m = token.match(/^var\(\s*(--u-motion-duration-[\w-]+)\s*(?:,[^)]*)?\)$/);
  return m && DURATIONS.has(m[1]) ? DURATIONS.get(m[1]) : null;
};
// In a transition shorthand: a literal time, or a variable that is not an easing or a delay.
const isTime = (token) => TIME.test(token) || /^var\(\s*--(?![\w-]*(?:easing|ease|delay))/.test(token);

const COLOR_MAX_MS = 200;
function checkTransition(file, own) {
  const get = (name) => own.find(([property]) => property === name)?.[1];
  const pairs = []; // [property, duration token or undefined]
  const shorthand = get("transition");
  if (shorthand !== undefined)
    for (const part of splitSelectors(shorthand)) {
      const list = tokens(part);
      pairs.push([list[0], list.find(isTime)]);
    }
  const properties = get("transition-property");
  if (properties !== undefined) {
    const names = splitSelectors(properties);
    const times = splitSelectors(get("transition-duration") ?? "");
    names.forEach((name, i) =>
      pairs.push([name.trim(), times.length ? times[i % times.length].trim() : undefined]),
    );
  }
  for (const [animated, time] of pairs) {
    if (!ALLOWED_TRANSITION.has(animated))
      report(file, "animation", `transition: ${animated}; animate transform or opacity, never layout`);
    else if (animated === "color" || animated === "background-color") {
      if (time === undefined) continue;
      const ms = duration(time);
      if (ms === null)
        report(
          file,
          "animation",
          `transition: ${animated} over ${time}; use a --u-motion-duration-* token or a literal time`,
        );
      else if (ms > COLOR_MAX_MS)
        report(
          file,
          "animation",
          `transition: ${animated} over ${ms}ms (${time}); keep color changes to ${COLOR_MAX_MS}ms or less`,
        );
    }
  }
}

// Physical sides. A kit stylesheet names start and end, never left and right, so a right-to-left page
// mirrors without a second sheet.
const PHYSICAL_PROPERTY =
  /^(left|right|(margin|padding|scroll-margin|scroll-padding)-(left|right)|border-(left|right)(-(color|width|style))?|border-(top|bottom)-(left|right)-radius)$/;
const SHORTHAND_SIDES = /^(margin|padding|inset|scroll-margin|scroll-padding|border-(width|color|style))$/;
const HORIZONTAL_TRANSFORM =
  /\b(translate|translate3d|translateX|scaleX|skewX|rotate|rotateY|rotate3d|matrix|matrix3d)\(/;
const POSITIONED =
  /^(background-position|background-position-x|object-position|mask-position|transform-origin|perspective-origin)$/;
const ALLOW = /lint-allow physical:\s*(?!\*\/)\S/;

// Layers of a box-shadow value that are a stripe down one physical side: a non-zero horizontal offset, a
// zero vertical offset and no blur (an optional spread and the color follow).
export function shadowStripes(value) {
  const layers = [];
  let depth = 0,
    current = "";
  for (const c of value) {
    if (c === "(") depth++;
    if (c === ")") depth--;
    if (c === "," && depth === 0) {
      layers.push(current);
      current = "";
    } else current += c;
  }
  layers.push(current);
  const isColor = (word) =>
    /^(#|(rgb|rgba|hsl|hsla|oklch|oklab|lab|lch|color|color-mix|light-dark)\(|var\(\s*--u-color-)/i.test(
      word,
    ) || /^[a-z]+$/i.test(word);
  const zero = (word) => /^[+-]?0*\.?0+(?:[a-z%]*)$/i.test(word) && !/[1-9]/.test(word);
  const found = [];
  for (const layer of layers) {
    const lengths = tokens(layer).filter((word) => word !== "inset" && !isColor(word));
    if (lengths.length < 2) continue;
    const [x, y, blur] = lengths;
    if (!zero(x) && zero(y) && (blur === undefined || zero(blur)))
      found.push(layer.trim().replace(/\s+/g, " "));
  }
  return found;
}

export function physicalProblems(file, source) {
  const found = [];
  // Comments are blanked (newlines kept) so prose never reads as a declaration.
  const code = source.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "));
  const declared = [];
  for (const m of code.matchAll(/([a-zA-Z-]+)\s*:/g)) {
    let depth = 0,
      end = m.index + m[0].length;
    for (; end < code.length; end++) {
      const c = code[end];
      if (c === "(") depth++;
      else if (c === ")") depth--;
      else if (depth === 0 && (c === ";" || c === "{" || c === "}")) break;
    }
    declared.push({ index: m.index, end, name: m[1], value: code.slice(m.index + m[0].length, end) });
  }
  for (const d of declared) {
    const property = d.name.toLowerCase();
    const value = d.value.trim();
    const words = tokens(value);
    let why = null;
    if (PHYSICAL_PROPERTY.test(property)) why = `${property} names a physical side; use its logical form`;
    else if ((property === "text-align" || property === "text-align-last") && /^(left|right)$/.test(words[0]))
      why = `${property}: ${words[0]}; use start or end`;
    else if ((property === "float" || property === "clear") && /^(left|right)$/.test(words[0]))
      why = `${property}: ${words[0]}; use inline-start or inline-end`;
    else if (SHORTHAND_SIDES.test(property) && words.length === 4 && words[1] !== words[3])
      why = `${property} with different left and right values is physical; write the logical longhands`;
    else if (property === "border-radius") {
      for (const part of value.replace(/!important/g, "").split("/")) {
        const r = tokens(part);
        const mirrored =
          r.length < 2 ||
          (r.length === 2 && r[0] === r[1]) ||
          (r.length === 3 && r[0] === r[1] && r[1] === r[2]) ||
          (r.length === 4 && r[0] === r[1] && r[2] === r[3]);
        if (!mirrored) why = "border-radius corners differ left to right; use the logical corner longhands";
      }
    } else if (/\bto\s+(?:(?:top|bottom)\s+)?(?:left|right)\b/.test(value))
      why = "gradient direction names a physical side; follow the writing mode or allow it with a reason";
    else if (
      (POSITIONED.test(property) || /^(justify|place)-(content|items|self)$/.test(property)) &&
      words.some((w) => /^(left|right)$/.test(w))
    )
      why = `${property} names a physical side`;
    else if (property === "box-shadow" && shadowStripes(value).length)
      why = `box-shadow ${shadowStripes(value)[0]} is a side stripe at a physical offset; draw it with border-inline-start or border-inline-end so it mirrors`;
    else if (/^(transform|translate|rotate|scale)$/.test(property) && HORIZONTAL_TRANSFORM.test(value))
      why = `${property} moves or turns across the horizontal axis; mirror it under :dir(rtl) or say why it is symmetric`;
    if (!why) continue;
    // An allow comment sits in the comment directly above the declaration, or inside it.
    const above = source.slice(0, d.index).match(/\/\*(?:(?!\*\/)[\s\S])*\*\/\s*$/);
    if (ALLOW.test((above ? above[0] : "") + source.slice(d.index, d.end))) continue;
    const first = code.slice(0, d.index).split("\n").length;
    found.push(`${file}:${first}: [logical] ${why}`);
  }
  return found;
}

// color-mix() arguments that mix a role color at a literal percentage. A percentage inside a calc() that
// reads a kit token is a token opacity and passes.
export function literalMixes(value) {
  const found = [];
  for (const m of value.matchAll(/color-mix\(/g)) {
    let depth = 0;
    let end = m.index + "color-mix".length;
    for (; end < value.length; end++) {
      if (value[end] === "(") depth++;
      else if (value[end] === ")" && --depth === 0) break;
    }
    const inner = value.slice(m.index + "color-mix(".length, end);
    const args = [];
    let level = 0;
    let start = 0;
    for (let i = 0; i < inner.length; i++) {
      if (inner[i] === "(") level++;
      else if (inner[i] === ")") level--;
      else if (inner[i] === "," && level === 0) {
        args.push(inner.slice(start, i));
        start = i + 1;
      }
    }
    args.push(inner.slice(start));
    for (const arg of args) {
      if (!/var\(\s*--u-color-/.test(arg)) continue;
      const tokenOpacity = arg.replace(/calc\((?:[^()]|\([^()]*\))*\)/g, (c) =>
        /var\(\s*--u-/.test(c) ? "" : c,
      );
      if (/(?<![\w-])\d*\.?\d+%/.test(tokenOpacity)) found.push(arg.trim().replace(/\s+/g, " "));
    }
  }
  return found;
}

// Corner shape belongs to the shared primitive. Round and inherit are explicit
// geometry exceptions; consumers select smooth geometry through its variable.
export function cornerProblems(file, source) {
  const findings = [];
  walk(parse(source), (rule, context) => {
    if (rule.type !== "rule") return;
    for (const [property, value] of declarations(rule.body || "")) {
      if (!/^corner-(?:shape|(?:start|end|top|bottom)-(?:start|end|left|right)-shape)$/.test(property))
        continue;
      const guarded = context.some((at) => at.name === "supports" && /corner-shape\s*:/.test(at.prelude));
      if (!guarded)
        findings.push(
          `${file}: [corner-contract] ${property} needs a corner-shape support guard and a radius fallback`,
        );
      if (
        !/^(?:round|inherit|initial|revert|unset)$/.test(value.trim()) &&
        !/var\(--u-(?:corner-shape|glass-corner-shape)\b/.test(value) &&
        file !== "components/src/corner.css"
      ) {
        findings.push(
          `${file}: [corner-contract] ${property} must use the shared corner shape or an explicit round exception`,
        );
      }
    }
  });
  return findings;
}

// Every rule for one kit stylesheet; returns the problems found.
export function lintStylesheet(file, source) {
  const outer = problems;
  problems = [];
  walk(parse(source), (rule, context) => {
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
    for (const [property, value] of own)
      for (const mix of literalMixes(value))
        report(
          file,
          "color-mix",
          `${property}: ${mix}; mix a role color at a token opacity, not a literal one`,
        );
    for (const [property, value] of own) {
      if (property.startsWith("--") || property.startsWith("-")) continue;
      if (enhanced) continue;
      floor(file, `css.properties.${property}`, property);
      const plain = value.replace(/var\([^)]*\)/g, "").replace(/"[^"]*"/g, "");
      for (const m of plain.matchAll(/\b([a-z][a-z-]*)\s*\(/g))
        for (const key of typeFunctions.get(m[1]) || []) floor(file, key, `${m[1]}() in ${property}`);
      for (const m of plain.matchAll(/(?<![\w-])([a-z][a-z-]*)(?![\w(-])/g))
        floor(file, `css.properties.${property}.${m[1]}`, `${property}: ${m[1]}`);
    }
    checkTransition(file, own);
  });
  problems.push(...physicalProblems(file, source), ...cornerProblems(file, source));
  const mine = problems;
  problems = outer;
  return mine;
}

function main() {
  for (const dir of ["components/src", "site", "gallery"])
    for (const name of readdirSync(join(ROOT, dir))
      .filter((n) => n.endsWith(".css"))
      .sort()) {
      const file = `${dir}/${name}`;
      const source = readFileSync(join(ROOT, file), "utf8");
      // The browser-floor, animation, focus and hover rules hold the kit sources; the site and gallery
      // sheets are held to the logical-sides rule only.
      if (dir === "components/src") problems.push(...lintStylesheet(file, source));
      else problems.push(...physicalProblems(file, source), ...cornerProblems(file, source));
    }
  for (const known of KNOWN)
    if (!used.has(known))
      problems.push(`scripts/lint-css.mjs: KNOWN entry for ${known.file} no longer matches; remove it`);

  if (problems.length) {
    console.error(`${problems.length} stylesheet problem(s):\n  ${problems.join("\n  ")}`);
    process.exit(1);
  }
  console.log(
    "Stylesheets meet the browser floor, the animation rules, the focus rule, the hover rule, the mix rule and the logical-sides rule" +
      (KNOWN.length ? ` (${KNOWN.length} known finding(s) scheduled).` : "."),
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
