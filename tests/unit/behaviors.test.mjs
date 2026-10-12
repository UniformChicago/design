import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { loadCatalog } from "../../build/catalog.mjs";
import { behaviorParts, behaviorProblems, behaviorScript } from "../../build/behaviors.mjs";
import { stripLineComments } from "../../build/strip-comments.mjs";

// Behavior parts: one file per behavior in interactions/parts/, each owned by one catalog fragment and
// assembled into dist/interactions.js by build/behaviors.mjs.
const ROOT = fileURLToPath(new URL("../..", import.meta.url));

test("every part is owned by exactly one catalog fragment", () => {
  assert.deepEqual(behaviorProblems(ROOT, loadCatalog(ROOT)), []);
});

test("an unowned part, a part owned twice and a path that is not a part are each reported", () => {
  const catalog = loadCatalog(ROOT);
  const dialog = catalog.components.find((item) => item.id === "dialog");
  const slider = catalog.components.find((item) => item.id === "slider");
  dialog.behavior = [];
  slider.behavior = [...slider.behavior, "interactions/parts/stepper.js", "interactions/map.js"];
  const problems = behaviorProblems(ROOT, catalog);
  assert.ok(problems.includes('interactions/parts/dialog.js: no catalog fragment lists it in "behavior"'));
  assert.ok(problems.some((p) => /parts\/stepper\.js: owned by both (slider|multi-step-intake)/.test(p)));
  assert.ok(
    problems.some((p) => p.includes("behavior interactions/map.js is not a file in interactions/parts/")),
  );
});

