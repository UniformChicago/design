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

// The shipped text of interactions/<name>.js ("interactions" is assembled from the core and its parts).
export function behaviorScript(root, name) {
  const file = name === "interactions" ? CORE : `interactions/${name}.js`;
  let text = readFileSync(join(root, file), "utf8");
  if (text.includes("// guard:begin"))
    throw new Error(`${file}: carries a copy of the guard; replace it with a "// guard:inject" line`);
  if (name === "interactions") {
    const parts = behaviorParts(root).map((part) => {
      const body = readFileSync(join(root, PARTS, `${part}.js`), "utf8");
      if (/\/\/ (?:guard|parts):inject/.test(body))
        throw new Error(`${PARTS}/${part}.js: parts take no markers`);
      return [`${PARTS}/${part}.js`, stripLineComments(body, `${PARTS}/${part}.js`)];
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
  return problems;
}
