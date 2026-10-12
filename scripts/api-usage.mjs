// Finds the public events, globals and data-u-* attributes that kit sources use, so the lint can hold
// them against the catalog's registry (catalog/meta.json, "api"). Comments are documentation, not use.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const SCRIPT_DIRS = ["interactions", "interactions/parts", "atmosphere", "agent"];
const lineOf = (text, index) => text.slice(0, index).split("\n").length;

export const stripComments = (text) =>
  text
    .replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, " "))
    .replace(/(^|[^:"'`\\])\/\/.*$/gm, (c, lead) => lead + " ".repeat(c.length - lead.length));

// dataset.uPart -> data-u-part
const dashed = (key) => "data-" + key.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase());

// Returns { events, globals, attributes }, each a Map of name -> "file:line" of the first use.
// A name that ends in "-" is a prefix the script completes at run time; its members are registered
// where they are written out.
export function apiUsage(root) {
  const usage = { events: new Map(), globals: new Map(), attributes: new Map() };
  const note = (kind, name, file, text, index) => {
    if (!usage[kind].has(name)) usage[kind].set(name, `${file}:${lineOf(text, index)}`);
  };
  const scan = (file, text, { scripts }) => {
    for (const m of text.matchAll(/(?<![\w-])(data-u-[a-z0-9][a-z0-9-]*)/g))
      if (!m[1].endsWith("-")) note("attributes", m[1], file, text, m.index);
    if (!scripts) return;
    for (const m of text.matchAll(/\bdataset\.(u[A-Z]\w*)/g))
      note("attributes", dashed(m[1]), file, text, m.index);
    for (const m of text.matchAll(/["'`](uniform:[a-z][a-z0-9-]*)/g))
      note("events", m[1], file, text, m.index);
    for (const m of text.matchAll(/\b(Uniform[A-Z]\w*)/g)) note("globals", m[1], file, text, m.index);
  };
  for (const dir of SCRIPT_DIRS)
    for (const name of readdirSync(join(root, dir)).sort()) {
      if (!/\.m?js$/.test(name)) continue;
      const file = `${dir}/${name}`;
      scan(file, stripComments(readFileSync(join(root, file), "utf8")), { scripts: true });
    }
  // The generated catalog script is the one global the build itself writes.
  const build = readFileSync(join(root, "build/build.mjs"), "utf8");
  for (const m of build.matchAll(/globalThis\.(Uniform[A-Z]\w*)\s*=/g))
    note("globals", m[1], "build/build.mjs", build, m.index);
  for (const name of readdirSync(join(root, "components/src")).sort()) {
    const file = `components/src/${name}`;
    const css = readFileSync(join(root, file), "utf8").replace(/\/\*[\s\S]*?\*\//g, (c) =>
      c.replace(/[^\n]/g, " "),
    );
    scan(file, css, { scripts: false });
  }
  return usage;
}

const SHAPES = {
  events: [/^uniform:[a-z][a-z0-9-]*$/, "events use the uniform: namespace"],
  globals: [/^Uniform[A-Z]\w*$/, "globals are named Uniform*"],
  attributes: [/^data-u-[a-z0-9-]+$/, "kit attributes use data-u-*"],
};

// Compares the registry (catalog "api") with what the sources use. Returns [file, line, message] rows.
// themeAttributes are registered elsewhere in the catalog (the theme axes and the glass material).
export function registryProblems(api = {}, usage, themeAttributes = []) {
  const rows = [];
  const themed = new Set(themeAttributes);
  for (const [kind, [shape, rule]] of Object.entries(SHAPES)) {
    const listed = api[kind] || {};
    for (const [name, entry] of Object.entries(listed)) {
      if (!shape.test(name)) rows.push(["catalog/meta.json", 1, `${name}: ${rule}`]);
      else if (!(typeof entry === "string" ? entry : entry?.description))
        rows.push(["catalog/meta.json", 1, `${name}: say what it is for ("description")`]);
      if (!usage[kind].has(name) && !entry?.dynamic)
        rows.push([
          "catalog/meta.json",
          1,
          `${name} is registered in "api.${kind}" but no kit source uses it`,
        ]);
    }
    for (const [name, where] of usage[kind]) {
      if (name in listed || (kind === "attributes" && themed.has(name))) continue;
      const [file, line] = where.split(":");
      rows.push([
        file,
        Number(line),
        `${name} is used but not registered in catalog/meta.json "api.${kind}"`,
      ]);
    }
  }
  return rows;
}
