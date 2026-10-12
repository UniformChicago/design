#!/usr/bin/env node
// Public API lint: the names below freeze at 1.0, so every one follows a single pattern.
//   Classes      u-block, u-block__element, u-block--modifier; the block is registered by exactly one
//                catalog entry (its "blocks" list) and styled in that entry's own CSS.
//   State        ARIA attributes or data-u-state, never a state-named class (is-*, --open, --active …).
//   Attributes   data-u-* for everything the kit reads or writes. Adopter record fields are read through
//                a field configuration, so they never appear as literals here.
//   Behavior     every interactions/parts/*.js file is owned by exactly one catalog entry (its "behavior").
//   Properties   --u-*.  Keyframes u-*.  Events uniform:*.  Globals Uniform*.  Custom elements u-*.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { loadCatalog } from "../build/catalog.mjs";
import { parse, walk, splitSelectors, declarations } from "../build/css.mjs";
import { apiUsage, registryProblems } from "./api-usage.mjs";
import { catalogProblems } from "../build/catalog.mjs";
import { behaviorProblems } from "../build/behaviors.mjs";

const ROOT = new URL("..", import.meta.url).pathname;
const CLASS =
  /^u-[a-z][a-z0-9]*(?:-[a-z0-9]+)*(?:__[a-z0-9]+(?:-[a-z0-9]+)*)?(?:--[a-z0-9]+(?:-[a-z0-9]+)*)?$/;
const STATE_WORDS =
  "active|inactive|open|closed|opened|selected|current|expanded|collapsed|loading|loaded|busy|disabled|enabled|checked|pressed|hidden|visible|shown|done|complete|completed|pending|progress|error|errored|invalid|valid|excluded|dismissing|focused|focus|hover|hovered|dragging|empty|ready";
const STATE = new RegExp(`(?:^u-(?:is|has)-|--(?:is-|has-)?(?:${STATE_WORDS})$)`);
// Third-party renderer markup the map skins; never part of the kit's own API.
const VENDOR = /^(?:leaflet|maplibregl)-/;
const problems = [];
const report = (file, line, message) => problems.push(`${file}:${line} ${message}`);
const lineOf = (text, index) => text.slice(0, index).split("\n").length;

const catalog = loadCatalog(ROOT);
const registry = new Map(); // block -> entry id
const entryCss = new Map(); // entry id -> css text
for (const kind of ["foundations", "components", "patterns"])
  for (const item of catalog[kind]) {
    entryCss.set(
      item.id,
      (item.css || []).map((f) => readFileSync(join(ROOT, "components/src", f), "utf8")).join("\n"),
    );
    for (const block of item.blocks || []) {
      if (registry.has(block))
        report(`catalog/${kind}/${item.id}.json`, 1, `${block} is also registered by ${registry.get(block)}`);
      if (!CLASS.test(block) || /__|--/.test(block))
        report(`catalog/${kind}/${item.id}.json`, 1, `${block} is not a block name`);
      registry.set(block, item.id);
      if (!new RegExp(`\\.${block}(?![\\w-])|\\.${block}(?:__|--)`).test(entryCss.get(item.id)))
        report(
          `catalog/${kind}/${item.id}.json`,
          1,
          `${block} is registered here but not styled in this entry's css`,
        );
    }
  }

// Reserved names (catalog/meta.json): frozen before they are implemented, so nothing else may take them.
const reserved = catalog.reserved || {
  classes: [],
  attributes: {},
  customProperties: [],
  readOnlyProperties: [],
};
const reservedOwner = reserved.owner || "utilities";
for (const name of reserved.classes)
  if (registry.has(name) && registry.get(name) !== reservedOwner)
    report(`catalog/*/${registry.get(name)}.json`, 1, `${name} is reserved for the ${reservedOwner} entry`);
const glassProperty = (name) =>
  !name.startsWith("--u-glass-") ||
  reserved.customProperties.includes(name) ||
  reserved.readOnlyProperties.some((p) => name.startsWith(p));

const checkClass = (file, line, name) => {
  if (!CLASS.test(name))
    return report(file, line, `${name}: use u-block, u-block__element or u-block--modifier`);
  if (STATE.test(name))
    return report(file, line, `${name}: state belongs in ARIA or data-u-state, not a class`);
  const block = name.replace(/(?:__|--).*$/, "");
  if (!registry.has(block))
    report(file, line, `${name}: block ${block} is not registered in any catalog entry's "blocks"`);
};
const checkAttribute = (file, line, name) => {
  if (!/^data-u-[a-z0-9-]+$/.test(name)) report(file, line, `${name}: kit attributes use data-u-*`);
};

