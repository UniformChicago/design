// The MCP tool list and its handlers. The catalog tools come from agent/api.mjs (designTools and
// createDesignApi), the same definitions WebMCP registers, so there is one source for their names, descriptions
// and JSON Schemas. generate_theme and doctor are added here. Every tool is read-only and closed-world.
import { readFileSync, realpathSync, statSync } from "node:fs";
import { resolve, sep } from "node:path";
import { designTools, createDesignApi } from "./source.mjs";
import { doctor, DOCTOR_LIMITS } from "./doctor.mjs";

const PACKAGE = new URL("..", import.meta.url);
const hex = { type: "string", pattern: "^#[0-9a-fA-F]{6}$" };
const oklch = {
  type: "array",
  minItems: 3,
  maxItems: 3,
  items: { type: "number", minimum: 0, maximum: 360 },
};
const keyColor = {
  anyOf: [hex, oklch],
  description: '"#rrggbb", or OKLCH [lightness 0-1, chroma 0-0.5, hue 0-360].',
};
const READABLE =
  /\.(?:html?|css|pcss|scss|less|m?js|cjs|jsx|tsx?|vue|svelte|astro|njk|erb|php|liquid|hbs|md|mdx)$/i;

export const extraTools = Object.freeze(
  [
    {
      name: "generate_theme",
      title: "Generate a brand theme",
      description:
        "Solve a brand from one to four key colors with the kit's theme function. Returns the brand stylesheet (link it after design.css and set data-u-brand), a contrast and color-vision report summary, and a share state for the web theme builder.",
      inputSchema: {
        type: "object",
        properties: {
          name: { type: "string", pattern: "^[a-z][a-z0-9-]{0,31}$" },
          colors: {
            type: "object",
            properties: { primary: keyColor, secondary: keyColor, tertiary: keyColor, neutral: keyColor },
            required: ["primary"],
            additionalProperties: false,
          },
          material: { type: "string", enum: ["frosted", "glass", "solid"] },
        },
        required: ["name", "colors"],
      },
    },
    {
      name: "doctor",
      title: "Check files against the kit",
      description:
        "Static scan of file contents for the kit's rules: unknown u-* classes and tokens, renamed names, literal colors, inline styles and handlers, HTML sinks and state classes. Pass the text in files; paths are read only when they resolve inside the workspace root the server was started with, and only for web source and text extensions.",
      inputSchema: {
        type: "object",
        properties: {
          files: {
            type: "array",
            maxItems: DOCTOR_LIMITS.files,
            items: {
              type: "object",
              properties: {
                path: { type: "string", minLength: 1, maxLength: 260 },
                content: { type: "string", maxLength: DOCTOR_LIMITS.fileChars },
              },
              required: ["path", "content"],
              additionalProperties: false,
            },
          },
          paths: {
            type: "array",
            maxItems: DOCTOR_LIMITS.files,
            items: { type: "string", minLength: 1, maxLength: 260 },
          },
        },
      },
    },
  ].map((tool) =>
    Object.freeze({ ...tool, inputSchema: { ...tool.inputSchema, additionalProperties: false } }),
  ),
);

export const ANNOTATIONS = Object.freeze({
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
});

export const mcpTools = Object.freeze(
  [...designTools, ...extraTools].map((tool) => Object.freeze({ ...tool, annotations: ANNOTATIONS })),
);

// One message for a path that is missing and for one that is outside the root, so the answer does not reveal
// whether a file exists elsewhere on the machine.
const NOT_FOUND = (path) => `${path}: not found inside the workspace root`;
// Resolves a path the caller named, inside the workspace root only. Returns the file's text.
function readInsideRoot(root, path) {
  if (!root) throw new Error(`${path}: no workspace root was given; pass the text in files instead`);
  if (path.includes("\0")) throw new Error(`${path}: not a valid path`);
  if (!READABLE.test(path)) throw new Error(`${path}: only web source and text files can be read`);
  const base = realpathSync(resolve(root));
  const target = resolve(base, path);
  const inside = (p) => p === base || p.startsWith(base + sep);
  if (!inside(target)) throw new Error(NOT_FOUND(path));
  let real;
  try {
    real = realpathSync(target);
  } catch {
    throw new Error(NOT_FOUND(path));
  }
  if (!inside(real)) throw new Error(NOT_FOUND(path));
  const info = statSync(real);
  if (!info.isFile()) throw new Error(`${path}: not a file`);
  if (info.size > DOCTOR_LIMITS.fileChars * 4) throw new Error(`${path}: too large`);
  return readFileSync(real, "utf8");
}

export function createHandlers({ root, log = () => {} } = {}) {
  let catalog, api, renames, theme;
  const load = () => {
    if (!catalog) {
      catalog = JSON.parse(readFileSync(new URL("dist/catalog.json", PACKAGE), "utf8"));
      api = createDesignApi(catalog);
    }
    return api;
  };
  const handlers = {
    generate_theme: async (input) => {
      theme ??= await import(new URL("dist/theme.js", PACKAGE).href);
      const created = theme.createTheme({
        name: input.name,
        colors: input.colors,
        ...(input.material ? { material: input.material } : {}),
      });
      const { report } = created;
      const failing = report.pairs.filter((p) => !p.pass);
      return {
        name: created.brand.name,
        css: created.css,
        usage: `Link the stylesheet after design.css and set data-u-brand="${created.brand.name}" on an element.`,
        report: {
          pass: report.pass,
          pairsChecked: report.pairs.length,
          failingPairs: failing.slice(0, 20),
          failingPairCount: failing.length,
          chartColorVisionPass: report.cvd.pass,
          rolesMoved: report.moved.length,
        },
        shareState: theme.shareState({
          name: input.name,
          colors: input.colors,
          material: input.material ?? "frosted",
        }),
      };
    },
    doctor: (input) => {
      load();
      renames ??= JSON.parse(readFileSync(new URL("dist/renames.json", PACKAGE), "utf8"));
      const files = [...(input.files ?? [])];
      for (const path of input.paths ?? []) files.push({ path, content: readInsideRoot(root, path) });
      if (!files.length) throw new TypeError("Pass files (path and content) or paths to check");
      const total = files.reduce((n, f) => n + f.content.length, 0);
      if (files.length > DOCTOR_LIMITS.files || total > DOCTOR_LIMITS.totalChars)
        throw new TypeError(
          `Too much to check at once: at most ${DOCTOR_LIMITS.files} files and ${DOCTOR_LIMITS.totalChars} characters`,
        );
      return doctor(files, catalog, renames);
    },
  };
  return {
    has: (name) => mcpTools.some((tool) => tool.name === name),
    call: async (name, input) => {
      load();
      log(`tools/call ${name}`);
      return handlers[name] ? handlers[name](input) : api[name](input);
    },
  };
}
