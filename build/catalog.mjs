import { exampleMarkup } from "./example-assets.mjs";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { startMarkdown } from "./agent-guide.mjs";
import {
  deriveContainedBy,
  guidanceMarkdown,
  loadTodo,
  patternLanguageProblems,
} from "./pattern-language.mjs";

export const LAYERS = ["reset", "tokens", "base", "composition", "blocks", "utilities"];
export const MODULES = ["core", "app", "site", "widgets", "map"];
const KINDS = ["foundations", "components", "patterns"];

// Reads catalog/meta.json plus one fragment per entry (catalog/<kind>/<id>.json), sorted by id so the
// output never depends on file-system order. Each fragment owns its CSS sources in components/src/.
export function loadCatalog(root) {
  const meta = JSON.parse(readFileSync(`${root}/catalog/meta.json`, "utf8"));
  const source = { ...meta };
  for (const kind of KINDS) {
    const dir = `${root}/catalog/${kind}`;
    source[kind] = (existsSync(dir) ? readdirSync(dir) : [])
      .filter((f) => f.endsWith(".json"))
      .sort()
      .map((f) => {
        const item = JSON.parse(readFileSync(`${dir}/${f}`, "utf8"));
        if (`${item.id}.json` !== f) throw new Error(`catalog/${kind}/${f}: id must match the file name`);
        return item;
      });
  }
  return source;
}

// The version a new entry is introduced in: the one the CHANGELOG's "Unreleased (x.y.z)" section is
// collecting, or package.json's version when nothing is unreleased.
export function introducedVersion(root) {
  const unreleased = readFileSync(`${root}/CHANGELOG.md`, "utf8").match(
    /^## Unreleased \((\d+\.\d+\.\d+)\)/m,
  );
  return unreleased?.[1] || JSON.parse(readFileSync(`${root}/package.json`, "utf8")).version;
}

export const MATURITY = ["preview", "stable", "deprecated"];
// Wording that stands in for content. A fragment that says it is unfinished is not a contract.
const PLACEHOLDER =
  /\b(?:TODO|TBD|FIXME|XXX|lorem ipsum|coming soon|to be (?:decided|determined|written|added)|this local change|pending for this|placeholder text)\b/i;

// Problems in the fragments themselves, as messages: placeholder text anywhere, and the keys every
// entry (foundations included) carries so a consumer can tell what it is looking at.
export function catalogProblems(source) {
  const problems = [];
  const strings = (value, path, out) => {
    if (typeof value === "string") out.push([path, value]);
    else if (Array.isArray(value)) value.forEach((v, i) => strings(v, `${path}[${i}]`, out));
    else if (value && typeof value === "object")
      for (const [k, v] of Object.entries(value)) strings(v, `${path}.${k}`, out);
    return out;
  };
  for (const kind of KINDS)
    for (const item of source[kind]) {
      const where = `catalog/${kind}/${item.id}.json`;
      for (const [path, text] of strings(item, "", []))
        if (PLACEHOLDER.test(text))
          problems.push(`${where}${path}: placeholder wording "${text.match(PLACEHOLDER)[0]}"`);
      if (kind === "foundations") {
        if (!MATURITY.includes(item.maturity))
          problems.push(`${where}: maturity must be one of ${MATURITY.join(", ")}`);
        if (!/^\d+\.\d+\.\d+$/.test(item.introduced || ""))
          problems.push(`${where}: introduced must be the version that added it (x.y.z)`);
      }
    }
  return problems;
}

// Every components/src/*.css file belongs to exactly one catalog entry, which sets its module and layer.
export function cssSources(root, source) {
  const owners = new Map();
  for (const kind of KINDS)
    for (const item of source[kind]) {
      if (!MODULES.includes(item.module))
        throw new Error(`${item.id}: module must be one of ${MODULES.join(", ")}`);
      const layer = item.layer || "blocks";
      if (!LAYERS.includes(layer)) throw new Error(`${item.id}: layer must be one of ${LAYERS.join(", ")}`);
      if (kind !== "foundations" && layer !== "blocks")
        throw new Error(`${item.id}: only foundations set a layer`);
      for (const file of item.css || []) {
        if (owners.has(file))
          throw new Error(`components/src/${file}: claimed by ${owners.get(file).id} and ${item.id}`);
        owners.set(file, { id: item.id, module: item.module, layer, file });
      }
    }
  const files = readdirSync(`${root}/components/src`).filter((f) => f.endsWith(".css"));
  for (const f of files)
    if (!owners.has(f)) throw new Error(`components/src/${f}: no catalog entry lists it in css`);
  for (const f of owners.keys())
    if (!files.includes(f)) throw new Error(`components/src/${f}: listed in the catalog but missing`);
  return [...owners.values()].sort((a, b) => a.file.localeCompare(b.file));
}

