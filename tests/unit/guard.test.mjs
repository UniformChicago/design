import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import vm from "node:vm";
import { guardBlock } from "../../build/behaviors.mjs";
import { behaviorSource } from "../support/behaviors.mjs";

// The guard is one block of source (interactions/guard.js) that the build places into every behavior file,
// so each works on its own. These tests hold every built file to that one block and exercise the block.
const ROOT = new URL("../../", import.meta.url);
const FILES = ["interactions", "context-menu", "calculator", "map-list", "map", "maplibre"];
const read = (path) => readFileSync(new URL(path, ROOT), "utf8");
const source = (name) => read(`interactions/${name === "interactions" ? "core" : name}.js`);
const GUARD = guardBlock(ROOT.pathname);
const count = (text, part) => text.split(part).length - 1;

test("every built behavior file carries the one source block, once, where its source asks for it", () => {
  assert.match(GUARD, /^\/\/ guard:begin[^]*\/\/ guard:end\n$/);
  const placed = GUARD.replace(/^(?=.)/gm, "  ");
  for (const name of FILES) {
    assert.equal(
      count(source(name), "  // guard:inject\n"),
      1,
      `interactions/${name}: one guard:inject line`,
    );
    assert.equal(count(behaviorSource(name), placed), 1, `built ${name}.js`);
    assert.equal(count(read(`dist/${name}.js`), placed), 1, `dist/${name}.js`);
  }
});

test("no source keeps a copy of the guard; behavior parts and files without handlers carry none", () => {
  const parts = readdirSync(new URL("interactions/parts/", ROOT)).map((f) => `parts/${f.slice(0, -3)}`);
  for (const name of [...FILES, ...parts]) assert.ok(!source(name).includes("guard:begin"), name);
  for (const name of ["strings", "format", "charts", "debug", ...parts]) {
    assert.ok(!source(name).includes("guard:"), name);
    if (!name.startsWith("parts/")) assert.ok(!read(`dist/${name}.js`).includes("guard:begin"), name);
  }
});

// Runs the block in a bare context. `import(` becomes load() so the loader's decision can be observed.
function make({ document, location = { search: "" } } = {}) {
  const calls = { errors: [], loads: [] };
  const context = vm.createContext({
    document,
    location,
    URL,
    Set,
    console: { error: (...args) => calls.errors.push(args) },
    load: (url) => {
      calls.loads.push(String(url));
      return Promise.resolve();
    },
  });
  const code = GUARD.replace("import(", "load(");
  const guard = vm.runInContext(`${code}\nguard`, context);
  return { guard, calls, context };
}
const errorsOf = (context) => vm.runInContext("globalThis.UniformErrors", context);

test("a wrapped function passes arguments, this and the result through untouched", () => {
  const { guard, calls } = make();
  const subject = { value: 3 };
  const wrapped = guard("x", function (a, b) {
    return this.value + a + b;
  });
  assert.equal(wrapped.call(subject, 4, 5), 12);
  assert.deepEqual(calls.errors, []);
});

test("a throw is reported once with the component name, recorded, undone and swallowed", () => {
  const { guard, calls, context } = make();
  const undone = [];
  const boom = new Error("boom");
  const wrapped = guard(
    "stepper",
    () => {
      throw boom;
    },
    (...args) => undone.push(args),
  );
  assert.equal(wrapped("a", "b"), undefined);
  wrapped("c");
  assert.equal(calls.errors.length, 1, "reported once");
  assert.equal(calls.errors[0][0], "Uniform: stepper failed");
  assert.equal(calls.errors[0][1], boom);
  assert.deepEqual(undone, [["a", "b"], ["c"]], "undo runs every time, with the arguments");
  const recorded = errorsOf(context);
  assert.equal(recorded.length, 1);
  assert.equal(recorded[0].component, "stepper");
  assert.equal(recorded[0].error, boom);
});

test("a rejected promise is reported and the wrapped result settles", async () => {
  const { guard, calls } = make();
  const wrapped = guard("map", async () => {
    throw new Error("later");
  });
  assert.equal(await wrapped(), undefined);
  assert.equal(calls.errors.length, 1);
  assert.equal(calls.errors[0][0], "Uniform: map failed");
  const fine = guard("map", async () => 7);
  assert.equal(await fine(), 7);
  assert.equal(calls.errors.length, 1);
});

test("an undo that throws does not escape", () => {
  const { guard, calls } = make();
  const wrapped = guard(
    "x",
    () => {
      throw new Error("first");
    },
    () => {
      throw new Error("second");
    },
  );
  assert.doesNotThrow(() => wrapped());
  assert.equal(calls.errors.length, 1);
});

test("two wrapped functions report on their own; one failing does not stop the other", () => {
  const { guard, calls } = make();
  const bad = guard("a", () => {
    throw new Error("bad");
  });
  const good = guard("b", () => "fine");
  bad();
  assert.equal(good(), "fine");
  assert.equal(calls.errors.length, 1);
});

const page = ({ flag = false, src = "https://cdn.example/kit/interactions.js" } = {}) => ({
  currentScript: src && { src },
  documentElement: { dataset: flag ? { uDebug: "" } : {} },
});

test("debug.js is requested beside the script only when the page asks for it", () => {
  assert.deepEqual(make({ document: page() }).calls.loads, []);
  assert.deepEqual(make({ document: page({ flag: true }) }).calls.loads, [
    "https://cdn.example/kit/debug.js",
  ]);
  assert.deepEqual(make({ document: page(), location: { search: "?a=1&u-debug" } }).calls.loads, [
    "https://cdn.example/kit/debug.js",
  ]);
});

test("without a script URL (a module, or no document) nothing is requested and nothing throws", () => {
  assert.deepEqual(make({ document: page({ flag: true, src: "" }) }).calls.loads, []);
  assert.deepEqual(make({ document: undefined, location: { search: "?u-debug" } }).calls.loads, []);
});

test("a stepper reports ready only as the last statement of its setup", () => {
  const text = source("parts/stepper");
  const at = text.indexOf('form.dataset.uReady = "";');
  assert.ok(at > 0);
  assert.match(text.slice(at, at + 80), /^form\.dataset\.uReady = "";\s*\},/);
});

test("a handler that always throws, fired 20 times, reports once; a second wrapper of it shares the report", () => {
  const { guard, calls, context } = make();
  const boom = () => {
    throw new TypeError("again");
  };
  const first = guard("map-list", boom);
  const second = guard("map-list", boom);
  for (let i = 0; i < 20; i++) (i % 2 ? first : second)();
  assert.equal(calls.errors.length, 1);
  assert.equal(errorsOf(context).length, 1);
  guard("map", boom)();
  assert.equal(errorsOf(context).length, 2, "another component reports on its own");
});

test("only the exact u-debug query flag loads debug.js", () => {
  for (const search of ["?u-debug", "?u-debug=1", "?a=1&u-debug&b=2", "?a=1&u-debug"])
    assert.equal(make({ document: page(), location: { search } }).calls.loads.length, 1, search);
  for (const search of ["", "?xu-debug", "?u-debugger", "?a=u-debug", "?no-u-debug=1"])
    assert.equal(make({ document: page(), location: { search } }).calls.loads.length, 0, search);
});
