import { lintDesign } from "./lint.mjs";
// Pure, read-only API shared by local CLI and browser WebMCP adapter.
// designTools is the single definition of every tool's name, title, description and JSON Schema input;
// the WebMCP adapter, the generated dist/agent-tools.json and the tests all read it.
const idSchema = { type: "object", properties: { id: { type: "string", minLength: 1 } }, required: ["id"] };
const detailSchema = {
  ...idSchema,
  properties: { ...idSchema.properties, detail: { type: "string", enum: ["summary", "full"] } },
};
const withoutMarkup = (value) => {
  if (Array.isArray(value)) return value.map(withoutMarkup);
  if (value && typeof value === "object")
    return Object.fromEntries(
      Object.entries(value)
        .filter(([key]) => key !== "markup")
        .map(([key, item]) => [key, withoutMarkup(item)]),
    );
  return value;
};
const noInput = { type: "object", properties: {} };
export const designTools = Object.freeze(
  [
    {
      name: "list_design",
      title: "List design entries",
      description:
        "List component and pattern ids, titles, maturity and when to use each, optionally filtered by a text query.",
      inputSchema: {
        type: "object",
        properties: {
          query: { type: "string", maxLength: 500 },
          offset: { type: "integer", minimum: 0 },
          limit: { type: "integer", minimum: 1, maximum: 50 },
        },
      },
    },
    {
      name: "get_component",
      title: "Get a component contract",
      description:
        "Return one component contract: states, requirements and limitations. Markup is omitted unless detail is full.",
      inputSchema: detailSchema,
    },
    {
      name: "get_pattern",
      title: "Get a pattern contract",
      description:
        "Return one pattern contract with its components and states. Markup is omitted unless detail is full.",
      inputSchema: detailSchema,
    },
    {
      name: "get_recipe",
      title: "Get a pattern recipe",
      description: "Return a pattern with its components, integration dependencies, rules and verification.",
      inputSchema: idSchema,
    },
    {
      name: "validate_markup",
      title: "Validate markup",
      description: "Run bounded static checks on an HTML string against the catalog.",
      inputSchema: {
        type: "object",
        properties: { source: { type: "string", maxLength: 200000 } },
        required: ["source"],
      },
    },
    {
      name: "get_tokens",
      title: "Get design tokens",
      description: "Return the design tokens: colors for every theme, type, space, radius and motion.",
      inputSchema: noInput,
    },
    {
      name: "get_usage_rules",
      title: "Get usage rules",
      description: "Return the usage rules and the verification statement.",
      inputSchema: noInput,
    },
  ].map((tool) =>
    Object.freeze({ ...tool, inputSchema: { ...tool.inputSchema, additionalProperties: false } }),
  ),
);
export function createDesignApi(catalog) {
  const copy = (value) => JSON.parse(JSON.stringify(value));
  function get(kind, id) {
    if (typeof id !== "string") throw new TypeError("id must be a string");
    const item = catalog[kind].find((x) => x.id === id);
    if (!item) throw new Error(`Unknown ${kind} id: ${id}. Use list_design first.`);
    return copy(item);
  }
  return Object.freeze({
    list_design: ({ query = "", offset = 0, limit = 20 } = {}) => {
      if (typeof query !== "string" || query.length > 500)
        throw new TypeError("query must be at most 500 characters");
      if (!Number.isInteger(offset) || offset < 0 || !Number.isInteger(limit) || limit < 1 || limit > 50)
        throw new TypeError("offset must be nonnegative and limit must be 1–50");
      const matches = [
        ...catalog.components.map((item) => ({ ...item, kind: "components" })),
        ...catalog.patterns.map((item) => ({ ...item, kind: "patterns" })),
      ].filter((x) => `${x.id} ${x.title} ${x.purpose}`.toLowerCase().includes(query.toLowerCase()));
      const page = matches.slice(offset, offset + limit);
      return {
        version: catalog.version,
        total: matches.length,
        nextOffset: offset + limit < matches.length ? offset + limit : null,
        components: page
          .filter((x) => x.kind === "components")
          .filter((x) => `${x.id} ${x.title} ${x.purpose}`.toLowerCase().includes(query.toLowerCase()))
          .map(({ id, title, maturity, useWhen }) => ({ id, title, maturity, ...(useWhen && { useWhen }) })),
        patterns: page
          .filter((x) => x.kind === "patterns")
          .filter((x) => `${x.id} ${x.title} ${x.purpose}`.toLowerCase().includes(query.toLowerCase()))
          .map(({ id, title, maturity, useWhen }) => ({ id, title, maturity, ...(useWhen && { useWhen }) })),
      };
    },
    get_component: ({ id, detail = "summary" }) => {
      if (!["summary", "full"].includes(detail)) throw new TypeError("Unknown detail");
      const entry = get("components", id);
      return detail === "full" ? entry : withoutMarkup(entry);
    },
    get_pattern: ({ id, detail = "summary" }) => {
      if (!["summary", "full"].includes(detail)) throw new TypeError("Unknown detail");
      const entry = get("patterns", id);
      return detail === "full" ? entry : withoutMarkup(entry);
    },
    get_recipe: ({ id }) => {
      const pattern = get("patterns", id);
      return {
        version: catalog.version,
        pattern,
        components: pattern.components.map((id) => get("components", id)),
        integration: pattern.integration || { dependencies: pattern.dependencies },
        rules: copy(catalog.rules),
        verification: copy(catalog.verification),
      };
    },
    validate_markup: ({ source }) => {
      if (typeof source !== "string" || source.length > 200000)
        throw new TypeError("source must be a string of at most 200000 characters");
      return {
        findings: lintDesign(source, catalog),
        scope: "Bounded static checks only; run browser and accessibility checks separately.",
      };
    },
    get_tokens: () => copy(catalog.tokens),
    get_usage_rules: () => ({
      version: catalog.version,
      rules: copy(catalog.rules),
      verification: copy(catalog.verification),
    }),
  });
}
export async function registerDesignTools(context, catalog) {
  if (!context || typeof context.registerTool !== "function") return { supported: false, registered: [] };
  const api = createDesignApi(catalog),
    registered = [];
  const controller = new AbortController();
  const dispose = () => {
    controller.abort();
    // Early previews unregistered by name instead of by signal.
    if (typeof context.unregisterTool === "function")
      for (const name of registered) {
        try {
          context.unregisterTool(name);
        } catch {
          // Already unregistered.
        }
      }
  };
  try {
    for (const { name, title, description, inputSchema } of designTools) {
      // The current draft: execute(input, { signal }) returns the result itself, and the registration
      // signal unregisters the tool.
      await context.registerTool(
        {
          name,
          title,
          description: `${description} Read-only; version ${catalog.version}.`,
          inputSchema,
          annotations: { readOnlyHint: true },
          execute: async (args = {}) => api[name](args),
        },
        { signal: controller.signal },
      );
      registered.push(name);
    }
  } catch (error) {
    dispose();
    throw error;
  }
  return { supported: true, registered, dispose };
}
