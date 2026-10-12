// The shared read-only API and linter. In a checkout they come from agent/; in the published package, which
// ships dist/ and not agent/, they come from dist/agent-api.mjs and dist/lint.mjs, which the build copies byte
// for byte from the same files. Either way there is one definition of the tools and their schemas.
import { existsSync } from "node:fs";

const checkout = existsSync(new URL("../agent/api.mjs", import.meta.url));
const api = await import(checkout ? "../agent/api.mjs" : "../dist/agent-api.mjs");
const lint = await import(checkout ? "../agent/lint.mjs" : "../dist/lint.mjs");

export const { designTools, createDesignApi } = api;
export const { lintDesign } = lint;
