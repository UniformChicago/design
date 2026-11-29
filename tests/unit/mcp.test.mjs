import { test } from "node:test";
import assert from "node:assert/strict";
import { PassThrough } from "node:stream";
import { mkdtempSync, mkdirSync, writeFileSync, symlinkSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runMcpServer, PROTOCOL_VERSION, MAX_MESSAGE_BYTES } from "../../mcp/server.mjs";
import { mcpTools } from "../../mcp/tools.mjs";
import { designTools, createDesignApi } from "../../agent/api.mjs";
import { readFileSync } from "node:fs";

const root = new URL("../..", import.meta.url).pathname;
const catalog = JSON.parse(readFileSync(`${root}/dist/catalog.json`, "utf8"));
const META = {
  _meta: {
    "io.modelcontextprotocol/protocolVersion": PROTOCOL_VERSION,
    "io.modelcontextprotocol/clientInfo": { name: "test", version: "0" },
    "io.modelcontextprotocol/clientCapabilities": {},
  },
};

// Starts a server on in-memory streams. send() writes one line; finish() closes stdin and returns every
// message the server wrote to stdout, in order, plus what it wrote to stderr.
function start(options = {}) {
  const stdin = new PassThrough();
  const stdout = new PassThrough();
  const stderr = new PassThrough();
  let out = "";
  let err = "";
  stdout.on("data", (d) => (out += d));
  stderr.on("data", (d) => (err += d));
  const done = runMcpServer({ stdin, stdout, stderr, ...options });
  return {
    raw: (text) => stdin.write(text),
    send: (message) => stdin.write(`${JSON.stringify(message)}\n`),
    async finish() {
      stdin.end();
      await done;
      const lines = out.split("\n");
      assert.equal(lines.pop(), "", "stdout ends with a newline");
      // Every stdout line is one JSON-RPC message: nothing else may be written there.
      return { messages: lines.map((l) => JSON.parse(l)), stderr: err };
    },
  };
}
const request = (id, method, params) => ({ jsonrpc: "2.0", id, method, ...(params ? { params } : {}) });
const call = (id, name, args) => request(id, "tools/call", { name, arguments: args, ...META });
async function one(message, options) {
  const s = start(options);
  s.send(message);
  const { messages } = await s.finish();
  assert.equal(messages.length, 1);
  return messages[0];
}
const payload = (response) => JSON.parse(response.result.content[0].text);

test("server/discover reports the version, tools capability and server identity", async () => {
  const r = await one(request(1, "server/discover", META));
  assert.equal(r.id, 1);
  assert.equal(r.result.resultType, "complete");
  assert.deepEqual(r.result.supportedVersions, ["2026-07-28", "2025-11-25", "2025-06-18"]);
  assert.equal(r.result.ttlMs, 0);
  assert.equal(r.result.cacheScope, "public");
  assert.deepEqual(r.result.capabilities, { tools: {} });
  assert.equal(r.result._meta["io.modelcontextprotocol/serverInfo"].name, "uniform-design");
  assert.match(r.result.instructions, /list_design/);
});

test("the legacy initialize handshake is served for clients that still open with it", async () => {
  const s = start();
  s.send(
    request(1, "initialize", {
      protocolVersion: "2025-11-25",
      capabilities: {},
      clientInfo: { name: "t", version: "0" },
    }),
  );
  s.raw(`${JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" })}\n`);
  s.send(request(2, "tools/list"));
  s.send(request(3, "ping"));
  s.send(request(4, "initialize", { protocolVersion: "1999-01-01" }));
  const { messages } = await s.finish();
  assert.equal(messages.length, 4, "the notification gets no reply");
  assert.equal(messages[0].result.protocolVersion, "2025-11-25");
  assert.deepEqual(messages[0].result.capabilities, { tools: { listChanged: false } });
  assert.equal(messages[0].result.serverInfo.name, "uniform-design");
  assert.ok(!("resultType" in messages[0].result));
  assert.equal(messages[1].result.tools.length, mcpTools.length);
  assert.deepEqual(messages[2], { jsonrpc: "2.0", id: 3, result: {} });
  assert.equal(
    messages[3].result.protocolVersion,
    "2025-11-25",
    "an unknown version gets the newest legacy one",
  );
});

