import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { componentCases } from "../../build/component-demo.mjs";

const controller = readFileSync(new URL("../../site/card-demo.js", import.meta.url), "utf8").replace(
  /^import .*;\n/gm,
  "",
);

class Element extends EventTarget {
  constructor(values = {}) {
    super();
    this.attributes = new Map();
    this.dataset = {};
    this.textContent = "";
    this.innerHTML = "";
    Object.assign(this, values);
  }
  setAttribute(name, value) {
    this.attributes.set(name, String(value));
  }
  getAttribute(name) {
    return this.attributes.get(name) ?? null;
  }
  hasAttribute(name) {
    return this.attributes.has(name);
  }
  removeAttribute(name) {
    this.attributes.delete(name);
  }
  toggleAttribute(name, force) {
    const add = force === undefined ? !this.hasAttribute(name) : !!force;
    if (add) this.setAttribute(name, "");
    else this.removeAttribute(name);
  }
  querySelectorAll() {
    return [];
  }
  querySelector() {
    return null;
  }
  replaceChildren(...children) {
    this.children = children;
  }
  focus() {}
  closest() {
    return { scrollIntoView() {} };
  }
}

function load(document, setTimeout = globalThis.setTimeout, globals = {}) {
  const context = vm.createContext({
    document,
    window: {},
    setTimeout,
    Promise,
    CustomEvent,
    AbortController,
    CSS: { escape: (value) => value },
    mountToastExample: () => () => {},
    ...globals,
  });
  vm.runInContext(
    `${controller}\nglobalThis.snapshot = syncSourceFromStage; globalThis.rowIndices = sourceRows; globalThis.authoredNodes = sourceNodes;`,
    context,
  );
  return context;
}

test("snapshot exports supported readonly attributes and the live sorted row order", () => {
  const rows = [new Element(), new Element(), new Element()];
  const clonedRows = [new Element(), new Element(), new Element()];
  const liveBody = { rows: [rows[2], rows[0], rows[1]] };
  const clonedBody = {
    rows: clonedRows,
    replaceChildren(...items) {
      this.rows = items;
    },
  };
  const options = () => [new Element(), new Element()];
  const select = new Element({ tagName: "SELECT", options: options(), disabled: false });
  select.options[1].selected = true;
  const selectCopy = new Element({ tagName: "SELECT", options: options() });
  selectCopy.setAttribute("readonly", "");
  const textarea = new Element({
    tagName: "TEXTAREA",
    value: "Edited notes",
    readOnly: true,
    disabled: false,
  });
  const textareaCopy = new Element({ tagName: "TEXTAREA" });
  const head = new Element();
  head.setAttribute("aria-sort", "descending");
  const headCopy = new Element();
  headCopy.setAttribute("aria-sort", "ascending");
  const selectors = {
    "table[data-u-sortable] > tbody": [[liveBody], [clonedBody]],
    "input, select, textarea": [
      [select, textarea],
      [selectCopy, textareaCopy],
    ],
    "th[data-u-sort]": [[head], [headCopy]],
  };
  const stage = new Element();
  const clone = new Element();
  stage.querySelectorAll = (selector) => selectors[selector]?.[0] || [];
  clone.querySelectorAll = (selector) => selectors[selector]?.[1] || [];
  const context = load({ querySelectorAll: () => [], createElement: () => clone });
  rows.forEach((row, index) => context.rowIndices.set(row, index));
  context.snapshot(stage, { content: { textContent: "<table></table>" } });
  assert.deepEqual(clonedBody.rows, [clonedRows[2], clonedRows[0], clonedRows[1]]);
  assert.equal(headCopy.getAttribute("aria-sort"), "descending");
  assert.equal(selectCopy.hasAttribute("readonly"), false);
  assert.equal(selectCopy.options[1].hasAttribute("selected"), true);
  assert.equal(textareaCopy.hasAttribute("readonly"), true);
  assert.equal(textareaCopy.textContent, "Edited notes");
});

