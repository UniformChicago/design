import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { loadCatalog } from "../../build/catalog.mjs";
import {
  behaviorDependencies,
  behaviorParts,
  behaviorProblems,
  behaviorScript,
  partRequirements,
  requirementProblems,
} from "../../build/behaviors.mjs";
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

// ---- one file per behavior --------------------------------------------------------------------------

test("dist/behaviors/ holds the core and one file per part, each as the build assembles it", () => {
  const shipped = readdirSync(join(ROOT, "dist/behaviors")).sort();
  assert.deepEqual(shipped, ["core.js", ...behaviorParts(ROOT).map((p) => `${p}.js`)].sort());
  for (const file of shipped) {
    const text = behaviorScript(ROOT, `behaviors/${file.slice(0, -3)}`);
    assert.equal(readFileSync(join(ROOT, "dist/behaviors", file), "utf8"), text, file);
    assert.doesNotThrow(() => new vm.Script(text), file);
    assert.ok(!/\/\/ (?:guard|parts):inject|(?:bundle|split):(?:begin|end)/.test(text), `${file}: markers`);
  }
  const core = readFileSync(join(ROOT, "dist/behaviors/core.js"), "utf8");
  assert.ok(core.includes('new URL("../debug.js", script)'), "debug.js is one folder up");
  assert.ok(!/^\s*register\(/m.test(core), "the core carries no part");
  const all = readFileSync(join(ROOT, "dist/interactions.js"), "utf8");
  assert.ok(!all.includes("uniform.part"), "the all-in file has no hook");
});

// Runs dist/behaviors files, in order, in one stub realm: the same registry contract as interactions.js.
function split(files, parts = {}) {
  const dir = mkdtempSync(join(tmpdir(), "uniform-behaviors-"));
  try {
    mkdirSync(join(dir, "interactions/parts"), { recursive: true });
    for (const file of ["guard.js", "core.js"])
      writeFileSync(join(dir, "interactions", file), readFileSync(join(ROOT, "interactions", file)));
    for (const [name, body] of Object.entries(parts))
      writeFileSync(join(dir, `interactions/parts/${name}.js`), body);
    const log = [];
    const element = (id) => ({ id });
    const scope = {
      querySelectorAll: (selector) => ({ ".x": [element("x1"), element("x2")] })[selector] || [],
    };
    const errors = [];
    const context = vm.createContext({ log, console: { error: (...args) => errors.push(args) } });
    // Assembled now, while the scratch tree exists; run whenever the test loads them.
    const texts = Object.fromEntries(
      ["core", ...Object.keys(parts)].map((name) => [name, behaviorScript(dir, `behaviors/${name}`)]),
    );
    const load = (name) => vm.runInContext(texts[name], context);
    for (const name of files) load(name);
    return { context, scope, log, errors, load };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test("a part file without the core reports one clear error, sets nothing up and defines nothing", () => {
  const { context, errors } = split(["alpha"], { alpha: setupPart("alpha", ".x") });
  assert.equal(errors.length, 1);
  // The message is in the text itself: some consoles print an Error argument as just "Error".
  assert.equal(errors[0].length, 1);
  assert.match(errors[0][0], /^Uniform: alpha failed: /);
  assert.match(errors[0][0], /behaviors\/alpha\.js needs behaviors\/core\.js, loaded before it/);
  assert.equal(vm.runInContext("typeof UniformInteractions", context), "undefined");
  assert.equal(vm.runInContext("UniformErrors[0].component", context), "alpha");
});

test("core then parts in any order mount the same; a late part attaches to a live mount, not a disposed one", () => {
  const parts = {
    alpha: setupPart("alpha", ".x"),
    zeta: setupPart("zeta", ".x"),
    late: setupPart("late", ".x"),
  };
  const { context, scope, log, load } = split(["core", "zeta", "alpha"], parts);
  const api = context.UniformInteractions;
  const dispose = api.mount(scope);
  assert.deepEqual(log.splice(0), ["zeta:x1", "zeta:x2", "alpha:x1", "alpha:x2"]);
  assert.equal(api.mount(scope), dispose);
  load("late");
  assert.deepEqual(log.splice(0), ["late:x1", "late:x2"], "the late part set up in the mounted scope");
  dispose();
  assert.equal(log.splice(0).length, 6, "dispose tears down the late part too");
  api.mount(scope);
  assert.deepEqual(log.splice(0), ["zeta:x1", "zeta:x2", "alpha:x1", "alpha:x2", "late:x1", "late:x2"]);
});

test("a part's api joins UniformInteractions read-only; a second core keeps the first", () => {
  const { context, load } = split(["core", "extra"], { extra: "api.ping = () => 'pong';\n" });
  const api = context.UniformInteractions;
  assert.deepEqual(Object.keys(api), ["mount", "ping"]);
  assert.throws(() => {
    api.ping = null;
  }, TypeError);
  assert.throws(() => {
    api.mount = null;
  }, TypeError);
  assert.equal(api.ping(), "pong");
  load("core");
  assert.equal(context.UniformInteractions, api);
});

// ---- what parts require -----------------------------------------------------------------------------

test("every shipped part declares what it uses, and validation needs format.js", () => {
  assert.deepEqual(requirementProblems(ROOT), []);
  assert.deepEqual(partRequirements(ROOT, "validation"), [
    { file: "format.js", condition: "fields marked data-u-number" },
  ]);
});

test("an undeclared global or api, a need that does not exist and a cycle are each reported", () => {
  const dir = mkdtempSync(join(tmpdir(), "uniform-behaviors-"));
  try {
    mkdirSync(join(dir, "interactions/parts"), { recursive: true });
    writeFileSync(
      join(dir, "interactions/format.js"),
      "(function (root) { root.UniformFormat = {}; })(globalThis);\n",
    );
    const part = (name, body) => writeFileSync(join(dir, `interactions/parts/${name}.js`), body);
    part("money", "register('money', '.m', () => root.UniformFormat.parse());\n");
    part("place", "api.place = () => 1;\n");
    part("tip", "register('tip', '.t', () => api.place());\n");
    part("a", "// requires: b\n");
    part("b", "// requires: a\n");
    part("c", "// requires: nothing.js\n// requires: ghost\n");
    const problems = requirementProblems(dir);
    assert.ok(
      problems.includes('interactions/parts/money.js: uses UniformFormat without "// requires: format.js"'),
    );
    assert.ok(
      problems.includes('interactions/parts/tip.js: uses api.place from place without "// requires: place"'),
    );
    assert.ok(problems.some((p) => /parts require each other: a -> b -> a/.test(p)));
    assert.ok(
      problems.some((p) => p.includes("c.js: requires nothing.js, which is not a standalone script")),
    );
    assert.ok(problems.some((p) => p.includes("c.js: requires ghost, which is not another part")));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("a fragment's interactions.js line becomes the exact core and part files, with its condition", () => {
  const expand = (item) => behaviorDependencies(ROOT, item);
  assert.deepEqual(
    expand({
      id: "t",
      behavior: ["interactions/parts/table.js"],
      dependencies: ["design.css", "interactions.js (only for sorting)"],
    }).dependencies,
    ["design.css", "behaviors/core.js (only for sorting)", "behaviors/table.js (only for sorting)"],
  );
  // A part the entry does not own is named in the condition; its own requirements follow.
  assert.deepEqual(
    expand({
      id: "f",
      dependencies: [
        "design.css",
        "interactions.js (validation part, forms marked data-u-validate)",
        "UniformInteractions.mount(document)",
      ],
    }).dependencies,
    [
      "design.css",
      "behaviors/core.js (forms marked data-u-validate)",
      "behaviors/validation.js (forms marked data-u-validate)",
      "format.js (fields marked data-u-number)",
      "UniformInteractions.mount(document)",
    ],
  );
  // An owner that lists no script gets the files as optional; one that lists interactions.js with nothing to
  // load, or names a part that does not exist, is a problem.
  assert.deepEqual(
    expand({ id: "p", behavior: ["interactions/parts/progress.js"], dependencies: ["design.css"] })
      .dependencies,
    ["design.css", "behaviors/core.js (optional)", "behaviors/progress.js (optional)"],
  );
  assert.match(
    expand({ id: "x", dependencies: ["interactions.js"] }).problems[0],
    /owns no behavior and names no part/,
  );
  assert.match(
    expand({ id: "y", dependencies: ["interactions.js (ghost part)"] }).problems[0],
    /names ghost, which is not a part/,
  );
  // Several parts, one per ";" clause, each keep their own reason; the core carries every reason it serves,
  // and none when one part is always needed.
  assert.deepEqual(
    expand({
      id: "g",
      behavior: ["interactions/parts/gallery.js"],
      dependencies: [
        "interactions.js (gallery part, for failed photos; viewer part, to open photos full screen)",
      ],
    }).dependencies,
    [
      "behaviors/core.js (for failed photos; to open photos full screen)",
      "behaviors/gallery.js (for failed photos)",
      "behaviors/viewer.js (to open photos full screen)",
    ],
  );
  assert.deepEqual(
    expand({
      id: "c",
      behavior: ["interactions/parts/carousel.js"],
      dependencies: ["interactions.js (carousel part; viewer part, to open photos full screen)"],
    }).dependencies,
    ["behaviors/core.js", "behaviors/carousel.js", "behaviors/viewer.js (to open photos full screen)"],
  );
  // A condition that still names a part after resolving is a problem, not a garbled line in the catalog.
  assert.match(
    expand({
      id: "z",
      behavior: ["interactions/parts/gallery.js"],
      dependencies: ["interactions.js (for failed photos, viewer part to open photos)"],
    }).problems[0],
    /names viewer part, which was not resolved to a file/,
  );
  assert.match(
    expand({ id: "w", dependencies: ["interactions.js (viewer part; viewer part, again)"] }).problems[0],
    /names viewer part twice/,
  );
  // The shipped catalog names no interactions.js: every entry points at the exact files.
  const catalog = JSON.parse(readFileSync(join(ROOT, "dist/catalog.json"), "utf8"));
  for (const item of [...catalog.components, ...catalog.patterns])
    assert.ok(!item.dependencies.some((d) => d.startsWith("interactions.js")), item.id);
});

test("listeners preserve capture options and remove the exact subscription on disposal", () => {
  const { api, scope, context } = harness({
    capture: `register("capture", ".boom", (element, {listen}) => { listen(target, "scroll", () => {}, {capture:true, passive:true}); });`,
  });
  const added = [],
    removed = [];
  context.target = {
    addEventListener: (...args) => added.push(args),
    removeEventListener: (...args) => removed.push(args),
  };
  const dispose = api.mount(scope);
  assert.equal(added.length, 1);
  assert.equal(added[0][2].capture, true);
  assert.equal(added[0][2].passive, true);
  dispose();
  assert.equal(removed.length, 1);
  assert.equal(removed[0][1], added[0][1]);
  assert.equal(removed[0][2], added[0][2]);
});