// options.internal: custom properties the stylesheets declare but that are not public API (the token
// build's axis companions); they never appear in the catalog's customProperties.
export function buildCatalog(root, source, css, tokens, { internal = [] } = {}) {
  const hidden = new Set(internal);
  const version = JSON.parse(readFileSync(`${root}/package.json`, "utf8")).version;
  const entries = [...source.components, ...source.patterns];
  const ids = new Set();
  for (const item of [...source.foundations, ...entries]) {
    if (ids.has(item.id)) throw new Error(`Duplicate catalog id: ${item.id}`);
    ids.add(item.id);
  }
  const problems = [...catalogProblems(source), ...patternLanguageProblems(source, loadTodo(root))];
  if (problems.length) throw new Error(`Catalog problems:\n  ${problems.join("\n  ")}`);
  deriveContainedBy(source);
  for (const item of entries) {
    for (const key of [
      "title",
      "purpose",
      "maturity",
      "source",
      "states",
      "requirements",
      "customization",
      "dependencies",
      "limitations",
      "verification",
      "introduced",
    ])
      if (!item[key] || (Array.isArray(item[key]) && !item[key].length))
        throw new Error(`${item.id}: missing ${key}`);
    if (!/^(site\/examples|catalog\/examples|patterns)\/[\w-]+\.html$/.test(item.source))
      throw new Error(`Unsafe source: ${item.source}`);
    item.markup = exampleMarkup(root, item.source).replaceAll("../gallery/img/", "/design/gallery/img/");
    for (const match of item.markup.matchAll(/class="([^"]*)"/g))
      for (const cls of match[1].split(/\s+/))
        if (cls.startsWith("u-") && !css.includes(`.${cls}`))
          throw new Error(`${item.id}: unknown class ${cls}`);
  }
  for (const item of entries) {
    item.classes = [
      ...new Set(
        [...item.markup.matchAll(/class="([^"]*)"/g)].flatMap((match) =>
          match[1].split(/\s+/).filter((name) => name.startsWith("u-")),
        ),
      ),
    ];
  }
  // A source-backed foundation has a real standalone example, just like a component.
  for (const item of source.foundations.filter((item) => item.source)) {
    if (!/^(site\/examples|catalog\/examples)\/[\w-]+\.html$/.test(item.source))
      throw new Error(`Unsafe source: ${item.source}`);
    item.markup = exampleMarkup(root, item.source);
    for (const match of item.markup.matchAll(/class="([^"]*)"/g))
      for (const cls of match[1].split(/\s+/))
        if (cls.startsWith("u-") && !css.includes(`.${cls}`))
          throw new Error(`${item.id}: unknown class ${cls}`);
  }
  // Recipes: named markup examples beside an entry's main markup, written as a string or an array of
  // lines. Every u-* class in one must exist, like the main markup.
  const joined = (value) => [].concat(value).join("\n");
  for (const item of [...source.foundations, ...entries])
    for (const recipe of item.recipes || []) {
      if (!recipe.title || !recipe.markup) throw new Error(`${item.id}: a recipe needs a title and markup`);
      recipe.markup = joined(recipe.markup);
      for (const match of recipe.markup.matchAll(/class="([^"]*)"/g))
        for (const cls of match[1].split(/\s+/))
          if (cls.startsWith("u-") && !css.includes(`.${cls}`))
            throw new Error(`${item.id}: recipe "${recipe.title}" uses unknown class ${cls}`);
    }
  // Start a page: the page and its mount script as text, and the stylesheet each entry asks for beyond
  // design.css, read from the entries' own dependencies so the list cannot drift.
  const start = source.start && {
    ...source.start,
    html: joined(source.start.html),
    script: joined(source.start.script),
    stylesheets: {},
  };
  if (start)
    for (const item of entries)
      for (const dep of item.dependencies || []) {
        const file = /^([\w.-]+\.css)\b/.exec(dep)?.[1];
        if (file && file !== "design.css") (start.stylesheets[file] ||= []).push(item.id);
      }
  for (const pattern of source.patterns)
    for (const id of pattern.components)
      if (!source.components.some((item) => item.id === id))
        throw new Error(`${pattern.id}: missing component ${id}`);
  return {
    ...source,
    ...(start && { start }),
    version,
    tokens,
    customProperties: [...new Set([...css.matchAll(/(--u-[\w-]+)\s*:/g)].map((match) => match[1]))]
      .filter((name) => !hidden.has(name))
      .sort(),
    classes: [...new Set(css.match(/\.u-[\w-]+/g))].map((x) => x.slice(1)).sort(),
    verification: {
      browser:
        "automated: Playwright on Chromium (desktop, Android), WebKit (desktop, iPhone), Firefox and with scripts off; axe and keyboard checks",
      assistiveTechnology: "no screen-reader pass recorded",
      maturity: "preview",
      baseline: "CSS and native HTML; optional explicitly mounted interactions",
    },
  };
}
export function catalogMarkdown(catalog) {
  const start = catalog.start ? `${startMarkdown(catalog)}\n\n` : "";
  return (
    `# Uniform Design agent contract\n\nPackage version: ${catalog.version}. Schema: ${catalog.schemaVersion}.\n\nRead catalog.json for machine-readable contracts and exact markup. These are preview contracts.\n\n${catalog.rules.map((x) => `- ${x}`).join("\n")}\n\n${start}` +
    [...catalog.components, ...catalog.patterns]
      .map(
        (item) =>
          `## ${item.id}: ${item.title}\n\n${item.purpose}\n\n${guidanceMarkdown(item, (n) =>
            "#".repeat(n + 1),
          )
            .map((x) => x + "\n\n")
            .join(
              "",
            )}Maturity: ${item.maturity}. States: ${item.states.join(", ")}.\n\n${item.requirements.map((x) => `- ${x}`).join("\n")}\n\nDependencies: ${item.dependencies.join(", ")}.\n\nCustomization: ${item.customization.join(", ")}.\n\nLimitations: ${item.limitations.join(" ")}\n\n${item.integration ? "Integration:\n\n```json\n" + JSON.stringify(item.integration, null, 2) + "\n```\n\n" : ""}\`\`\`html\n${item.markup}\`\`\`\n`,
      )
      .join("\n")
  );
}
