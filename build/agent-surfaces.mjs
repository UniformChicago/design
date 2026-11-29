// Agent surfaces, generated from the built catalog and tokens so they cannot drift:
//   shadcn/        a shadcn registry (theme items) plus the stylesheets that map Uniform roles to shadcn variables
//   custom-elements.json   Custom Elements Manifest listing the kit's scripts and any custom elements
//   agent-tools.json       the WebMCP tool definitions (name, title, description, JSON Schema)
//   llms.txt, llms-full.txt, llms/**   plain-text docs for language models (llmstxt.org format)
// agentSurfaces() is pure and deterministic: same inputs, same bytes. build/build.mjs adds the result to dist/.
import { readFileSync } from "node:fs";
import { designTools } from "../agent/api.mjs";
import { startMarkdown, verifyMarkdown } from "./agent-guide.mjs";
import { guidanceMarkdown } from "./pattern-language.mjs";

export const SITE_URL = "https://design.uniformrealestate.com";
const SHADCN_SCHEMA = "https://ui.shadcn.com/schema";

// shadcn variable -> Uniform color role. The only place the mapping is written down. Meaning roles stay
// locked: destructive is danger, ring is focus, the chart colors are the categorical palette.
export const SHADCN_COLORS = Object.freeze({
  background: "surface",
  foreground: "on-surface",
  card: "surface-raised",
  "card-foreground": "on-surface",
  popover: "surface-raised",
  "popover-foreground": "on-surface",
  primary: "primary",
  "primary-foreground": "on-primary",
  secondary: "surface-raised",
  "secondary-foreground": "on-surface",
  muted: "surface-raised",
  "muted-foreground": "on-surface-muted",
  accent: "surface-raised",
  "accent-foreground": "on-surface",
  destructive: "danger",
  border: "border",
  input: "border-strong",
  ring: "focus",
  "chart-1": "chart-1",
  "chart-2": "chart-2",
  "chart-3": "chart-3",
  "chart-4": "chart-4",
  "chart-5": "chart-5",
  sidebar: "surface-raised",
  "sidebar-foreground": "on-surface",
  "sidebar-primary": "primary",
  "sidebar-primary-foreground": "on-primary",
  "sidebar-accent": "surface",
  "sidebar-accent-foreground": "on-surface",
  "sidebar-border": "border",
  "sidebar-ring": "focus",
});
// Text pairs (foreground variable, background variable) the contrast policy covers.
export const SHADCN_TEXT_PAIRS = Object.freeze([
  ["foreground", "background"],
  ["card-foreground", "card"],
  ["popover-foreground", "popover"],
  ["primary-foreground", "primary"],
  ["secondary-foreground", "secondary"],
  ["muted-foreground", "muted"],
  ["accent-foreground", "accent"],
  ["sidebar-foreground", "sidebar"],
  ["sidebar-primary-foreground", "sidebar-primary"],
  ["sidebar-accent-foreground", "sidebar-accent"],
]);
const RADII = [
  ["sm", "calc(var(--radius) - 4px)"],
  ["md", "calc(var(--radius) - 2px)"],
  ["lg", "var(--radius)"],
  ["xl", "calc(var(--radius) + 4px)"],
];

const json = (value) => JSON.stringify(value, null, 2) + "\n";
const list = (items) => items.map((x) => `- ${x}`).join("\n");

