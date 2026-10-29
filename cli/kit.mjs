// What the kit ships, read from the package's own dist/ folder. Every command takes its knowledge from
// here (the catalog, the renames, the CDN manifest and the theme function), so nothing is duplicated.
import { readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { join } from "node:path";

export const ROOT = fileURLToPath(new URL("..", import.meta.url));
export const DIST = join(ROOT, "dist");

const cache = new Map();
const json = (path) => {
  if (!cache.has(path)) cache.set(path, JSON.parse(readFileSync(path, "utf8")));
  return cache.get(path);
};

export const pkg = () => json(join(ROOT, "package.json"));
export const catalog = () => json(join(DIST, "catalog.json"));
export const renames = () => json(join(DIST, "renames.json"));
export const cdn = () => json(join(DIST, "cdn.json"));
export const distFile = (path) => join(DIST, path);

export const theme = () => import(pathToFileURL(join(DIST, "theme.js")).href);
export const lint = () => import(pathToFileURL(join(DIST, "lint.mjs")).href);

// Every catalog entry with its kind.
export function entries() {
  const c = catalog();
  return ["components", "patterns", "foundations"].flatMap((kind) =>
    c[kind].map((entry) => ({ ...entry, kind: kind.slice(0, -1) })),
  );
}

// Classes the catalog documents, plus each registered block.
export function knownClasses() {
  const known = new Set(catalog().classes);
  for (const entry of entries()) for (const block of entry.blocks || []) known.add(block);
  for (const cls of catalog().reserved?.classes || []) known.add(cls);
  return known;
}

export function knownBlocks() {
  return new Set(entries().flatMap((entry) => entry.blocks || []));
}

// Catalog entries (not foundations) whose blocks the given class names use.
export function entriesUsing(classes) {
  const list = [...classes];
  return entries().filter(
    (entry) =>
      entry.kind !== "foundation" &&
      (entry.blocks || []).some((b) =>
        list.some((c) => c === b || c.startsWith(`${b}__`) || c.startsWith(`${b}--`)),
      ),
  );
}

// A dependency line from the catalog is either a file ("widgets.css"), a file with a condition
// ("charts.js (only to draw from live data)") or a setup call ("UniformInteractions.mount(document)").
export function parseDependency(text) {
  const file = /^([\w./-]+\.(?:css|m?js|svg))(?:\s+\((.+)\))?$/.exec(text);
  if (file) return { type: "file", file: file[1], condition: file[2] || null };
  return { type: "call", call: text };
}

// The package names an adopter may have installed the kit under.
export const PACKAGE_NAMES = () => [pkg().name, ...Object.keys(renames().package || {})];
