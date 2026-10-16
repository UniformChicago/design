// Assembles the kit's behavior scripts from their sources, for the build and for tests that run them.
//
//   interactions/guard.js     the one guard block; injected at every "// guard:inject" line
//   interactions/core.js      the shell of dist/interactions.js: strings, translator, register() and mount()
//   interactions/parts/*.js   one behavior each, owned by one catalog fragment ("behavior"); injected into the
//                             core at its "// parts:inject" line, each in its own block scope, with its
//                             whole-line comments left in the source
//
// A part sees the core's scope (root, guard, translate) and talks to it through three calls:
//   strings({ "<part>.<key>": "English" })   its English defaults (plural forms as { one, other })
//   register(name, selector, setup, undo)    on mount(scope, options), setup(element, context) runs for each
//                                            match, guarded under name; context is { scope, options, listen,
//                                            cleanups }: listen(target, event, fn) adds a listener that
//                                            dispose removes, cleanups takes any other teardown. If setup
//                                            throws, its listeners go and undo(element) restores the
//                                            script-free state.
//   api.<name> = fn                          adds a function to UniformInteractions
//
// A part that needs another part, or a standalone script such as format.js, says so on a whole-line comment
// of its own, one per need, with an optional condition:
//   // requires: format.js (fields marked data-u-number)
//   // requires: popover
// The build checks the list against what the part uses (a Uniform* global that a standalone script defines, an
// api.<name> that another part adds) and the catalog's dependencies carry it.
//
// Two shapes ship from the same sources:
//   dist/interactions.js        the core with every part inside it (its "split" section dropped)
//   dist/behaviors/core.js      the core alone (its "bundle" section dropped), comments removed
//   dist/behaviors/<part>.js    one classic script per part, which hands its body to the core's hook; loaded
//                               without the core, it reports one console error and does nothing
//
// Every other interactions/<name>.js ships as itself, with the guard injected when it asks for it.
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { stripLineComments, indentLines } from "./strip-comments.mjs";

export const GUARD = "interactions/guard.js";
export const CORE = "interactions/core.js";
export const PARTS = "interactions/parts";
// The order 1.0 first shipped in, so mount order and the English string catalog's key order stay as they
// were. Parts must not depend on each other's order; a new part needs no entry here and mounts after these,
// in file-name order.
const SHIPPED_ORDER = ["progress", "slider", "viewer", "dialog", "file", "stepper", "collection"];

// Replaces the one line that is exactly `<indent>// <marker>` with `insert(indent)`.
const inject = (text, marker, insert, file) => {
  const lines = text.match(new RegExp(`^( *)// ${marker}\\n`, "gm")) || [];
  if (lines.length > 1) throw new Error(`${file}: "// ${marker}" appears more than once`);
  if (!lines.length) return null;
  return text.replace(lines[0], () => insert(lines[0].indexOf("/")));
};

// The guard source, from its guard:begin line to its guard:end line, unindented.
export function guardBlock(root) {
  const text = readFileSync(join(root, GUARD), "utf8");
  const start = text.indexOf("// guard:begin");
  const end = text.indexOf("\n", text.indexOf("// guard:end")) + 1;
  if (start < 0 || end <= start) throw new Error(`${GUARD}: missing guard:begin or guard:end`);
  return text.slice(start, end);
}

// Part names (file names without .js) in assembly order.
export function behaviorParts(root) {
  const dir = join(root, PARTS);
  const names = (existsSync(dir) ? readdirSync(dir) : [])
    .filter((f) => f.endsWith(".js"))
    .map((f) => f.slice(0, -3))
    .sort();
  const rank = (name) => (SHIPPED_ORDER.includes(name) ? SHIPPED_ORDER.indexOf(name) : SHIPPED_ORDER.length);
  return names.sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
}