function shadcn({ plain, header, order, defaultBrand, version }) {
  const brands = Object.keys(plain.themes);
  const out = {};
  const items = brands.map((brand) => {
    const values = (mode) =>
      Object.fromEntries(
        Object.entries(SHADCN_COLORS).map(([name, role]) => {
          const value = plain.themes[brand][mode].standard.color[role];
          if (!value) throw new Error(`shadcn bridge: no ${role} color in ${brand}/${mode}`);
          return [name, value];
        }),
      );
    const name = brand === defaultBrand ? "uniform-theme" : `uniform-theme-${brand}`;
    return {
      name,
      type: "registry:theme",
      title: brand === defaultBrand ? "Uniform theme" : `Uniform theme, ${brand} brand`,
      description: `Uniform color roles as shadcn variables for light and dark, ${brand} brand, standard contrast. The values come from the built tokens; destructive is the danger role, ring is the focus role and the charts are the categorical palette.`,
      cssVars: {
        theme: { "font-sans": plain.font.sans, "font-mono": plain.font.mono },
        light: { radius: plain.radius.lg, ...values("light") },
        dark: values("dark"),
      },
      meta: { version, brand, mapping: SHADCN_COLORS },
    };
  });
  for (const item of items)
    out[`shadcn/${item.name}.json`] = json({ $schema: `${SHADCN_SCHEMA}/registry-item.json`, ...item });
  out["shadcn/registry.json"] = json({
    $schema: `${SHADCN_SCHEMA}/registry.json`,
    name: "uniform",
    homepage: SITE_URL,
    items,
  });
  // variables.css: plain CSS. The shadcn variables are declared on the same selectors as the kit's
  // tokens, so an element with data-u-theme, data-u-brand or data-u-contrast resolves its own values.
  const vars = [
    ...Object.entries(SHADCN_COLORS).map(([name, role]) => `  --${name}: var(--u-color-${role});`),
    `  --radius: var(--u-radius-lg);`,
  ];
  out["shadcn/variables.css"] =
    `${header}${order}@layer u.tokens {\n:where(:root, .u-root, [data-u-theme], [data-u-brand], [data-u-contrast]) {\n${vars.join("\n")}\n}\n}\n`;
  // theme.css: Tailwind v4 input. Import it after tailwindcss; load variables.css and tokens.css as well.
  const theme = [
    ...Object.keys(SHADCN_COLORS).map((name) => `  --color-${name}: var(--${name});`),
    ...RADII.map(([size, value]) => `  --radius-${size}: ${value};`),
    `  --font-sans: var(--u-font-sans);`,
    `  --font-mono: var(--u-font-mono);`,
  ];
  out["shadcn/theme.css"] =
    `${header}/* Tailwind v4 input: import after tailwindcss. Also load tokens.css and shadcn/variables.css. */\n@theme inline {\n${theme.join("\n")}\n}\n`;
  return out;
}

// ---- Custom Elements Manifest -------------------------------------------------------------------

function scriptModule(path, source, globalsDoc) {
  const declarations = [],
    exports = [];
  const add = (decl, exp) => {
    declarations.push(decl);
    exports.push({ kind: "js", name: exp, declaration: { name: decl.name, module: path } });
  };
  for (const m of source.matchAll(/^export\s+(?:async\s+)?(function|const|class)\s+(\w+)/gm)) {
    const [, kind, name] = m;
    add({ kind: kind === "function" ? "function" : kind === "class" ? "class" : "variable", name }, name);
  }
  const seen = new Set();
  for (const m of source.matchAll(/\b(?:globalThis|window|root)\.(Uniform\w+)\s*=(?!=)/g)) {
    if (seen.has(m[1])) continue;
    seen.add(m[1]);
    add({ kind: "variable", name: m[1], description: globalsDoc[m[1]] || "" }, m[1]);
  }
  return { kind: "javascript-module", path, declarations, exports };
}

// Custom elements are declared in a catalog fragment under "customElements":
//   [{ tag, className, module, description, attributes: [{name, description, type}], events: [{name,
//   description, type}], slots: [{name, description}], cssProperties: [{name, description}], cssParts: [...] }]
// and appear in the manifest without further wiring. module is the dist path of the script that defines it.
// Members and events a fragment does not list yet (see the file's $comment).
const EXTRAS = JSON.parse(readFileSync(new URL("./custom-element-extras.json", import.meta.url), "utf8"));