test("modern requests without metadata or with an unsupported version are rejected", async () => {
  const missing = await one(request(1, "tools/list"));
  assert.equal(missing.error.code, -32602);
  const wrong = await one(
    request(2, "tools/list", {
      _meta: { ...META._meta, "io.modelcontextprotocol/protocolVersion": "1900-01-01" },
    }),
  );
  assert.equal(wrong.error.code, -32022);
  assert.deepEqual(wrong.error.data, {
    supported: ["2026-07-28", "2025-11-25", "2025-06-18"],
    requested: "1900-01-01",
  });
});

test("ping works before any other message", async () => {
  const r = await one(request(9, "ping"));
  assert.equal(r.id, 9);
  assert.deepEqual(r.result.resultType, "complete");
});

test("tools/list is designTools plus generate_theme and doctor, read-only and closed-world", async () => {
  const r = await one(request(1, "tools/list", META));
  const tools = r.result.tools;
  assert.ok(
    Number.isInteger(r.result.ttlMs) && r.result.ttlMs >= 0,
    "tools/list says how long it may be reused",
  );
  assert.equal(r.result.cacheScope, "public");
  assert.deepEqual(
    tools.map((t) => t.name),
    [...designTools.map((t) => t.name), "generate_theme", "doctor"],
  );
  for (const design of designTools) {
    const listed = tools.find((t) => t.name === design.name);
    assert.deepEqual(listed.inputSchema, design.inputSchema, `${design.name} schema is the shared one`);
    assert.equal(listed.description, design.description);
  }
  for (const tool of tools) {
    assert.equal(tool.annotations.readOnlyHint, true, tool.name);
    assert.equal(tool.annotations.openWorldHint, false, tool.name);
    assert.equal(tool.inputSchema.type, "object");
    assert.equal(tool.inputSchema.additionalProperties, false, tool.name);
    assert.ok(tool.title && tool.description);
  }
});

test("the catalog tools return the pattern-language fields", async () => {
  const s = start();
  s.send(call(1, "list_design", { query: "card" }));
  s.send(call(2, "get_component", { id: "card" }));
  s.send(call(3, "get_pattern", { id: "map-list" }));
  s.send(call(4, "get_recipe", { id: "map-list" }));
  s.send(call(5, "get_component", { id: "tabs" }));
  const { messages } = await s.finish();
  const [list, card, mapList, recipe, tabs] = messages.map(payload);
  const listed = list.components.find((c) => c.id === "card");
  assert.equal(listed.useWhen, catalog.components.find((c) => c.id === "card").useWhen);
  for (const field of ["useWhen", "useInstead", "context", "forces", "relationships", "whenNotToUse"]) {
    assert.ok(card[field], `get_component card: ${field}`);
    assert.ok(mapList[field], `get_pattern map-list: ${field}`);
    assert.ok(recipe.pattern[field], `get_recipe map-list: ${field}`);
  }
  assert.ok(card.useInstead.every((a) => a.id && a.when));
  assert.ok(card.relationships.containedBy.includes("map-list"));
  // An entry still on the allowlist answers with what it has: a use-when and its alternatives.
  assert.ok(tabs.useWhen && Array.isArray(tabs.useInstead));
});

test("each catalog tool returns what the shared API returns", async () => {
  const api = createDesignApi(catalog);
  const s = start();
  s.send(call(1, "list_design", { query: "table" }));
  s.send(call(2, "get_component", { id: "select" }));
  s.send(call(3, "get_pattern", { id: "calculator" }));
  s.send(call(4, "get_recipe", { id: "calculator" }));
  s.send(call(5, "get_tokens", {}));
  s.send(call(6, "get_usage_rules", {}));
  s.send(call(7, "validate_markup", { source: '<div class="u-not-a-class" style="color:red">x</div>' }));
  const { messages } = await s.finish();
  const results = messages.map(payload);
  assert.deepEqual(results[0], api.list_design({ query: "table" }));
  assert.deepEqual(results[1], api.get_component({ id: "select" }));
  assert.deepEqual(results[2], api.get_pattern({ id: "calculator" }));
  assert.deepEqual(results[3], api.get_recipe({ id: "calculator" }));
  assert.deepEqual(results[4], api.get_tokens());
  assert.deepEqual(results[5], api.get_usage_rules());
  assert.ok(results[6].findings.some((f) => f.rule === "unknown-class"));
  for (const m of messages) {
    assert.equal(m.result.isError, false);
    assert.ok(!("ttlMs" in m.result) && !("cacheScope" in m.result), "tools/call results are not cacheable");
    assert.deepEqual(m.result.structuredContent, payload(m));
  }
});