// Removes the lines from `// <name>:begin` to `// <name>:end`, or (unwrap) only those two marker lines.
const section = (text, name, unwrap, file) => {
  const begin = text.match(new RegExp(`^ *// ${name}:begin\\b.*\\n`, "m"));
  const end = text.match(new RegExp(`^ *// ${name}:end\\n`, "m"));
  if (!begin && !end) return text;
  if (!begin || !end || end.index < begin.index)
    throw new Error(`${file}: missing "// ${name}:begin" or ":end"`);
  const after = end.index + end[0].length;
  return unwrap
    ? text.slice(0, begin.index) + text.slice(begin.index + begin[0].length, end.index) + text.slice(after)
    : text.slice(0, begin.index) + text.slice(after);
};
const partSource = (root, part) => {
  const path = `${PARTS}/${part}.js`;
  const body = readFileSync(join(root, path), "utf8");
  if (/\/\/ (?:guard|parts):inject/.test(body)) throw new Error(`${path}: parts take no markers`);
  return [path, body];
};
// The hook the core publishes for parts loaded as their own files (see interactions/core.js, split section).
const HOOK = 'Symbol.for("uniform.part")';
const partFile = (root, part) => {
  const [path, body] = partSource(root, part);
  return `// Uniform behavior "${part}": load it after behaviors/core.js.
(function (root) {
  const part = root.UniformInteractions?.[${HOOK}];
  if (!part) {
    const error = new Error("behaviors/${part}.js needs behaviors/core.js, loaded before it; nothing was set up");
    (root.UniformErrors ??= []).push({ component: "${part}", error });
    return console.error("Uniform: ${part} failed: " + error.message);
  }
  part((guard, translate, register, strings, api) => {
${indentLines(stripLineComments(body, path), 4, path)}  });
})(globalThis);
`;
};

// The shipped text of interactions/<name>.js ("interactions" is assembled from the core and its parts), or of
// dist/behaviors/<name>.js for "behaviors/core" and "behaviors/<part>".
export function behaviorScript(root, name) {
  if (name.startsWith("behaviors/") && name !== "behaviors/core") {
    const part = name.slice("behaviors/".length);
    if (!behaviorParts(root).includes(part)) throw new Error(`No behavior part "${part}" in ${PARTS}/`);
    return partFile(root, part);
  }
  const file = name === "interactions" || name === "behaviors/core" ? CORE : `interactions/${name}.js`;
  let text = readFileSync(join(root, file), "utf8");
  if (text.includes("// guard:begin"))
    throw new Error(`${file}: carries a copy of the guard; replace it with a "// guard:inject" line`);
  if (name === "behaviors/core") {
    text = section(section(text, "bundle", false, file), "split", true, file);
    text = inject(text, "parts:inject", () => "", file) ?? text;
    text = inject(text, "guard:inject", (at) => indentLines(guardBlock(root), at, GUARD), file) ?? text;
    // Comments go (the core has a tight budget); debug.js sits one folder up from behaviors/.
    text = stripLineComments(text, "dist/behaviors/core.js");
    const debug = 'new URL("debug.js", script)';
    if (text.split(debug).length !== 2) throw new Error(`${GUARD}: expected one ${debug}`);
    return text.replace(debug, () => 'new URL("../debug.js", script)');
  }
  if (name === "interactions") {
    text = section(section(text, "split", false, file), "bundle", true, file);
    const parts = behaviorParts(root).map((part) => {
      const [path, body] = partSource(root, part);
      return [path, stripLineComments(body, path)];
    });
    const assembled = inject(
      text,
      "parts:inject",
      (at) =>
        parts
          .map(([path, body]) => `${" ".repeat(at)}{\n${indentLines(body, at + 2, path)}${" ".repeat(at)}}\n`)
          .join(""),
      file,
    );
    if (assembled === null) throw new Error(`${file}: missing the "// parts:inject" line`);
    text = assembled;
  }
  return inject(text, "guard:inject", (at) => indentLines(guardBlock(root), at, GUARD), file) ?? text;
}

