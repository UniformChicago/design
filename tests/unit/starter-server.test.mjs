import assert from "node:assert/strict";
import { cpSync, mkdirSync, mkdtempSync, symlinkSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";

// The starter resolves @uniformchicago/design from node_modules, so it runs from a copy that links this package.
const repo = new URL("../../", import.meta.url).pathname;
const copy = mkdtempSync(join(tmpdir(), "uniform-starter-server-"));
cpSync(join(repo, "starter/server"), join(copy, "server"), { recursive: true });
mkdirSync(join(copy, "node_modules/@uniformchicago"), { recursive: true });
symlinkSync(repo, join(copy, "node_modules/@uniformchicago/design"));
const { createApp } = await import(pathToFileURL(join(copy, "server/app.mjs")).href);

// Review regression: a request path that starts with // is a path on the dev server, never another host.
test("the dev proxy keeps //host/path on its own origin", async (t) => {
  const seen = [];
  const upstream = createServer((req, res) => {
    seen.push({ host: req.headers.host, url: req.url });
    res.end("ok");
  });
  await new Promise((done) => upstream.listen(0, "127.0.0.1", done));
  t.after(() => upstream.close());
  const devOrigin = `http://127.0.0.1:${upstream.address().port}`;
  const app = createApp({ devOrigin, databasePath: ":memory:" });
  t.after(() => app.close());
  const response = await app.handle(new Request("http://127.0.0.1:4320//example.test/private?x=1"));
  assert.equal(response.status, 200);
  assert.deepEqual(seen, [
    { host: `127.0.0.1:${upstream.address().port}`, url: "//example.test/private?x=1" },
  ]);
});