test("a lookup that fails is a tool error the model can read, not a protocol error", async () => {
  const r = await one(call(1, "get_component", { id: "../../secrets" }));
  assert.equal(r.result.isError, true);
  assert.match(r.result.content[0].text, /Unknown components id/);
});

test("generate_theme returns css, a report summary and a share state", async () => {
  const r = await one(call(1, "generate_theme", { name: "harbor", colors: { primary: "#1b6a8a" } }));
  assert.equal(r.result.isError, false);
  const theme = payload(r);
  assert.equal(theme.name, "harbor");
  assert.match(theme.css, /data-u-brand="harbor"/);
  assert.equal(typeof theme.report.pass, "boolean");
  assert.ok(theme.report.pairsChecked > 0);
  assert.equal(typeof theme.report.chartColorVisionPass, "boolean");
  assert.match(theme.shareState, /^[\w.-]+$/);
  const { fromShareState } = await import("../../dist/theme.js");
  assert.equal(fromShareState(theme.shareState).name, "harbor");
});

test("generate_theme validates its input against the schema before running", async () => {
  const s = start();
  s.send(call(1, "generate_theme", { name: "Bad Name", colors: { primary: "#1b6a8a" } }));
  s.send(call(2, "generate_theme", { name: "ok", colors: { primary: "red" } }));
  s.send(call(3, "generate_theme", { name: "ok", colors: {} }));
  s.send(call(4, "generate_theme", { name: "ok", colors: { primary: "#1b6a8a" }, extra: true }));
  s.send(call(5, "generate_theme", { name: "neutral", colors: { primary: "#1b6a8a" } }));
  const { messages } = await s.finish();
  for (const m of messages) assert.equal(m.result.isError, true);
  assert.match(messages[0].result.content[0].text, /input\.name/);
  assert.match(messages[1].result.content[0].text, /input\.colors\.primary/);
  assert.match(messages[2].result.content[0].text, /primary: is required/);
  assert.match(messages[3].result.content[0].text, /extra: is not a known property/);
});

test("doctor scans the text it is given and reports file, line and rule", async () => {
  const files = [
    {
      path: "page.html",
      content: '<main class="u-nope u-table-detail" onclick="go()">\n<p style="color:#fff">x</p></main>',
    },
    { path: "app.js", content: "el.innerHTML = value;\nel.style.color = 'red';" },
    { path: "app.css", content: ".a { color: rgb(1 2 3); background: var(--u-color-surface); }" },
    { path: "clean.html", content: '<button class="u-button" type="button">Save</button>' },
  ];
  const r = await one(call(1, "doctor", { files }));
  const report = payload(r);
  assert.equal(report.summary.files, 4);
  const rules = (path) => report.files.find((f) => f.path === path).findings.map((f) => f.rule);
  assert.ok(rules("page.html").includes("unknown-class"));
  assert.ok(rules("page.html").includes("renamed"));
  assert.ok(rules("page.html").includes("inline-handler"));
  assert.ok(rules("page.html").includes("inline-style"));
  assert.ok(rules("app.js").includes("html-sink"));
  assert.ok(rules("app.js").includes("inline-style"));
  assert.ok(rules("app.css").includes("raw-color"));
  assert.deepEqual(rules("clean.html"), []);
  assert.ok(report.files[0].findings.every((f) => Number.isInteger(f.line) && f.rule && f.message));
});