// What a part declares it needs: [{ part } | { file, condition }], from its "// requires:" lines.
export function partRequirements(root, part) {
  const [path, body] = partSource(root, part);
  return [...body.matchAll(/^ *\/\/ requires: *(.+?) *$/gm)].map(([, text]) => {
    const file = /^([\w.-]+\.js)(?: \((.+)\))?$/.exec(text);
    if (file) return { file: file[1], condition: file[2] || null };
    if (/^[a-z][a-z0-9-]*$/.test(text)) return { part: text };
    throw new Error(`${path}: "// requires: ${text}" names neither a part nor a script like format.js`);
  });
}

// Standalone scripts a part may need, by the Uniform* global each defines: { UniformFormat: "format.js" }.
const standaloneGlobals = (root) => {
  const globals = {};
  for (const file of readdirSync(join(root, "interactions")).filter((f) => f.endsWith(".js")))
    if (!["core.js", "guard.js", "debug.js", "strings.js"].includes(file))
      for (const [, name] of readFileSync(join(root, "interactions", file), "utf8").matchAll(
        /\broot\.(Uniform\w+) = /g,
      ))
        globals[name] = file;
  return globals;
};

// Problems with what parts declare they need: a need that does not exist, a part that uses a standalone
// script's global or another part's api.<name> without declaring it, and a cycle between parts.
export function requirementProblems(root) {
  const problems = [];
  const parts = behaviorParts(root);
  const globals = standaloneGlobals(root);
  const sources = Object.fromEntries(
    parts.map((part) => [part, stripLineComments(...partSource(root, part).reverse())]),
  );
  const adds = new Map();
  for (const part of parts)
    for (const [, name] of sources[part].matchAll(/\bapi\.(\w+)\s*=(?!=)/g)) adds.set(name, part);
  const needs = {};
  for (const part of parts) {
    const where = `${PARTS}/${part}.js`;
    let declared;
    try {
      declared = partRequirements(root, part);
    } catch (error) {
      problems.push(error.message);
      continue;
    }
    needs[part] = declared.filter((d) => d.part).map((d) => d.part);
    for (const need of declared)
      if (need.part && (need.part === part || !parts.includes(need.part)))
        problems.push(`${where}: requires ${need.part}, which is not another part in ${PARTS}/`);
      else if (need.file && !Object.values(globals).includes(need.file))
        problems.push(`${where}: requires ${need.file}, which is not a standalone script in interactions/`);
    for (const [name, file] of Object.entries(globals))
      if (new RegExp(`\\b${name}\\b`).test(sources[part]) && !declared.some((d) => d.file === file))
        problems.push(`${where}: uses ${name} without "// requires: ${file}"`);
    for (const [, name] of sources[part].matchAll(/\bapi\.(\w+)\b(?!\s*=(?!=))/g)) {
      const owner = adds.get(name);
      if (owner && owner !== part && !needs[part].includes(owner))
        problems.push(`${where}: uses api.${name} from ${owner} without "// requires: ${owner}"`);
    }
  }
  const visit = (part, path) => {
    if (path.includes(part))
      return problems.push(`${PARTS}: parts require each other: ${[...path, part].join(" -> ")}`);
    for (const next of needs[part] || []) visit(next, [...path, part]);
  };
  for (const part of parts) visit(part, []);
  return [...new Set(problems)];
}

// The parts a part needs, itself last, deepest first: ["popover", "tooltip"].
const withNeeds = (root, part, seen = new Set()) => {
  if (seen.has(part)) return [];
  seen.add(part);
  return [
    ...partRequirements(root, part).flatMap((need) => (need.part ? withNeeds(root, need.part, seen) : [])),
    part,
  ];
};

