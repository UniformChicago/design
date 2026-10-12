// A Model Context Protocol server over stdio, with no dependencies.
//   runMcpServer({ stdin, stdout, stderr, root })  serves until stdin ends; resolves when it has.
// Framing: one JSON-RPC 2.0 message per line (newline-delimited). stdout carries protocol messages only;
// every diagnostic goes to stderr.
//
// Protocol: targets 2026-07-28, where each request carries its version in params._meta and the server
// answers `server/discover`. A client that still opens with `initialize` (2025-11-25 and 2025-06-18) is
// served under that revision for the life of the process.
import { mcpTools, createHandlers } from "./tools.mjs";
import { validate } from "./schema.mjs";

export const PROTOCOL_VERSION = "2026-07-28";
export const LEGACY_VERSIONS = Object.freeze(["2025-11-25", "2025-06-18"]);
export const SUPPORTED_VERSIONS = Object.freeze([PROTOCOL_VERSION, ...LEGACY_VERSIONS]);
// The result of server/discover and tools/list must say how long a client may reuse it. The tool list can
// change when the package is upgraded, so it is not cached: ttlMs is 0, and the scope is public because it
// does not depend on who asks.
const CACHE = Object.freeze({ ttlMs: 0, cacheScope: "public" });
export const MAX_MESSAGE_BYTES = 2 * 1024 * 1024;
const VERSION_KEY = "io.modelcontextprotocol/protocolVersion";
const CAPABILITIES_KEY = "io.modelcontextprotocol/clientCapabilities";
const SERVER_INFO_KEY = "io.modelcontextprotocol/serverInfo";
const PACKAGE_JSON = new URL("../package.json", import.meta.url);

const ERROR = Object.freeze({
  parse: -32700,
  request: -32600,
  method: -32601,
  params: -32602,
  internal: -32603,
  version: -32022,
});