test("the build fails rather than ship an unowned part", () => {
  const build = readFileSync(join(ROOT, "build/build.mjs"), "utf8");
  assert.match(
    build,
    /behaviorProblems\(ROOT, catalogSource\);\n\s*if \(problems\.length\) \{\n\s*console\.error\(`Behavior ownership[^\n]*\n\s*process\.exit\(1\);/,
  );
});

test("dist/interactions.js is the core with every part placed once, in a block, in a fixed order", () => {
  const text = behaviorScript(ROOT, "interactions");
  assert.equal(readFileSync(join(ROOT, "dist/interactions.js"), "utf8"), text);
  assert.doesNotThrow(() => new vm.Script(text));
  assert.ok(!/\/\/ (?:guard|parts):inject/.test(text), "no markers left");
  const order = behaviorParts(ROOT);
  assert.deepEqual(order.slice(0, 7), [
    "progress",
    "slider",
    "viewer",
    "dialog",
    "file",
    "stepper",
    "collection",
  ]);
  const at = order.map((name) => text.search(new RegExp(`\\n    register\\(\\s*"${name}",`)));
  assert.ok(at.every((i) => i > 0));
  assert.deepEqual(
    [...at].sort((a, b) => a - b),
    at,
  );
});

// A scratch tree: the assembly is a pure function of the files, so a new part needs no edit elsewhere.
test("a new part mounts after the shipped ones, in file-name order, with its comments left in source", () => {
  const dir = mkdtempSync(join(tmpdir(), "uniform-behaviors-"));
  try {
    mkdirSync(join(dir, "interactions/parts"), { recursive: true });
    writeFileSync(
      join(dir, "interactions/guard.js"),
      "// header\n// guard:begin\nconst guard = 1;\n// guard:end\n",
    );
    writeFileSync(
      join(dir, "interactions/core.js"),
      "(function () {\n  // guard:inject\n  // parts:inject\n})();\n",
    );
    const part = (name, body) => writeFileSync(join(dir, `interactions/parts/${name}.js`), body);
    part("zeta", 'register("zeta");\n');
    part("alpha", '// Notes for contributors.\nconst x = 1;\nregister("alpha", x);\n');
    part("dialog", 'register("dialog");\n');
    assert.deepEqual(behaviorParts(dir), ["dialog", "alpha", "zeta"]);
    assert.equal(
      behaviorScript(dir, "interactions"),
      '(function () {\n  // guard:begin\n  const guard = 1;\n  // guard:end\n  {\n    register("dialog");\n  }\n' +
        '  {\n    const x = 1;\n    register("alpha", x);\n  }\n  {\n    register("zeta");\n  }\n})();\n',
    );
    part("broken", "// guard:inject\n");
    assert.throws(() => behaviorScript(dir, "interactions"), /parts take no markers/);
    rmSync(join(dir, "interactions/parts/broken.js"));
    writeFileSync(join(dir, "interactions/other.js"), "(function () {\n  // guard:begin\n})();\n");
    assert.throws(() => behaviorScript(dir, "other"), /carries a copy of the guard/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("comment stripping removes whole-line comments only, never text inside strings or block comments", () => {
  const source = [
    "// a whole-line comment goes",
    "const banner = `first line",
    "// this line is template text and stays",
    "last line`;",
    "/* a block comment",
    "// whose inner line stays",
    "*/",
    'const url = "http://example.test"; // a trailing comment stays',
    "  // an indented whole-line comment goes",
    "const pattern = /\\/\\/ not a comment/;",
    "",
  ].join("\n");
  const out = stripLineComments(source, "sample.js");
  assert.equal(
    out,
    [
      "const banner = `first line",
      "// this line is template text and stays",
      "last line`;",
      "/* a block comment",
      "// whose inner line stays",
      "*/",
      'const url = "http://example.test"; // a trailing comment stays',
      "const pattern = /\\/\\/ not a comment/;",
      "",
    ].join("\n"),
  );
  assert.equal(stripLineComments(out, "sample.js"), out, "nothing left to strip");
});

test("a part with a template literal line starting // keeps it in dist", () => {
  const dir = mkdtempSync(join(tmpdir(), "uniform-behaviors-"));
  try {
    mkdirSync(join(dir, "interactions/parts"), { recursive: true });
    writeFileSync(join(dir, "interactions/guard.js"), "// guard:begin\nconst guard = 1;\n// guard:end\n");
    writeFileSync(join(dir, "interactions/core.js"), "(function () {\n  // parts:inject\n})();\n");
    writeFileSync(
      join(dir, "interactions/parts/note.js"),
      '// Contributor note.\nconst text = `a\n// b\n`;\nregister("note", text);\n',
    );
    const text = behaviorScript(dir, "interactions");
    assert.ok(text.includes("\n// b\n"), "template line kept byte for byte");
    assert.ok(!text.includes("Contributor note"));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// The real core and guard with scratch parts, run against a stub scope: the registry contract itself.
function harness(parts) {
  const dir = mkdtempSync(join(tmpdir(), "uniform-behaviors-"));
  try {
    mkdirSync(join(dir, "interactions/parts"), { recursive: true });
    for (const file of ["guard.js", "core.js"])
      writeFileSync(join(dir, "interactions", file), readFileSync(join(ROOT, "interactions", file)));
    for (const [name, body] of Object.entries(parts))
      writeFileSync(join(dir, `interactions/parts/${name}.js`), body);
    const log = [];
    const element = (id) => ({ id, restored: 0 });
    const matches = { ".x": [element("x1"), element("x2")], ".boom": [element("b1")] };
    const scope = { querySelectorAll: (selector) => matches[selector] || [] };
    const errors = [];
    const context = vm.createContext({ log, console: { error: (...args) => errors.push(args) } });
    vm.runInContext(behaviorScript(dir, "interactions"), context);
    return { api: context.UniformInteractions, scope, log, errors, matches, context };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
const setupPart = (name, selector) =>
  `register("${name}", "${selector}", (el, { cleanups }) => {\n  log.push("${name}:" + el.id);\n  cleanups.push(() => log.push("${name}-dispose:" + el.id));\n});\n`;

test("parts mount in assembly order, share a selector without conflict, and remount after dispose", () => {
  const { api, scope, log } = harness({ zeta: setupPart("zeta", ".x"), alpha: setupPart("alpha", ".x") });
  const dispose = api.mount(scope);
  assert.deepEqual(log.splice(0), ["alpha:x1", "alpha:x2", "zeta:x1", "zeta:x2"]);
  assert.equal(api.mount(scope), dispose, "a second mount of a mounted scope is a no-op");
  assert.deepEqual(log.splice(0), []);
  dispose();
  assert.deepEqual(log.splice(0), [
    "alpha-dispose:x1",
    "alpha-dispose:x2",
    "zeta-dispose:x1",
    "zeta-dispose:x2",
  ]);
  const again = api.mount(scope);
  assert.notEqual(again, dispose, "after dispose, mount sets up afresh");
  assert.deepEqual(log.splice(0), ["alpha:x1", "alpha:x2", "zeta:x1", "zeta:x2"]);
  again();
  assert.equal(log.length, 4);
});

test("api.* joins the frozen UniformInteractions after mount", () => {
  const { api } = harness({ extra: "api.ping = () => 'pong';\n" });
  assert.deepEqual(Object.keys(api), ["mount", "ping"]);
  assert.equal(api.ping(), "pong");
  assert.ok(Object.isFrozen(api));
});

test("a part whose setup throws is reported, its own cleanups run, undo restores it, and others mount", () => {
  const { api, scope, log, errors, matches, context } = harness({
    boom: `register(
  "boom",
  ".boom",
  (el, { cleanups }) => {
    cleanups.push(() => log.push("boom-cleanup"));
    throw new Error("setup failed");
  },
  (el) => {
    el.restored++;
  },
);
`,
    fine: setupPart("fine", ".x"),
  });
  const dispose = api.mount(scope);
  assert.deepEqual(log.splice(0), ["boom-cleanup", "fine:x1", "fine:x2"]);
  assert.equal(matches[".boom"][0].restored, 1);
  assert.equal(errors.length, 1);
  assert.equal(errors[0][0], "Uniform: boom failed");
  assert.equal(vm.runInContext("UniformErrors.length", context), 1);
  dispose();
  assert.deepEqual(
    log.splice(0),
    ["fine-dispose:x1", "fine-dispose:x2"],
    "the failed part left nothing behind",
  );
});
