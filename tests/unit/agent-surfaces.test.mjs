import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { contrast, parseHex } from "../../build/color.mjs";
import {
  SHADCN_COLORS,
  SHADCN_TEXT_PAIRS,
  customElementsManifest,
  agentSurfaces,
} from "../../build/agent-surfaces.mjs";
import { designTools, createDesignApi, registerDesignTools } from "../../agent/api.mjs";

const root = new URL("../..", import.meta.url).pathname;
const read = (path) => readFileSync(`${root}/dist/${path}`, "utf8");
const catalog = JSON.parse(read("catalog.json"));
const registry = JSON.parse(read("tokens/registry.json"));
const { tokens } = await import(`${root}/dist/tokens.js`);

// ---- shadcn bridge ----------------------------------------------------------------------------------

test("every shadcn variable maps to a role that exists in the built tokens and the registry", () => {
  for (const [name, role] of Object.entries(SHADCN_COLORS)) {
    assert.ok(registry.roles[`color.${role}`], `${name} -> color.${role} is in tokens/registry.json`);
    for (const brand of Object.keys(tokens.themes))
      for (const mode of ["light", "dark"])
        assert.match(
          tokens.themes[brand][mode].standard.color[role],
          /^(#[0-9a-f]{6}|rgb\([^)]+\))$/i,
          `${brand}/${mode}/${name}`,
        );
  }
  for (const name of [
    "background",
    "foreground",
    "card",
    "popover",
    "primary",
    "secondary",
    "muted",
    "accent",
    "destructive",
    "border",
    "input",
    "ring",
    "sidebar",
    "sidebar-ring",
  ])
    assert.ok(name in SHADCN_COLORS, name);
  for (const n of [1, 2, 3, 4, 5]) assert.equal(SHADCN_COLORS[`chart-${n}`], `chart-${n}`);
  assert.equal(SHADCN_COLORS.destructive, "danger");
  assert.equal(SHADCN_COLORS.ring, "focus");
});

test("registry items carry the token values for light and dark and validate against the item shape", () => {
  const index = JSON.parse(read("shadcn/registry.json"));
  assert.equal(index.$schema, "https://ui.shadcn.com/schema/registry.json");
  assert.ok(index.name && index.homepage && index.items.length === Object.keys(tokens.themes).length);
  for (const item of index.items) {
    assert.deepEqual(JSON.parse(read(`shadcn/${item.name}.json`)), {
      $schema: "https://ui.shadcn.com/schema/registry-item.json",
      ...item,
    });
    assert.equal(item.type, "registry:theme");
    for (const mode of ["light", "dark"])
      for (const [name, role] of Object.entries(SHADCN_COLORS))
        assert.equal(
          item.cssVars[mode][name],
          tokens.themes[item.meta.brand][mode].standard.color[role],
          `${item.name} ${mode} ${name}`,
        );
    assert.equal(item.cssVars.light.radius, tokens.radius.lg);
  }
});

test("variables.css and theme.css declare exactly the mapped variables, as var() references", () => {
  const vars = read("shadcn/variables.css");
  const theme = read("shadcn/theme.css");
  for (const [name, role] of Object.entries(SHADCN_COLORS)) {
    assert.ok(vars.includes(`--${name}: var(--u-color-${role});`), name);
    assert.ok(theme.includes(`--color-${name}: var(--${name});`), name);
    assert.ok(
      catalog.customProperties.includes(`--u-color-${role}`),
      `--u-color-${role} is a shipped property`,
    );
  }
  assert.match(theme, /@theme inline \{/);
  assert.doesNotMatch(vars + theme, /#[0-9a-f]{6}\b/i, "no hard-coded colors in the stylesheets");
});

test("every shadcn text pair meets the AA text ratio in each brand, mode and contrast level", () => {
  for (const brand of Object.keys(tokens.themes))
    for (const mode of ["light", "dark"])
      for (const level of ["standard", "more"]) {
        const color = tokens.themes[brand][mode][level].color;
        for (const [fg, bg] of SHADCN_TEXT_PAIRS) {
          const ratio = contrast(parseHex(color[SHADCN_COLORS[fg]]), parseHex(color[SHADCN_COLORS[bg]]));
          assert.ok(ratio >= 4.5, `${brand}/${mode}/${level} ${fg} on ${bg}: ${ratio.toFixed(2)}`);
        }
      }
});

// ---- Custom Elements Manifest -----------------------------------------------------------------------

function checkManifest(manifest) {
  assert.match(manifest.schemaVersion, /^2\.\d+\.\d+$/);
  assert.ok(Array.isArray(manifest.modules));
  for (const mod of manifest.modules) {
    assert.equal(mod.kind, "javascript-module");
    assert.equal(typeof mod.path, "string");
    const names = new Set();
    for (const d of mod.declarations) {
      assert.ok(["class", "function", "variable", "mixin"].includes(d.kind), d.kind);
      assert.equal(typeof d.name, "string");
      names.add(d.name);
      if (d.customElement) assert.match(d.tagName, /^[a-z][a-z0-9]*-[a-z0-9-]+$/);
    }
    for (const e of mod.exports) {
      assert.ok(["js", "custom-element-definition"].includes(e.kind));
      assert.equal(e.declaration.module, mod.path);
      assert.ok(names.has(e.declaration.name), `${mod.path} exports ${e.declaration.name}`);
    }
  }
}

test("the generated manifest is valid and lists each shipped script's globals", () => {
  const manifest = JSON.parse(read("custom-elements.json"));
  checkManifest(manifest);
  const exported = manifest.modules.flatMap((m) => m.exports.map((e) => e.name));
  // UniformCalculatorStrings is set by the adopter before the script runs; no script assigns it.
  for (const global of Object.keys(catalog.api.globals).filter((g) => g !== "UniformCalculatorStrings"))
    assert.ok(exported.includes(global), global);
});

test("a custom element declared in a catalog fragment appears in the manifest", () => {
  const fake = {
    ...catalog,
    components: [
      ...catalog.components,
      {
        id: "fake",
        customElements: [
          {
            tag: "u-fake",
            className: "UniformFake",
            module: "fake.js",
            description: "A test element.",
            attributes: [{ name: "open", description: "Open state.", type: "boolean" }],
            events: [{ name: "uniform:fake", description: "Fired.", type: "CustomEvent" }],
            slots: [{ name: "", description: "Content." }],
          },
        ],
      },
    ],
  };
  // The real catalog declares <u-map-list> in map-list.js, which must be a shipped script too.
  const files = new Map([
    ["fake.js", Buffer.from("export class UniformFake extends HTMLElement {}\n")],
    ["map-list.js", Buffer.from("globalThis.UniformMapList = {};\n")],
  ]);
  const manifest = customElementsManifest({ catalog: fake, files });
  checkManifest(manifest);
  const mod = manifest.modules.find((m) => m.path === "dist/fake.js");
  const cls = mod.declarations.find((d) => d.tagName === "u-fake");
  assert.equal(cls.customElement, true);
  assert.deepEqual(cls.attributes, [{ name: "open", description: "Open state.", type: { text: "boolean" } }]);
  assert.ok(mod.exports.some((e) => e.kind === "custom-element-definition" && e.name === "u-fake"));
  assert.throws(() => customElementsManifest({ catalog: fake, files: new Map() }), /not shipped/);
});

test("generation is deterministic", () => {
  const args = {
    catalog,
    plain: tokens,
    files: new Map([["map-list.js", Buffer.from("globalThis.UniformMapList = {};\n")]]),
    header: "/* h */\n",
    order: "",
    defaultBrand: "neutral",
  };
  const a = agentSurfaces(args);
  const b = agentSurfaces(args);
  assert.deepEqual([...a.keys()], [...b.keys()]);
  for (const [k, v] of a) assert.ok(v.equals(b.get(k)), k);
});

// ---- llms.txt ---------------------------------------------------------------------------------------

test("llms.txt follows the llmstxt.org format and links every component and pattern", () => {
  const text = read("llms.txt");
  const lines = text.split("\n");
  assert.match(lines[0], /^# \S/);
  assert.match(lines[2], /^> \S/);
  assert.ok(text.indexOf("\n## ") > text.indexOf("\n> "), "summary comes before the sections");
  for (const line of lines.filter((l) => l.startsWith("- [")))
    assert.match(line, /^- \[[^\]]+\]\(https:\/\/[^)\s]+\)(: .+)?$/, line);
  for (const kind of ["components", "patterns"])
    for (const item of catalog[kind]) {
      assert.ok(text.includes(`/dist/llms/${kind}/${item.id}.md)`), `llms.txt links ${item.id}`);
      assert.ok(existsSync(`${root}/dist/llms/${kind}/${item.id}.md`), `${item.id}.md exists`);
    }
});

test("llms-full.txt carries the rules, usage, limitations and every entry's markup", () => {
  const text = read("llms-full.txt");
  for (const heading of ["## Rules", "## Usage", "## Limitations", "## Globals", "## Events"])
    assert.ok(text.includes(`\n${heading}\n`), heading);
  for (const rule of catalog.rules) assert.ok(text.includes(rule));
  for (const item of [...catalog.components, ...catalog.patterns]) {
    assert.ok(text.includes(`## ${item.title} (${item.id})`), item.id);
    assert.ok(text.includes(item.markup.trimEnd()), `${item.id} markup`);
    for (const limit of item.limitations) assert.ok(text.includes(limit), `${item.id} limitation`);
  }
});

// ---- WebMCP -----------------------------------------------------------------------------------------

const SCHEMA_KEYWORDS = new Set([
  "type",
  "properties",
  "required",
  "additionalProperties",
  "maxLength",
  "minLength",
  "minimum",
  "maximum",
  "items",
  "enum",
  "description",
]);
function checkSchema(schema, path = "inputSchema") {
  assert.equal(typeof schema, "object", path);
  for (const key of Object.keys(schema))
    assert.ok(SCHEMA_KEYWORDS.has(key), `${path}: unexpected keyword ${key}`);
  assert.ok(
    ["object", "string", "number", "integer", "boolean", "array"].includes(schema.type),
    `${path}.type`,
  );
  if (schema.type === "object") {
    assert.equal(typeof schema.properties, "object", `${path}.properties`);
    for (const r of schema.required ?? []) assert.ok(r in schema.properties, `${path}: required ${r}`);
    assert.equal(schema.additionalProperties, false, `${path} rejects unknown arguments`);
    for (const [k, v] of Object.entries(schema.properties)) checkSchema(v, `${path}.${k}`);
  }
}

test("tool definitions come from one place and match the API, the generated file and the registered tools", async () => {
  const api = createDesignApi(catalog);
  assert.deepEqual(designTools.map((t) => t.name).sort(), Object.keys(api).sort());
  for (const tool of designTools) {
    checkSchema(tool.inputSchema);
    assert.ok(tool.title && tool.description);
  }
  assert.deepEqual(
    JSON.parse(read("agent-tools.json")).tools.map((t) => t.inputSchema),
    designTools.map((t) => t.inputSchema),
  );
  const seen = new Map();
  await registerDesignTools({ registerTool: async (tool) => seen.set(tool.name, tool) }, catalog);
  assert.deepEqual(
    [...seen.keys()],
    designTools.map((t) => t.name),
  );
  for (const tool of seen.values()) {
    checkSchema(tool.inputSchema);
    assert.deepEqual(tool.inputSchema, designTools.find((t) => t.name === tool.name).inputSchema);
    assert.equal(typeof tool.execute, "function");
    assert.equal(tool.annotations.readOnlyHint, true);
    assert.ok(tool.title && tool.description);
  }
});

test("a mocked modelContext executes tools with (input, { signal }) and unregisters on dispose", async () => {
  const live = new Map();
  const context = {
    registerTool(tool, { signal } = {}) {
      if (live.has(tool.name)) return Promise.reject(new Error(`duplicate ${tool.name}`));
      live.set(tool.name, tool);
      signal?.addEventListener("abort", () => live.delete(tool.name), { once: true });
      return Promise.resolve();
    },
  };
  const result = await registerDesignTools(context, catalog);
  assert.equal(live.size, designTools.length);
  const out = await live
    .get("list_design")
    .execute({ query: "select" }, { signal: new AbortController().signal });
  assert.ok(out.components.some((c) => c.id === "select"));
  await assert.rejects(live.get("get_component").execute({ id: "nope" }), /Unknown/);
  result.dispose();
  assert.equal(live.size, 0, "aborting the registration signal unregisters every tool");
  result.dispose();
  // A second registration after disposal works, and a duplicate name rejects and leaves nothing behind.
  const again = await registerDesignTools(context, catalog);
  assert.equal(live.size, designTools.length);
  await assert.rejects(registerDesignTools(context, catalog), /duplicate/);
  assert.equal(live.size, designTools.length, "the failed registration removed only its own tools");
  again.dispose();
  assert.equal(live.size, 0);
});

test("dispose also calls unregisterTool on hosts that have it", async () => {
  const removed = [];
  const result = await registerDesignTools(
    { registerTool: async () => {}, unregisterTool: (name) => removed.push(name) },
    catalog,
  );
  result.dispose();
  assert.deepEqual(
    removed,
    designTools.map((t) => t.name),
  );
});

test("every event a custom element dispatches is in its manifest entry, and its members are typed", () => {
  const manifest = JSON.parse(read("custom-elements.json"));
  const decl = manifest.modules.flatMap((m) => m.declarations).find((d) => d.tagName === "u-map-list");
  const listed = decl.events.map((e) => e.name);
  // The element and the area tools it loads dispatch these on its root.
  const dispatched = new Set();
  for (const file of ["map-list.js", "map-draw.js"])
    for (const m of read(file).matchAll(/new CustomEvent\(\s*["'](uniform:[\w-]+)["']/g))
      dispatched.add(m[1]);
  assert.ok(dispatched.size >= 7, [...dispatched].join());
  for (const name of dispatched) assert.ok(listed.includes(name), `${name} is dispatched but not listed`);
  for (const name of listed) assert.ok(dispatched.has(name), `${name} is listed but never dispatched`);
  // Members: described, with types.
  const members = Object.fromEntries(decl.members.map((m) => [m.name, m]));
  const classBody = read("map-list.js").slice(read("map-list.js").indexOf("class MapListElement"));
  for (const name of ["options", "connection", "setData", "setOverlays", "load", "select"]) {
    assert.ok(members[name], `${name} is not in the manifest`);
    assert.match(classBody, new RegExp(`\\b${name}\\(`), `${name} is not on the class`);
  }
  for (const m of decl.members) {
    assert.ok(m.description, m.name);
    if (m.kind === "field") assert.ok(m.type?.text, m.name);
    else {
      assert.ok(m.return?.type?.text, m.name);
      for (const p of m.parameters) assert.ok(p.name && p.type?.text, `${m.name}(${p.name})`);
    }
  }
  assert.equal(members.connection.readonly, true);
  assert.deepEqual(
    members.setData.parameters.map((p) => p.name),
    ["items"],
  );
  assert.equal(members.setOverlays.parameters[0].name, "layers");
  const element = { tag: "u-fake", className: "Fake", module: "map-list.js", description: "x" };
  const fake = (members) => ({
    catalog: {
      foundations: [],
      components: [],
      patterns: [{ id: "x", customElements: [{ ...element, members }] }],
    },
    files: new Map([["map-list.js", Buffer.from("")]]),
  });
  assert.throws(() => customElementsManifest(fake([{ name: "x" }])), /needs kind/);
  const out = customElementsManifest(fake([{ kind: "field", name: "x", type: "string", description: "d" }]));
  assert.deepEqual(out.modules[0].declarations.at(-1).members, [
    { kind: "field", name: "x", type: { text: "string" }, description: "d" },
  ]);
});
