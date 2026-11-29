import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

// A size container (container-type: inline-size) has no intrinsic width. Inside a shrink-to-fit parent
// (a flex row, a centred frame) it collapses to zero and its narrow layout shows on a wide page, so every
// component that declares one also claims the line. Fixed overlays that set their own insets are exempt.
const EXEMPT = new Set([".u-toaster"]);

test("every size container declares its inline size", () => {
  const dir = new URL("../../components/src/", import.meta.url);
  const missing = [];
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".css"))) {
    const css = readFileSync(new URL(file, dir), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    for (const [, selector, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const name = selector.trim();
      if (!/container-type:\s*inline-size/.test(body) || EXEMPT.has(name)) continue;
      if (!/(^|[;\s])(inline-size|width|flex)\s*:/.test(body)) missing.push(`${file}: ${name}`);
    }
  }
  assert.deepEqual(missing, []);
});
