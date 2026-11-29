import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
const source = readFileSync(new URL("../../interactions/parts/code-block.js", import.meta.url), "utf8");
const deferred = () => {
  let resolve;
  const promise = new Promise((done) => {
    resolve = done;
  });
  return { promise, resolve };
};
function setup(writeText = async () => {}) {
  const timers = new Map();
  const words = {};
  const api = {};
  let mount;
  let next = 0;
  let selected;
  let focused;
  const details = { tagName: "DETAILS", open: false };
  const pre = {
    hasAttribute: () => true,
    focus() {
      focused = pre;
    },
  };
  const code = { textContent: "<button>Save</button>\n", parentElement: details, closest: () => pre };
  const status = { textContent: "" };
  const label = { textContent: "Copy HTML" };
  const attrs = new Map();
  const button = {
    hidden: true,
    dataset: { uCopy: "source" },
    querySelector: (selector) => (selector === ".u-code-block__copy-label" ? label : null),
    getAttribute: (name) => attrs.get(name) ?? null,
    setAttribute: (name, value) => attrs.set(name, value),
    removeAttribute: (name) => attrs.delete(name),
  };
  const doc = {
    activeElement: null,
    getElementById: (id) => (id === "source" ? code : status),
    querySelector: () => null,
    body: { append() {} },
    createElement: () => ({ select() {}, remove() {} }),
    execCommand: () => false,
    createRange: () => ({
      selectNodeContents(node) {
        selected = node;
      },
    }),
    getSelection: () => ({ removeAllRanges() {}, addRange() {} }),
  };
  button.ownerDocument = doc;
  const root = {
    navigator: { clipboard: { writeText } },
    setTimeout(fn) {
      timers.set(++next, fn);
      return next;
    },
    clearTimeout(id) {
      timers.delete(id);
    },
  };
  runInNewContext(source, {
    root,
    api,
    strings: (values) => Object.assign(words, values),
    translate: (element, options) => (key) => options.strings?.[key] ?? words[key],
    register: (name, selector, callback) => {
      mount = callback;
    },
  });
  const flush = () => {
    for (const [id, fn] of [...timers]) {
      timers.delete(id);
      fn();
    }
  };
  return {
    api,
    button,
    code,
    status,
    label,
    attrs,
    timers,
    details,
    pre,
    selected: () => selected,
    focused: () => focused,
    mount,
    flush,
  };
}

test("copies exact source bytes, localizes feedback and restores the action", async () => {
  let bytes;
  const ui = setup(async (text) => {
    bytes = text;
  });
  assert.equal(
    await ui.api.copyCode(ui.button, ui.code, {
      status: ui.status,
      strings: { "code-block.label": "Copié" },
    }),
    true,
  );
  assert.equal(bytes, "<button>Save</button>\n");
  assert.equal(ui.label.textContent, "Copié");
  ui.flush();
  assert.equal(ui.label.textContent, "Copy HTML");
  assert.equal(ui.attrs.has("aria-busy"), false);
  assert.equal(ui.status.textContent, "Copied to clipboard.");
});

test("clipboard denial opens source and selects it for manual recovery", async () => {
  const ui = setup(async () => {
    throw new Error("denied");
  });
  assert.equal(await ui.api.copyCode(ui.button, ui.code, { status: ui.status }), false);
  assert.equal(ui.details.open, true);
  assert.equal(ui.selected(), ui.code);
  assert.equal(ui.focused(), ui.pre);
  ui.flush();
  assert.match(ui.status.textContent, /code is selected/);
  assert.equal(ui.attrs.has("aria-busy"), false);
});

test("changing source while copying ignores stale results and clears pending state", async () => {
  const pending = deferred();
  const ui = setup(() => pending.promise);
  const copying = ui.api.copyCode(ui.button, ui.code, { status: ui.status });
  ui.code.textContent = "New source";
  pending.resolve();
  assert.equal(await copying, false);
  assert.equal(ui.label.textContent, "Copy HTML");
  assert.equal(ui.status.textContent, "");
  assert.equal(ui.attrs.has("aria-busy"), false);
});

test("repeated copy ignores older completions; dispose cancels listeners and feedback", async () => {
  const first = deferred();
  let calls = 0;
  const ui = setup(() => (++calls === 1 ? first.promise : Promise.resolve()));
  const previous = ui.api.copyCode(ui.button, ui.code, { status: ui.status });
  await ui.api.copyCode(ui.button, ui.code, { status: ui.status });
  first.resolve();
  assert.equal(await previous, false);
  assert.equal(ui.label.textContent, "Copied");
  const cleanups = [];
  let click;
  ui.mount(ui.button, {
    options: {},
    cleanups,
    listen(target, event, fn) {
      click = fn;
    },
  });
  assert.equal(ui.button.hidden, false);
  await click();
  for (const cleanup of cleanups) cleanup();
  assert.equal(ui.button.hidden, true);
  assert.equal(ui.timers.size, 0);
  assert.equal(ui.label.textContent, "Copy HTML");
});