// A class member in the Custom Elements Manifest shape: fields and methods with their types.
function member(tag, m) {
  if (!["field", "method"].includes(m.kind) || !m.name)
    throw new Error(`${tag}: a member needs kind "field" or "method" and a name`);
  const type = (t) => (t ? { text: t } : undefined);
  const out = { kind: m.kind, name: m.name, description: m.description };
  if (m.kind === "field") {
    if (m.type) out.type = type(m.type);
    if (m.readonly) out.readonly = true;
  } else {
    out.parameters = (m.parameters ?? []).map((p) => {
      if (!p.name) throw new Error(`${tag}: ${m.name} has a parameter without a name`);
      return Object.fromEntries(
        Object.entries({ name: p.name, type: type(p.type), description: p.description }).filter(
          ([, v]) => v !== undefined,
        ),
      );
    });
    if (m.return) out.return = { type: type(m.return.type), description: m.return.description };
  }
  return Object.fromEntries(Object.entries(out).filter(([, v]) => v !== undefined));
}

export function customElementsManifest({ catalog, files }) {
  const globalsDoc = catalog.api?.globals ?? {};
  const modules = new Map();
  for (const [name, data] of [...files].sort(([a], [b]) => a.localeCompare(b)))
    if (/^[\w.-]+\.m?js$/.test(name))
      modules.set(`dist/${name}`, scriptModule(`dist/${name}`, data.toString("utf8"), globalsDoc));
  const entries = [...catalog.foundations, ...catalog.components, ...catalog.patterns];
  for (const entry of entries)
    for (const el of entry.customElements ?? []) {
      for (const key of ["tag", "className", "module", "description"])
        if (!el[key]) throw new Error(`${entry.id}: customElements entry is missing ${key}`);
      if (!/^u-[a-z0-9-]+$/.test(el.tag))
        throw new Error(`${entry.id}: custom element ${el.tag} must be named u-*`);
      const path = el.module.startsWith("dist/") ? el.module : `dist/${el.module}`;
      if (!modules.has(path)) throw new Error(`${entry.id}: custom element module ${path} is not shipped`);
      const type = (t) => (t ? { text: t } : undefined);
      const clean = (list = [], keys) =>
        list.map((x) =>
          Object.fromEntries(
            keys.filter((k) => x[k] !== undefined).map((k) => [k, k === "type" ? type(x[k]) : x[k]]),
          ),
        );
      const mod = modules.get(path);
      const extras = EXTRAS[el.tag] ?? {};
      const events = [...(el.events ?? [])];
      for (const e of extras.events ?? []) if (!events.some((x) => x.name === e.name)) events.push(e);
      mod.declarations.push({
        kind: "class",
        name: el.className,
        tagName: el.tag,
        customElement: true,
        description: el.description,
        attributes: clean(el.attributes, ["name", "description", "type"]),
        events: clean(events, ["name", "description", "type"]),
        slots: clean(el.slots, ["name", "description"]),
        cssProperties: clean(el.cssProperties, ["name", "description"]),
        cssParts: clean(el.cssParts, ["name", "description"]),
        members: (el.members ?? extras.members ?? []).map((m) => member(el.tag, m)),
      });
      mod.exports.push(
        { kind: "js", name: el.className, declaration: { name: el.className, module: path } },
        {
          kind: "custom-element-definition",
          name: el.tag,
          declaration: { name: el.className, module: path },
        },
      );
    }
  return {
    schemaVersion: "2.1.0",
    readme: "",
    modules: [...modules.values()].filter((m) => m.declarations.length || m.exports.length),
  };
}

// ---- llms.txt ------------------------------------------------------------------------------------