export async function runMcpServer({ stdin, stdout, stderr = { write() {} }, root } = {}) {
  if (!stdin || !stdout) throw new TypeError("runMcpServer needs stdin and stdout");
  const { readFileSync } = await import("node:fs");
  const { version } = JSON.parse(readFileSync(PACKAGE_JSON, "utf8"));
  const serverInfo = { name: "uniform-design", title: "Uniform Design", version };
  const log = (text) => stderr.write(`[uniform-design mcp] ${text}\n`);
  const handlers = createHandlers({ root, log });
  const instructions =
    "Read-only access to the Uniform Design catalog. Call list_design, then get_component or get_recipe, and use the markup as given. Take every color from a --u-* token. Check the result with validate_markup or doctor. Use generate_theme for a custom brand.";
  let legacy = null; // the negotiated legacy version, once a client opens with initialize

  const send = (message) => stdout.write(`${JSON.stringify(message)}\n`);
  const fail = (id, code, message, data) =>
    send({ jsonrpc: "2.0", id, error: { code, message, ...(data === undefined ? {} : { data }) } });
  const succeed = (id, result) =>
    send({
      jsonrpc: "2.0",
      id,
      result: legacy
        ? result
        : { resultType: "complete", ...result, _meta: { ...result._meta, [SERVER_INFO_KEY]: serverInfo } },
    });

  const toolList = () =>
    mcpTools.map(({ name, title, description, inputSchema, annotations }) => ({
      name,
      title,
      description,
      inputSchema,
      annotations,
    }));

  async function callTool(params) {
    const { name, arguments: args = {} } = params ?? {};
    if (typeof name !== "string" || !handlers.has(name))
      throw Object.assign(new Error(`Unknown tool: ${name}`), { code: ERROR.params });
    if (!args || typeof args !== "object" || Array.isArray(args))
      throw Object.assign(new Error("arguments must be an object"), { code: ERROR.params });
    const tool = mcpTools.find((t) => t.name === name);
    const problems = validate(tool.inputSchema, args);
    const fault = (text) => ({ content: [{ type: "text", text }], isError: true });
    if (problems.length) return fault(`Invalid input for ${name}:\n${problems.slice(0, 10).join("\n")}`);
    try {
      const value = await handlers.call(name, args);
      const text = JSON.stringify(value);
      return {
        content: [{ type: "text", text }],
        ...(value && typeof value === "object" && !Array.isArray(value) ? { structuredContent: value } : {}),
        isError: false,
      };
    } catch (error) {
      log(`${name} failed: ${error?.message}`);
      return fault(String(error?.message ?? error));
    }
  }

  // Modern requests state their version and capabilities every time; a legacy session set them at initialize.
  function checkMeta(params) {
    if (legacy) return null;
    const meta = params?._meta;
    if (
      !meta ||
      typeof meta[VERSION_KEY] !== "string" ||
      !meta[CAPABILITIES_KEY] ||
      typeof meta[CAPABILITIES_KEY] !== "object"
    )
      return [ERROR.params, `Missing request metadata: _meta needs ${VERSION_KEY} and ${CAPABILITIES_KEY}`];
    if (!SUPPORTED_VERSIONS.includes(meta[VERSION_KEY]))
      return [
        ERROR.version,
        "Unsupported protocol version",
        { supported: [...SUPPORTED_VERSIONS], requested: meta[VERSION_KEY] },
      ];
    return null;
  }

  async function handle(message) {
    if (!message || typeof message !== "object" || Array.isArray(message) || message.jsonrpc !== "2.0")
      return fail(
        message?.id ?? null,
        ERROR.request,
        "Invalid request: expected one JSON-RPC 2.0 message per line",
      );
    const { id, method, params } = message;
    const isRequest = id !== undefined;
    if (typeof method !== "string") {
      // A response from the client: this server never sends requests, so there is nothing to match.
      if (isRequest && ("result" in message || "error" in message)) return;
      return fail(id ?? null, ERROR.request, "Invalid request: method must be a string");
    }
    if (!isRequest) return; // notifications (initialized, cancelled, ...) need no reply
    if (typeof id !== "string" && typeof id !== "number")
      return fail(null, ERROR.request, "Invalid request: id must be a string or a number");
    if (params !== undefined && (params === null || typeof params !== "object" || Array.isArray(params)))
      return fail(id, ERROR.params, "params must be an object");
    try {
      switch (method) {
        case "initialize": {
          const asked = params?.protocolVersion;
          if (typeof asked !== "string") return fail(id, ERROR.params, "initialize needs a protocolVersion");
          legacy = LEGACY_VERSIONS.includes(asked) ? asked : LEGACY_VERSIONS[0];
          return succeed(id, {
            protocolVersion: legacy,
            capabilities: { tools: { listChanged: false } },
            serverInfo,
            instructions,
          });
        }
        case "ping":
          return succeed(id, {});
        case "server/discover": {
          const problem = checkMeta(params);
          if (problem) return fail(id, ...problem);
          return succeed(id, {
            supportedVersions: [...SUPPORTED_VERSIONS],
            ...CACHE,
            capabilities: { tools: {} },
            instructions,
          });
        }
        case "tools/list": {
          const problem = checkMeta(params);
          if (problem) return fail(id, ...problem);
          return succeed(id, { tools: toolList(), ...CACHE });
        }
        case "tools/call": {
          const problem = checkMeta(params);
          if (problem) return fail(id, ...problem);
          return succeed(id, await callTool(params));
        }
        default:
          return fail(id, ERROR.method, `Method not found: ${method}`);
      }
    } catch (error) {
      if (error?.code === ERROR.params) return fail(id, ERROR.params, error.message);
      log(`internal error: ${error?.stack ?? error}`);
      return fail(id, ERROR.internal, "Internal error");
    }
  }

  async function line(text) {
    if (!text.trim()) return;
    let message;
    try {
      message = JSON.parse(text);
    } catch {
      return fail(null, ERROR.parse, "Parse error: each line must be one JSON value");
    }
    await handle(message);
  }

  stdin.setEncoding?.("utf8");
  let buffer = "";
  let skipping = false; // inside an oversized line, discarding up to its newline
  let chain = Promise.resolve();
  const queue = (text) => {
    chain = chain.then(() => line(text)).catch((error) => log(`unhandled: ${error?.stack ?? error}`));
  };
  const tooLarge = () =>
    fail(null, ERROR.request, `Message too large: the limit is ${MAX_MESSAGE_BYTES} bytes`);
  stdin.on("data", (chunk) => {
    buffer += chunk;
    for (let at = buffer.indexOf("\n"); at >= 0; at = buffer.indexOf("\n")) {
      const text = buffer.slice(0, at);
      buffer = buffer.slice(at + 1);
      if (skipping) skipping = false;
      else if (Buffer.byteLength(text) > MAX_MESSAGE_BYTES) tooLarge();
      else queue(text);
    }
    if (!skipping && buffer.length > MAX_MESSAGE_BYTES) {
      tooLarge();
      skipping = true;
    }
    if (skipping) buffer = "";
  });
  await new Promise((done) => {
    stdin.on("end", done);
    stdin.on("close", done);
    stdin.on("error", (error) => {
      log(`stdin error: ${error?.message}`);
      done();
    });
  });
  if (buffer.trim() && !skipping) queue(buffer);
  await chain;
}