function exampleHarness(id = "button", globals = {}, beforeLoad = () => {}) {
  const stage = new Element();
  const caption = new Element();
  const code = new Element();
  const choices = [
    new Element({ value: "default", checked: true }),
    new Element({ value: "other", checked: false }),
  ];
  const root = new Element({ dataset: { componentDemo: id } });
  root.querySelectorAll = () => choices;
  root.querySelector = (selector) => {
    if (selector === `#${id}-demo-preview`) return stage;
    if (selector === `#${id}-demo-caption`) return caption;
    if (selector === `#${id}-demo-code`) return code;
    if (selector === ".dp-card-control") return new Element();
    const key = selector.match(/="([^"]+)"/)?.[1];
    return selector.includes("data-demo-preview")
      ? { dataset: { note: `${key} caption` }, content: { cloneNode: () => new Element() } }
      : { content: { textContent: `<button>${key}</button>` } };
  };
  const tasks = [];
  let snapshot = "restored snapshot";
  const clone = new Element();
  Object.defineProperty(clone, "innerHTML", {
    get: () => snapshot,
    set: () => {},
  });
  beforeLoad(stage, tasks, (value) => (snapshot = value));
  load(
    {
      querySelectorAll: (selector) => (selector === "[data-component-demo]" ? [root] : []),
      createElement: () => clone,
    },
    (callback) => tasks.push(callback),
    globals,
  );
  return {
    stage,
    code,
    tasks,
    switch() {
      choices[0].checked = false;
      choices[1].checked = true;
      choices[1].dispatchEvent(new Event("change"));
    },
    flush() {
      while (tasks.length) tasks.shift()();
    },
  };
}

test("the initial stage and toast helper are owned and disposed on the first example switch", () => {
  const calls = [];
  const harness = exampleHarness("toast", {
    window: {
      UniformInteractions: {
        mount: () => {
          calls.push("mount");
          return () => calls.push("dispose");
        },
      },
    },
    mountToastExample: () => {
      calls.push("toast mount");
      return () => calls.push("toast dispose");
    },
  });
  assert.deepEqual(calls, ["mount", "toast mount"]);
  harness.switch();
  assert.deepEqual(calls, ["mount", "toast mount", "toast dispose", "dispose", "mount", "toast mount"]);
});

test("the docs page mount excludes controller-owned specimens but retains ordinary examples", () => {
  const docs = readFileSync(new URL("../../site/docs.js", import.meta.url), "utf8");
  const stageChild = { closest: () => ({}) };
  const ordinary = { closest: () => null };
  const mounts = [];
  const context = vm.createContext({
    document: {
      querySelectorAll: () => [stageChild, ordinary],
      querySelector: () => ordinary,
      readyState: "complete",
    },
    UniformContextMenu: { mount: (scope) => mounts.push(scope) },
    UniformInteractions: { mount: (scope) => mounts.push(scope) },
  });
  const scopeSetup = docs.slice(
    docs.indexOf("const pageExamples ="),
    docs.indexOf('document.addEventListener("uniform:context-action"'),
  );
  const mountSetup = docs.slice(docs.indexOf("const mountExamples ="), docs.indexOf("// Older composite"));
  vm.runInContext(scopeSetup + mountSetup, context);
  assert.equal(mounts.length, 2);
  for (const scope of mounts) {
    assert.deepEqual([...scope.querySelectorAll(".u-sheet")], [ordinary]);
    assert.equal(scope.querySelector("#ordinary-dialog"), ordinary);
  }
});

test("reset snapshots follow runtime restoration, respect cancellation and ignore replaced specimens", () => {
  const harness = exampleHarness("button", {}, (stage, tasks, setSnapshot) => {
    // Runtime handlers enqueue their reset work before the controller snapshots.
    stage.addEventListener("reset", (event) => {
      tasks.push(() => {
        if (!event.defaultPrevented) setSnapshot("native values and readout restored");
      });
    });
  });
  harness.code.textContent = "edited values";
  harness.stage.dispatchEvent(new Event("reset", { cancelable: true }));
  assert.equal(harness.code.textContent, "edited values");
  harness.flush();
  assert.equal(harness.code.textContent, "native values and readout restored");

  harness.code.textContent = "keep canceled values";
  const canceled = new Event("reset", { cancelable: true });
  harness.stage.dispatchEvent(canceled);
  canceled.preventDefault();
  harness.flush();
  assert.equal(harness.code.textContent, "keep canceled values");

  harness.stage.dispatchEvent(new Event("reset", { cancelable: true }));
  harness.switch();
  const switched = harness.code.textContent;
  harness.flush();
  assert.equal(harness.code.textContent, switched);
});