// A catalog entry's dependencies with its behavior made exact. The fragment writes "interactions.js",
// optionally with a condition, and may name a part it uses but does not own ("interactions.js (popover part,
// for placement)"). That line becomes behaviors/core.js and one behaviors/<part>.js per part the entry owns
// or names, plus the parts and scripts those require, each with the line's condition. An entry that owns a
// part but lists no interactions.js gets the files as optional. Returns { dependencies, problems }.
export function behaviorDependencies(root, item) {
  const problems = [];
  const where = `${item.id}`;
  const owned = (item.behavior || []).map((path) => path.slice(PARTS.length + 1, -3));
  const lines = item.dependencies || [];
  const at = lines.findIndex((line) => /^interactions\.js(?: \(.+\))?$/.test(line));
  if (lines.filter((line) => /^interactions\.js\b/.test(line)).length > 1)
    problems.push(`${where}: lists interactions.js more than once`);
  if (at < 0 && !owned.length) return { dependencies: lines, problems };
  let condition = at < 0 ? "optional" : (/^interactions\.js \((.+)\)$/.exec(lines[at])?.[1] ?? null);
  const named = /^([a-z][a-z0-9-]*) part(?:, (.+))?$/.exec(condition || "");
  if (named) condition = named[2] ?? null;
  const all = behaviorParts(root);
  const wanted = [...owned, ...(named ? [named[1]] : [])];
  for (const part of wanted)
    if (!all.includes(part)) problems.push(`${where}: interactions.js names ${part}, which is not a part`);
  if (!wanted.length) problems.push(`${where}: lists interactions.js but owns no behavior and names no part`);
  if (problems.length) return { dependencies: lines, problems };
  const seen = new Set();
  const parts = wanted.flatMap((part) => withNeeds(root, part, seen));
  const scripts = parts.flatMap((part) => partRequirements(root, part).filter((need) => need.file));
  const tail = condition ? ` (${condition})` : "";
  const files = ["behaviors/core.js", ...parts.map((part) => `behaviors/${part}.js`)].map((f) => f + tail);
  const rest = at < 0 ? lines : lines.filter((_, i) => i !== at);
  const listed = (file) => rest.some((line) => line.split(" ")[0] === file);
  const extra = scripts
    .filter((need, i) => !listed(need.file) && scripts.findIndex((n) => n.file === need.file) === i)
    .map((need) => need.file + (need.condition ? ` (${need.condition})` : ""));
  const insert = at < 0 ? rest.length : at;
  return { dependencies: [...rest.slice(0, insert), ...files, ...extra, ...rest.slice(insert)], problems };
}

// Problems with catalog ownership of behavior parts: every interactions/parts/*.js file is listed by
// exactly one fragment's "behavior", and every listed path is a part that exists.
export function behaviorProblems(root, catalog) {
  const problems = [];
  const owners = new Map();
  for (const kind of ["foundations", "components", "patterns"])
    for (const item of catalog[kind] || []) {
      const where = `catalog/${kind}/${item.id}.json`;
      if (item.behavior !== undefined && !Array.isArray(item.behavior))
        problems.push(`${where}: "behavior" must be a list of paths`);
      for (const path of item.behavior || []) {
        if (!new RegExp(`^${PARTS}/[a-z][a-z0-9-]*\\.js$`).test(path))
          problems.push(`${where}: behavior ${path} is not a file in ${PARTS}/`);
        else if (!existsSync(join(root, path))) problems.push(`${where}: behavior ${path} does not exist`);
        if (owners.has(path)) problems.push(`${path}: owned by both ${owners.get(path)} and ${item.id}`);
        else owners.set(path, item.id);
      }
    }
  for (const part of behaviorParts(root))
    if (!owners.has(`${PARTS}/${part}.js`))
      problems.push(`${PARTS}/${part}.js: no catalog fragment lists it in "behavior"`);
  problems.push(...requirementProblems(root));
  for (const kind of ["foundations", "components", "patterns"])
    for (const item of catalog[kind] || []) problems.push(...behaviorDependencies(root, item).problems);
  return problems;
}
