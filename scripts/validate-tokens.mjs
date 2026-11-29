#!/usr/bin/env node
// DTCG 2025.10 conformance for the published tokens (no dependency; see build/dtcg.mjs):
//   - every dist/tokens/*.tokens.json and tokens/base.tokens.json is a valid token document;
//   - dist/tokens/resolver.json is a valid resolver document;
//   - every context of every modifier resolves, with every alias found, acyclic and type-consistent;
//   - every registry token with a DTCG type resolves at its path in every combination, and nothing
//     outside the registry's groups is published as a public token.
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { validateDocument, validateResolver, resolveTokens } from "../build/dtcg.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const read = (p) => JSON.parse(readFileSync(join(ROOT, p), "utf8"));
const errors = [];
const docs = [
  "tokens/base.tokens.json",
  ...readdirSync(join(ROOT, "dist/tokens"))
    .filter((f) => f.endsWith(".tokens.json"))
    .map((f) => `dist/tokens/${f}`),
];
for (const path of docs) errors.push(...validateDocument(read(path), path));
const resolver = read("dist/tokens/resolver.json");
errors.push(...validateResolver(resolver, "dist/tokens/resolver.json"));

const registry = read("tokens/registry.json");
const expected = Object.entries(registry.roles).filter(([, role]) => role.type !== "keyword");
const publicGroups = new Set(expected.map(([path]) => path.split(".")[0]));
const INTERMEDIATE = new Set(["palette", "theme", "mode"]);
let combinations = 0;
if (!errors.length) {
  const mods = Object.entries(resolver.modifiers);
  const walk = (i, inputs) => {
    if (i === mods.length) {
      combinations++;
      const label = Object.values(inputs).join("/");
      try {
        const { tokens } = resolveTokens(resolver, inputs, (f) => read(`dist/tokens/${f}`));
        for (const [path, role] of expected) {
          const token = tokens.get(path);
          if (!token) errors.push(`${label}: ${path} is in the registry but not published`);
          else if (token.type !== role.type)
            errors.push(`${label}: ${path} is ${token.type}, the registry says ${role.type}`);
        }
        for (const path of tokens.keys()) {
          const group = path.split(".")[0];
          if (!publicGroups.has(group) && !INTERMEDIATE.has(group))
            errors.push(`${label}: ${path} is published but not in the registry`);
          if (publicGroups.has(group) && !registry.roles[path])
            errors.push(`${label}: ${path} is published but not in the registry`);
        }
      } catch (error) {
        errors.push(`${label}: ${error.message}`);
      }
      return;
    }
    const [name, mod] = mods[i];
    for (const context of Object.keys(mod.contexts)) walk(i + 1, { ...inputs, [name]: context });
  };
  walk(0, {});
}
if (errors.length) {
  console.error(`${errors.length} DTCG problem(s):\n  ${errors.join("\n  ")}`);
  process.exit(1);
}
console.log(
  `DTCG ${"2025.10"}: ${docs.length} token documents and the resolver are valid; ${combinations} combinations resolve to every registry token.`,
);