test("file selection and rejection keep canonical empty-file status and validity in exported HTML", () => {
  for (const rejected of [false, true]) {
    const file = new Element({ type: "file", tagName: "INPUT", id: "document" });
    file.setAttribute("aria-describedby", "file-status");
    file.setAttribute("aria-invalid", String(rejected));
    file.value = "C:\\fakepath\\private-document.pdf";
    const fileCopy = new Element({ type: "file", tagName: "INPUT", id: "document" });
    fileCopy.setAttribute("aria-describedby", "file-status");
    const status = new Element({
      id: "file-status",
      textContent: "Private file metadata",
      dataset: { uState: rejected ? "rejected" : "selected" },
    });
    const statusCopy = new Element({ id: "file-status", textContent: "Choose a PDF." });
    const text = new Element({ type: "text", tagName: "INPUT", value: "Other field edit" });
    const textCopy = new Element({ tagName: "INPUT" });
    const selectors = {
      'input[type="file"]': [[file], [fileCopy]],
      "input, select, textarea": [
        [file, text],
        [fileCopy, textCopy],
      ],
      '[role="status"]:not(.u-toaster)': [[status], [statusCopy]],
    };
    const stage = new Element();
    const clone = new Element();
    stage.querySelectorAll = (selector) => selectors[selector]?.[0] || [];
    clone.querySelectorAll = (selector) => selectors[selector]?.[1] || [];
    const context = load({ querySelectorAll: () => [], createElement: () => clone });
    context.snapshot(stage, { content: { textContent: "canonical markup" } });
    assert.equal(fileCopy.hasAttribute("value"), false);
    assert.equal(fileCopy.hasAttribute("aria-invalid"), false);
    assert.equal(statusCopy.textContent, "Choose a PDF.");
    assert.equal(statusCopy.hasAttribute("data-u-state"), false);
    assert.equal(textCopy.getAttribute("value"), "Other field edit");
  }
});

test("submission callbacks cannot change the caption or source after switching examples", async () => {
  const stage = new Element();
  const caption = new Element();
  const code = new Element();
  const choices = [
    new Element({ value: "default", checked: true }),
    new Element({ value: "disabled", checked: false }),
  ];
  const preview = (value) => ({
    dataset: { note: `${value} caption` },
    content: { cloneNode: () => new Element() },
  });
  const raw = (value) => ({ content: { textContent: `<button>${value}</button>` } });
  const root = new Element({ dataset: { componentDemo: "button" } });
  root.querySelectorAll = () => choices;
  root.querySelector = (selector) => {
    if (selector === "#button-demo-preview") return stage;
    if (selector === "#button-demo-caption") return caption;
    if (selector === "#button-demo-code") return code;
    if (selector === ".dp-card-control") return new Element();
    const value = selector.match(/="([^"]+)"/)?.[1];
    return selector.includes("data-demo-preview") ? preview(value) : raw(value);
  };
  const tasks = [];
  load(
    {
      querySelectorAll: (selector) => (selector === "[data-component-demo]" ? [root] : []),
      createElement: () => new Element(),
    },
    (callback) => {
      tasks.push(callback);
    },
  );
  let pending;
  stage.dispatchEvent(
    new CustomEvent("uniform:submit", {
      detail: {
        waitUntil: (operation) => {
          pending = operation;
        },
      },
    }),
  );
  choices[0].checked = false;
  choices[1].checked = true;
  choices[1].dispatchEvent(new Event("change"));
  const expected = { caption: caption.textContent, source: code.textContent };
  while (tasks.length) tasks.shift()();
  await pending;
  while (tasks.length) tasks.shift()();
  assert.equal(caption.textContent, expected.caption);
  assert.equal(code.textContent, expected.source);
  assert.equal(stage.dataset.demoCase, "disabled");
});