test("doctor reads a path only inside the workspace root, and never through a link out of it", async () => {
  const base = mkdtempSync(join(tmpdir(), "uniform-mcp-"));
  try {
    const workspace = join(base, "workspace");
    const outside = join(base, "outside");
    mkdirSync(workspace);
    mkdirSync(outside);
    writeFileSync(join(workspace, "page.html"), '<div class="u-nope"></div>');
    writeFileSync(join(workspace, ".env"), "SECRET=1");
    writeFileSync(join(outside, "secret.html"), '<div class="u-secret-file"></div>');
    symlinkSync(join(outside, "secret.html"), join(workspace, "link.html"));
    symlinkSync(outside, join(workspace, "dir"));
    const s = start({ root: workspace });
    s.send(call(1, "doctor", { paths: ["page.html"] }));
    s.send(call(2, "doctor", { paths: ["../outside/secret.html"] }));
    s.send(call(3, "doctor", { paths: [join(outside, "secret.html")] }));
    s.send(call(4, "doctor", { paths: ["link.html"] }));
    s.send(call(5, "doctor", { paths: ["dir/secret.html"] }));
    s.send(call(6, "doctor", { paths: [".env"] }));
    s.send(call(7, "doctor", { paths: ["/etc/passwd"] }));
    s.send(call(8, "doctor", { paths: ["missing.html"] }));
    const { messages } = await s.finish();
    assert.equal(messages[0].result.isError, false);
    assert.equal(payload(messages[0]).files[0].findings[0].rule, "unknown-class");
    for (const m of messages.slice(1)) {
      assert.equal(m.result.isError, true, JSON.stringify(m));
      assert.doesNotMatch(m.result.content[0].text, /u-secret-file|SECRET|root:/);
    }
    assert.match(messages[1].result.content[0].text, /not found inside the workspace root/);
    assert.match(messages[2].result.content[0].text, /not found inside the workspace root/);
    assert.match(messages[3].result.content[0].text, /not found inside the workspace root/);
    assert.match(messages[4].result.content[0].text, /not found inside the workspace root/);
    const reason = (m, path) => m.result.content[0].text.replace(path, "<path>");
    const missing = reason(messages[7], "missing.html");
    assert.equal(missing, "<path>: not found inside the workspace root");
    for (const [i, path] of [
      [1, "../outside/secret.html"],
      [2, join(outside, "secret.html")],
      [3, "link.html"],
      [4, "dir/secret.html"],
    ])
      assert.equal(
        reason(messages[i], path),
        missing,
        "a missing file and one outside the root look the same",
      );
    assert.match(messages[5].result.content[0].text, /only web source and text files/);
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});

test("doctor reads no paths at all when the server was started without a root", async () => {
  const r = await one(call(1, "doctor", { paths: ["package.json", "page.html"] }));
  assert.equal(r.result.isError, true);
  assert.match(r.result.content[0].text, /no workspace root/);
});

test("doctor caps the number of files, the size of each and the total", async () => {
  const s = start();
  s.send(
    call(1, "doctor", { files: Array.from({ length: 51 }, (_, i) => ({ path: `${i}.css`, content: "" })) }),
  );
  s.send(call(2, "doctor", { files: [{ path: "big.css", content: "a".repeat(200001) }] }));
  s.send(
    call(3, "doctor", {
      files: Array.from({ length: 6 }, (_, i) => ({ path: `${i}.css`, content: "a".repeat(190000) })),
    }),
  );
  s.send(call(4, "doctor", {}));
  const { messages } = await s.finish();
  for (const m of messages) assert.equal(m.result.isError, true);
  assert.match(messages[0].result.content[0].text, /at most 50 items/);
  assert.match(messages[1].result.content[0].text, /at most 200000 characters/);
  assert.match(messages[2].result.content[0].text, /Too much to check/);
  assert.match(messages[3].result.content[0].text, /Pass files/);
});

test("inputs over a schema limit are refused with the limit named", async () => {
  const r = await one(call(1, "validate_markup", { source: "x".repeat(200001) }));
  assert.equal(r.result.isError, true);
  assert.match(r.result.content[0].text, /at most 200000 characters/);
  const q = await one(call(2, "list_design", { query: "x".repeat(501) }));
  assert.equal(q.result.isError, true);
});

test("a line over the message limit is refused, then the server keeps serving", async () => {
  const s = start();
  s.raw(`${"x".repeat(MAX_MESSAGE_BYTES + 10)}\n`);
  s.raw("y".repeat(MAX_MESSAGE_BYTES / 2));
  s.raw("y".repeat(MAX_MESSAGE_BYTES / 2 + 1));
  s.raw("more\n");
  s.send(request(5, "ping"));
  const { messages } = await s.finish();
  assert.equal(messages.length, 3);
  assert.equal(messages[0].error.code, -32600);
  assert.equal(messages[0].id, null);
  assert.equal(messages[1].error.code, -32600);
  assert.equal(messages[2].id, 5);
});

test("malformed JSON gets a parse error and the next message is still served", async () => {
  const s = start();
  s.raw("{not json\n");
  s.raw("\n");
  s.send(request(1, "ping"));
  s.raw('[{"jsonrpc":"2.0","id":2,"method":"ping"}]\n');
  s.raw('{"jsonrpc":"1.0","id":3,"method":"ping"}\n');
  s.raw('{"jsonrpc":"2.0","id":{"a":1},"method":"ping"}\n');
  const { messages } = await s.finish();
  assert.equal(messages[0].error.code, -32700);
  assert.equal(messages[0].id, null);
  assert.equal(messages[1].id, 1);
  assert.equal(messages[2].error.code, -32600, "batches are not part of the protocol");
  assert.equal(messages[3].error.code, -32600);
  assert.equal(messages[4].error.code, -32600);
});

test("a message split across chunks, with multi-byte text, is reassembled", async () => {
  const s = start();
  const bytes = Buffer.from(`${JSON.stringify(call(1, "validate_markup", { source: "<p>café ☃</p>" }))}\n`);
  s.raw(bytes.subarray(0, 60));
  const cut = bytes.indexOf(0xc3) + 1;
  s.raw(bytes.subarray(60, cut));
  s.raw(bytes.subarray(cut));
  const { messages } = await s.finish();
  assert.equal(messages.length, 1);
  assert.equal(messages[0].result.isError, false);
});

test("unknown methods and tools are protocol errors; unknown notifications are ignored", async () => {
  const s = start();
  s.send(request(1, "resources/list", META));
  s.send(request(2, "tools/call", { name: "no_such_tool", arguments: {}, ...META }));
  s.send(request(3, "tools/call", { name: "doctor", arguments: [], ...META }));
  s.send({ jsonrpc: "2.0", method: "notifications/unknown" });
  s.send(request(4, "tools/call", { arguments: {}, ...META }));
  const { messages } = await s.finish();
  assert.equal(messages.length, 4);
  assert.equal(messages[0].error.code, -32601);
  assert.equal(messages[1].error.code, -32602);
  assert.match(messages[1].error.message, /Unknown tool/);
  assert.equal(messages[2].error.code, -32602);
  assert.equal(messages[3].error.code, -32602);
});

test("responses carry the request id, and ids may be strings", async () => {
  const r = await one(request("abc", "tools/list", META));
  assert.equal(r.id, "abc");
  assert.equal(r.jsonrpc, "2.0");
});

test("stdout carries protocol messages only; diagnostics go to stderr", async () => {
  const s = start();
  s.send(call(1, "get_component", { id: "select" }));
  s.send(call(2, "get_component", { id: "nope" }));
  const { messages, stderr } = await s.finish();
  assert.ok(messages.every((m) => m.jsonrpc === "2.0"));
  assert.match(stderr, /\[uniform-design mcp\] tools\/call get_component/);
});

test("the stdio entry point answers on process streams and exits when stdin closes", async () => {
  const { spawn } = await import("node:child_process");
  const child = spawn(process.execPath, [`${root}/mcp/stdio.mjs`], { stdio: ["pipe", "pipe", "pipe"] });
  let out = "";
  child.stdout.on("data", (d) => (out += d));
  child.stdin.write(`${JSON.stringify(request(1, "server/discover", META))}\n`);
  child.stdin.end();
  const code = await new Promise((resolve) => child.on("close", resolve));
  assert.equal(code, 0);
  assert.equal(JSON.parse(out).result.supportedVersions[0], PROTOCOL_VERSION);
});
