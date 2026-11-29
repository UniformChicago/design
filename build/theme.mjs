// The color engine for Node: the engine itself (build/theme-engine.mjs, which takes its sources as data
// and runs anywhere) plus the loader that reads those sources from tokens/.
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { sourcesFromData, resolveTheme } from "./theme-engine.mjs";

export * from "./theme-engine.mjs";

const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));
const strip = (object) => Object.fromEntries(Object.entries(object).filter(([k]) => !k.startsWith("$")));

// One brand file. Keys may live in another file: { "$ref": "../file.json#/pointer" }, entries "#hex" or
// { "value" }, resolved relative to the brand file. The result has its keys inline.
export function readBrand(path, label = path) {
  const brand = readJson(path);
  if (typeof brand.keys?.$ref === "string") {
    const [target, pointer = ""] = brand.keys.$ref.split("#");
    let node = readJson(join(dirname(path), target));
    for (const part of pointer.split("/").filter(Boolean)) node = node?.[part];
    if (!node || typeof node !== "object")
      throw new Error(`${label}: keys $ref ${brand.keys.$ref} does not resolve`);
    brand.keys = Object.fromEntries(
      Object.entries(strip(node)).map(([k, v]) => [
        k,
        v && typeof v === "object" && !Array.isArray(v) ? v.value : v,
      ]),
    );
  }
  return brand;
}

// The raw inputs in tokens/: registry, system inputs, base tokens and every brand in tokens/brands/ (keys
// inline), as plain data for sourcesFromData and the theme function (build/theme-api.mjs).
export function readTokenData(root) {
  const dir = join(root, "tokens");
  const brands = {};
  for (const file of readdirSync(join(dir, "brands"))
    .filter((f) => f.endsWith(".json"))
    .sort()) {
    const brand = readBrand(join(dir, "brands", file), `tokens/brands/${file}`);
    if (`${brand.name}.json` !== file)
      throw new Error(`tokens/brands/${file}: name must match the file name`);
    brands[brand.name] = brand;
  }
  return {
    registry: readJson(join(dir, "registry.json")),
    system: readJson(join(dir, "system.json")),
    base: readJson(join(dir, "base.tokens.json")),
    brands,
  };
}

// Loads the registry, system inputs, base tokens and every brand in tokens/brands/. `extraBrands` lists
// further brand files (an adopter's own, or a test brand) that are solved with the shipped ones but are
// not part of the shipped brand axis.
export function loadSources(root, { extraBrands = [] } = {}) {
  const data = readTokenData(root);
  const shipped = Object.keys(data.brands);
  const brands = { ...data.brands };
  for (const path of extraBrands) {
    const brand = readBrand(path, path);
    if (brand.name in brands) throw new Error(`${path}: a brand named ${brand.name} already exists`);
    brands[brand.name] = brand;
  }
  return sourcesFromData({ ...data, brands, shipped });
}

// The token data plus the chart plan searched over the shipped brands: what the theme function
// (build/theme-api.mjs) takes, and what dist/theme.js carries.
export function readThemeData(root) {
  const data = readTokenData(root);
  return { ...data, dataviz: resolveTheme(sourcesFromData(data)).dataviz };
}