test("sheet portal edits update source and replaced panels stop controlling it", () => {
  const first = new Element();
  const next = new Element();
  first.matches = next.matches = () => false;
  const harness = exampleHarness("sheet", {}, (stage) => {
    let replacements = 0;
    let panel;
    stage.replaceChildren = () => {
      panel = replacements++ === 0 ? first : next;
    };
    stage.querySelectorAll = (selector) => (["*", ".u-sheet"].includes(selector) ? [panel] : []);
  });
  harness.code.textContent = "old source";
  first.dispatchEvent(new Event("change"));
  assert.equal(harness.code.textContent, "restored snapshot");
  harness.switch();
  const switched = harness.code.textContent;
  first.dispatchEvent(new Event("input"));
  assert.equal(harness.code.textContent, switched);
  next.dispatchEvent(new Event("input"));
  assert.equal(harness.code.textContent, "restored snapshot");
});

test("portal snapshots use authored control references without copying generated chrome", () => {
  const input = new Element({ tagName: "SELECT", options: [new Element(), new Element()] });
  input.options[0].selected = false;
  input.options[1].selected = true;
  input.matches = (selector) => selector === "input, select, textarea";
  const copy = new Element({ tagName: "SELECT", options: [new Element(), new Element()] });
  const stage = new Element();
  const clone = new Element();
  clone.querySelectorAll = (selector) => (selector === "input, select, textarea" ? [copy] : []);
  const context = load({ querySelectorAll: () => [], createElement: () => clone });
  context.authoredNodes.set(stage, [input]);
  context.snapshot(stage, { content: { textContent: "authored sheet" } });
  assert.equal(copy.options[1].hasAttribute("selected"), true);
  assert.equal(copy.options[0].hasAttribute("selected"), false);
});

test("tab selection exports authored selected-panel hooks and no generated tab controls", () => {
  const panels = [new Element({ hidden: true }), new Element({ hidden: false })];
  panels.forEach((panel) => panel.setAttribute("role", "tabpanel"));
  const copies = [new Element(), new Element()];
  copies[0].setAttribute("data-u-selected", "");
  const stage = new Element();
  const clone = new Element();
  stage.querySelectorAll = (selector) => (selector === ".u-tabs__panel" ? panels : []);
  clone.querySelectorAll = (selector) => (selector === ".u-tabs__panel" ? copies : []);
  const context = load({ querySelectorAll: () => [], createElement: () => clone });
  context.snapshot(stage, { content: { textContent: "authored panels" } });
  assert.equal(copies[0].hasAttribute("data-u-selected"), false);
  assert.equal(copies[1].hasAttribute("data-u-selected"), true);
  const harness = exampleHarness("tabs");
  harness.code.textContent = "previous selection";
  harness.stage.dispatchEvent(new CustomEvent("uniform:tab-change"));
  assert.equal(harness.code.textContent, "restored snapshot");
});

test("decided review exports settled wording without a missing Undo promise", () => {
  for (const state of ["approved", "rejected"]) {
    const bar = new Element();
    bar.setAttribute("data-u-state", state);
    const status = new Element({ textContent: "Undo is available for 10 seconds." });
    const copyStatus = new Element();
    const copyBar = new Element();
    copyBar.querySelector = () => copyStatus;
    const stage = new Element();
    const clone = new Element();
    stage.querySelectorAll = (selector) =>
      selector === ".u-review" ? [bar] : selector.includes('role="status"') ? [status] : [];
    clone.querySelectorAll = (selector) =>
      selector === ".u-review" ? [copyBar] : selector.includes('role="status"') ? [copyStatus] : [];
    const context = load({ querySelectorAll: () => [], createElement: () => clone });
    context.snapshot(stage, { content: { textContent: "authored review" } });
    assert.equal(copyBar.getAttribute("data-u-state"), state);
    assert.doesNotMatch(copyStatus.textContent, /Undo|seconds/);
    assert.match(copyStatus.textContent, /in this preview/);
  }
});

test("dialog and direct viewer fixtures hide script-dependent openers and supply useful no-script content", () => {
  for (const { html } of componentCases("dialog").values()) {
    assert.match(html, /<button[^>]*data-u-dialog-open="[^"]+"[^>]* hidden>/);
    assert.match(html, /<noscript><p>[^<]+<\/p><\/noscript>/);
  }
  const viewer = componentCases("viewer").get("direct-open").html;
  assert.match(viewer, /data-u-dialog-open="elevation-viewer" hidden/);
  assert.match(
    viewer,
    /<noscript><a href="media\/bungalow\/exterior-front-960.jpg">View the front elevation illustration<\/a><\/noscript>/,
  );
});
