import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";

// One busy spinner and one busy pulse. Every component that waits points at the rules in base.css; no other
// source declares an infinite animation of its own for a loading state, or a second spin or pulse keyframe.
const dir = new URL("../../components/src/", import.meta.url);
const sources = readdirSync(dir)
  .filter((f) => f.endsWith(".css"))
  .map((f) => [f, readFileSync(new URL(f, dir), "utf8")]);

test("the spin and pulse keyframes are defined once, in base.css", () => {
  const found = [];
  for (const [file, text] of sources)
    for (const m of text.matchAll(/@keyframes\s+([\w-]+)/g))
      if (/spin|pulse/.test(m[1])) found.push(`${file}:${m[1]}`);
  assert.deepEqual(found.sort(), ["base.css:u-busy-pulse", "base.css:u-busy-spin"]);
});

// map-state.css pulses its own loading skeleton; another task owns it and moves it onto u-busy-pulse.
// skeleton.css sweeps a highlight and progress.css travels a bar: different shapes from a spinner or a pulse.
const pending = new Set(["map-state.css", "progress.css", "skeleton.css"]);

test("no component runs an infinite animation of its own", () => {
  for (const [file, text] of sources) {
    if (file === "base.css" || pending.has(file)) continue;
    for (const m of text.matchAll(/animation:[^;]*\binfinite\b[^;]*;/g))
      assert.fail(`${file}: ${m[0]} (use the shared busy spinner or pulse in base.css)`);
  }
});

test("the busy pulse has one opacity range", () => {
  const base = readFileSync(new URL("base.css", dir), "utf8");
  const block = base.match(/@keyframes u-busy-pulse \{[\s\S]*?\n\}\n/)[0];
  assert.match(block, /opacity: 0\.4/);
  assert.match(block, /opacity: 1/);
});