// Stylesheets
for (const name of readdirSync(join(ROOT, "components/src")).sort()) {
  const file = `components/src/${name}`;
  const text = readFileSync(join(ROOT, file), "utf8");
  for (const m of text.matchAll(/@layer\b/g))
    report(file, lineOf(text, m.index), "sources never declare layers; the build assigns them");
  for (const m of text.matchAll(/@keyframes\s+([\w-]+)/g))
    if (!m[1].startsWith("u-")) report(file, lineOf(text, m.index), `@keyframes ${m[1]}: name it u-*`);
  walk(parse(text), (rule) => {
    if (rule.type !== "rule") return;
    const line = lineOf(text, text.indexOf(rule.selector.split(" ")[0]));
    for (const selector of splitSelectors(rule.selector)) {
      for (const m of selector.matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)) {
        if (VENDOR.test(m[1])) continue;
        if (!m[1].startsWith("u-")) report(file, line, `.${m[1]}: kit classes start with u-`);
        else if (m[1] !== "u-root") checkClass(file, line, m[1]);
      }
      for (const m of selector.matchAll(/\[\s*(data-[\w-]+)/g)) checkAttribute(file, line, m[1]);
      for (const m of selector.matchAll(/\[\s*(data-u-[\w-]+)\s*=\s*["']?([\w-]+)/g)) {
        const allowed = reserved.attributes[m[1]];
        if (allowed && !allowed.includes(m[2]))
          report(file, line, `${m[1]}="${m[2]}": allowed values are ${allowed.join(", ")}`);
      }
      if (/\.u-glass(?![\w-])/.test(selector) && /::?(?:before|after)\b/.test(selector))
        report(file, line, "u-glass never uses ::before or ::after; layer the sheen in background-image");
    }
    for (const [property, value] of declarations(rule.body)) {
      if (property.startsWith("--") && !property.startsWith("--u-"))
        report(file, line, `${property}: custom properties use --u-*`);
      if (property.startsWith("--u-glass-") && !glassProperty(property))
        report(
          file,
          line,
          `${property}: the public glass properties are ${reserved.customProperties.join(", ")}`,
        );
      for (const m of value.matchAll(/var\(\s*(--[\w-]+)/g))
        if (!m[1].startsWith("--u-")) report(file, line, `${m[1]}: custom properties use --u-*`);
    }
  });
}

// Behavior layer
const scripts = ["interactions", "interactions/parts", "atmosphere"].flatMap((dir) =>
  readdirSync(join(ROOT, dir))
    .filter((f) => /\.m?js$/.test(f))
    .map((f) => `${dir}/${f}`),
);
for (const file of scripts) {
  // Comments are documentation, not API; blank them out but keep line numbers.
  const text = readFileSync(join(ROOT, file), "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, " "))
    .replace(/(^|[^:"'`\\])\/\/.*$/gm, (c, lead) => lead + " ".repeat(c.length - lead.length));
  const at = (index) => lineOf(text, index);
  for (const m of text.matchAll(/["'`[\s(]((?:data-)[a-z][\w-]*)/g)) checkAttribute(file, at(m.index), m[1]);
  for (const m of text.matchAll(/\bdataset\.([a-zA-Z]\w*)/g))
    if (!/^u[A-Z]/.test(m[1]))
      report(file, at(m.index), `dataset.${m[1]}: kit attributes use data-u-* (dataset.u…)`);
  for (const m of text.matchAll(/new CustomEvent\(\s*["'`]([^"'`]+)/g))
    if (!m[1].startsWith("uniform:")) report(file, at(m.index), `${m[1]}: events use the uniform: namespace`);
  for (const m of text.matchAll(/(?:globalThis|window|root)\.([A-Z]\w*)\s*=/g))
    if (!m[1].startsWith("Uniform")) report(file, at(m.index), `${m[1]}: globals are named Uniform*`);
  for (const m of text.matchAll(/customElements\.define\(\s*["'`]([^"'`]+)/g))
    if (!m[1].startsWith("u-")) report(file, at(m.index), `<${m[1]}>: custom elements are named u-*`);
  for (const m of text.matchAll(/setProperty\(\s*["'`](--[\w-]+)/g))
    if (!m[1].startsWith("--u-")) report(file, at(m.index), `${m[1]}: custom properties use --u-*`);
  const classNames = [
    ...[...text.matchAll(/["'`][^"'`\n]*?\.(u-[a-z][\w-]*)/g)].map((m) => [m.index, m[1]]),
    ...[...text.matchAll(/className\s*[=:]\s*["'`]([^"'`]+)/g)].flatMap((m) =>
      m[1]
        .split(/\s+|\$\{[^}]*\}/)
        .filter((c) => c.startsWith("u-"))
        .map((c) => [m.index, c]),
    ),
    ...[...text.matchAll(/classList\.\w+\(\s*["'`](u-[\w-]+)/g)].map((m) => [m.index, m[1]]),
    ...[...text.matchAll(/class=\\?"([^"\\]*)/g)].flatMap((m) =>
      m[1]
        .split(/\s+/)
        .filter((c) => c.startsWith("u-"))
        .map((c) => [m.index, c]),
    ),
  ];
  for (const [index, name] of classNames) checkClass(file, at(index), name);
}

// Registry: every event, global and data-u-* attribute a kit source uses is listed in catalog/meta.json
// ("api"), and every listed name is used by some source (names assembled at run time say "dynamic").
const themed = [...Object.keys(catalog.attributes || {}), ...Object.keys(reserved.attributes)];
for (const [file, line, message] of registryProblems(catalog.api, apiUsage(ROOT), themed))
  report(file, line, message);

// Behavior parts: every interactions/parts/*.js file is listed in exactly one fragment's "behavior".
for (const message of behaviorProblems(ROOT, catalog)) report("catalog", 1, message);

// Catalog text: no placeholder wording, foundations carry maturity and introduced.
for (const message of catalogProblems(catalog)) report("catalog", 1, message);

if (problems.length) {
  console.error(`${problems.length} public API problem(s):\n  ${problems.join("\n  ")}`);
  process.exit(1);
}
console.log(`Public API names follow the 1.0 conventions (${registry.size} registered blocks).`);