function entryMarkdown(item, kind, depth = 1) {
  const h = (n) => "#".repeat(depth + n - 1);
  const parts = [
    `${h(1)} ${item.title} (${item.id})`,
    `> ${item.purpose}`,
    `${kind}. Maturity: ${item.maturity}. Introduced: ${item.introduced}. Module: ${item.module}.`,
    ...guidanceMarkdown(item, h),
    ...(item.components ? [`${h(2)} Components\n\n${list(item.components.map((id) => `\`${id}\``))}`] : []),
    `${h(2)} States\n\n${list(item.states)}`,
    `${h(2)} Requirements\n\n${list(item.requirements)}`,
    `${h(2)} Customization\n\n${list(item.customization)}`,
    `${h(2)} Dependencies\n\n${list(item.dependencies)}`,
    `${h(2)} Limitations\n\n${list(item.limitations)}`,
    `${h(2)} Classes\n\n${list(item.classes.map((c) => `\`${c}\``))}`,
  ];
  if (item.integration)
    parts.push(`${h(2)} Integration\n\n\`\`\`json\n${JSON.stringify(item.integration, null, 2)}\n\`\`\``);
  parts.push(`${h(2)} Markup\n\n\`\`\`html\n${item.markup.trimEnd()}\n\`\`\``);
  parts.push(...recipeParts(item, h));
  return parts.join("\n\n") + "\n";
}

// Named markup examples beside an entry's main markup (a shown error, a price range, a no-script fallback).
function recipeParts(item, h) {
  return (item.recipes || []).map(
    (r) =>
      `${h(2)} Recipe: ${r.title}\n\n${r.note ? `${r.note}\n\n` : ""}\`\`\`html\n${r.markup.trimEnd()}\n\`\`\``,
  );
}

