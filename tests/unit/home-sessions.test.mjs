import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { runInNewContext } from "node:vm";
const root = new URL("../../", import.meta.url);
const source = readFileSync(new URL("site/home.js", root), "utf8");
const declaration = source.slice(source.indexOf("export const SESSIONS"), source.indexOf("const root ="));
const sessions = runInNewContext(declaration.replace("export ", "") + "; SESSIONS");
const catalog = JSON.parse(readFileSync(new URL("dist/catalog.json", root), "utf8"));
test("all five terminal sessions reference distinct existing kit artifacts and catalog contracts", () => {
  assert.equal(sessions.length, 5);
  assert.equal(new Set(sessions.map((session) => session.url)).size, 5);
  for (const session of sessions) {
    assert.ok(
      [...catalog.components, ...catalog.patterns].some((entry) => entry.id === session.pattern),
      session.pattern,
    );
    assert.ok(!session.url.startsWith("/") && !session.url.includes(".."));
    const path = session.url.endsWith("/") ? session.url + "index.html" : session.url;
    assert.ok(existsSync(new URL(`_site/${path}`, root)), path);
    assert.match(session.provenance, /simulated/);
    assert.ok(session.brief.length > 100);
  }
  assert.match(sessions[0].provenance, /recorded intake run/);
  for (const session of sessions.slice(1)) assert.match(session.provenance, /Illustrative terminal session/);
});