function llms({ catalog }) {
  const out = {};
  const summary = `Uniform Design is a plain-CSS design kit: tokens, \`u-*\` components and patterns that work without JavaScript. Version ${catalog.version}.`;
  const kinds = [
    ["components", "Components", "component"],
    ["patterns", "Patterns", "pattern"],
  ];
  for (const [key, , kind] of kinds)
    for (const item of catalog[key])
      out[`llms/${key}/${item.id}.md`] = entryMarkdown(item, kind[0].toUpperCase() + kind.slice(1));
  // Foundations are not drop-in components: their file carries what they are and what limits them.
  for (const item of catalog.foundations)
    out[`llms/foundations/${item.id}.md`] =
      [
        `# ${item.title} (${item.id})`,
        `> ${item.purpose}`,
        `Foundation. Maturity: ${item.maturity}. Introduced: ${item.introduced}.`,
        ...guidanceMarkdown(item, (n) => "#".repeat(n)),
        ...(item.blocks?.length ? [`## Classes\n\n${list(item.blocks.map((c) => `\`${c}\``))}`] : []),
        ...(item.requirements?.length ? [`## Requirements\n\n${list(item.requirements)}`] : []),
        ...(item.limitations?.length ? [`## Limitations\n\n${list(item.limitations)}`] : []),
        ...recipeParts(item, (n) => "#".repeat(n)),
      ].join("\n\n") + "\n";
  const docs = [
    [
      "Catalog (JSON)",
      `${SITE_URL}/catalog/catalog.json`,
      "Every contract, token and exact markup, machine-readable.",
    ],
    [
      "Catalog index",
      `${SITE_URL}/dist/catalog/index.json`,
      "Start here; load catalog/<id>.json and catalog/<id>.markup.html only as needed.",
    ],
    ["Agent instructions", `${SITE_URL}/dist/agent-contract.md`, "Generated instructions with all examples."],
    [
      "Agent tools",
      `${SITE_URL}/dist/agent-tools.json`,
      "Read-only tool definitions with JSON Schemas, also exposed through WebMCP.",
    ],
    ["Agent surfaces", `${SITE_URL}/agent/`, "Where each surface lives and how to use it."],
    [
      "shadcn registry",
      `${SITE_URL}/dist/shadcn/registry.json`,
      "Theme items that map Uniform roles to shadcn variables.",
    ],
    [
      "Custom Elements Manifest",
      `${SITE_URL}/dist/custom-elements.json`,
      "Scripts, globals and custom elements.",
    ],
    [
      "Full text",
      `${SITE_URL}/llms-full.txt`,
      "All of this site's agent documentation in one large file; read the index and one entry first.",
    ],
  ];
  const link = (title, url, note) => `- [${title}](${url}): ${note}`;
  out["llms.txt"] =
    [
      `# Uniform Design`,
      `> ${summary}`,
      `Read the usage rules first (the Rules section of [the full text](${SITE_URL}/llms-full.txt)), then fetch the component or pattern you need. Use the markup as given, take every color from a \`--u-*\` token, and check the result as the Verify your page section describes. Preview components are not certified.`,
      startMarkdown(catalog),
      verifyMarkdown(),
      `## Docs\n\n${docs.map((d) => link(...d)).join("\n")}`,
      ...kinds.map(
        ([key, heading]) =>
          `## ${heading}\n\n${catalog[key].map((i) => link(i.title, `${SITE_URL}/dist/llms/${key}/${i.id}.md`, i.purpose)).join("\n")}`,
      ),
      `## Optional\n\n${catalog.foundations.map((f) => link(f.title, `${SITE_URL}/dist/llms/foundations/${f.id}.md`, f.purpose)).join("\n")}`,
    ].join("\n\n") + "\n";
  const attributes = Object.entries(catalog.attributes).filter(([k]) => k !== "$comment");
  out["llms-full.txt"] =
    [
      `# Uniform Design`,
      `> ${summary}`,
      `## Rules\n\n${list(catalog.rules)}`,
      startMarkdown(catalog),
      `## Usage\n\n${list([
        "Find the entry: list the catalog, or call the list_design tool.",
        "Fetch its contract (get_component, get_pattern or get_recipe) and use the exact markup, replacing content and ids.",
        "Load only the dependencies the entry names; scripts are optional and explicitly mounted.",
        "Take every color, size and radius from a --u-* custom property; set data-u-theme, data-u-brand or data-u-contrast to change theme.",
        "Run validate_markup or npm run lint:design on the result, then run browser and accessibility checks in the application.",
      ])}`,
      verifyMarkdown(),
      `## Theme attributes\n\n${list(attributes.map(([name, values]) => `\`${name}\`: ${values.join(", ")}`))}`,
      `## Globals\n\n${list(Object.entries(catalog.api.globals).map(([n, d]) => `\`${n}\`: ${d}`))}`,
      `## Events\n\n${list(Object.entries(catalog.api.events).map(([n, d]) => `\`${n}\`: ${d}`))}`,
      `## Verification\n\n${list(Object.entries(catalog.verification).map(([k, v]) => `${k}: ${v}`))}`,
      `## Limitations\n\nThe kit ships English strings only; adopters override them through the string catalog. Preview contracts may change between minor versions. Static validation covers class names, tokens, inline styles and basic semantics, not behavior.`,
      ...kinds.flatMap(([key, , kind]) =>
        catalog[key].map((item) => entryMarkdown(item, kind[0].toUpperCase() + kind.slice(1), 2).trimEnd()),
      ),
    ].join("\n\n---\n\n") + "\n";
  return out;
}

export function agentSurfaces({ catalog, plain, files, header, order, defaultBrand }) {
  const out = new Map();
  const put = (path, data) => out.set(path, Buffer.from(data));
  for (const [path, data] of Object.entries(
    shadcn({ plain, header, order, defaultBrand, version: catalog.version }),
  ))
    put(path, data);
  put("custom-elements.json", json(customElementsManifest({ catalog, files })));
  put(
    "agent-tools.json",
    json({
      $comment: "Generated from agent/api.mjs. The WebMCP adapter registers exactly these tools.",
      version: catalog.version,
      tools: designTools.map(({ name, title, description, inputSchema }) => ({
        name,
        title,
        description,
        inputSchema,
        annotations: { readOnlyHint: true },
      })),
    }),
  );
  for (const [path, data] of Object.entries(llms({ catalog }))) put(path, data);
  return out;
}
