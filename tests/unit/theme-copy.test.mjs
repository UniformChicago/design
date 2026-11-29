import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const source = readFileSync(new URL("../../site/theme/theme.js", import.meta.url), "utf8");
const helpers = source.slice(
  source.indexOf("const copyTimers ="),
  source.indexOf('$("t-copy-link").addEventListener'),
);

function setup() {
  const nodes = new Map();
  const notices = [];
  const delegated = [];
  let focus;
  let selected;
  function element(tagName) {
    return {
      tagName,
      attributes: {},
      dataset: {},
      children: [],
      textContent: "Copy link",
      append(...children) {
        this.children.push(...children);
      },
      querySelector: () => null,
      setAttribute(name, value) {
        this.attributes[name] = value;
      },
      getAttribute(name) {
        return this.attributes[name] ?? null;
      },
      focus() {
        focus = this;
      },
      select() {
        selected = this;
      },
      remove() {
        nodes.delete(this.id);
      },
    };
  }
  nodes.set("t-vision", {
    before(node) {
      nodes.set(node.id, node);
    },
  });
  const document = {
    createElement: element,
    body: { append() {} },
    execCommand: () => false,
    createRange: () => ({
      selectNodeContents(node) {
        selected = node;
      },
    }),
    get activeElement() {
      return focus;
    },
  };
  const api = runInNewContext(helpers + "; ({ copy });", {
    document,
    UniformInteractions: {
      copyCode(button, source, options) {
        delegated.push({ button, source, options });
        return Promise.resolve(true);
      },
    },
    navigator: {
      clipboard: {
        writeText: async () => {
          throw new Error("Clipboard denied");
        },
      },
    },
    $: (id) => nodes.get(id),
    announce: (text) => notices.push(text),
    t: (key) => key,
    getSelection: () => ({ removeAllRanges() {}, addRange() {} }),
    setTimeout,
    clearTimeout,
  });
  return { ...api, nodes, notices, delegated, element, focused: () => focus, selected: () => selected };
}

test("repeated link-copy failures offer one labelled, selected recovery field", async () => {
  const ui = setup();
  const button = ui.element("BUTTON");
  button.id = "t-copy-link";
  await ui.copy("https://example.com/first", "Copied", button);
  await ui.copy("https://example.com/latest", "Copied", button);
  const field = ui.nodes.get("t-copy-recovery");
  const [label, area] = field.children;
  assert.equal(field.className, "u-field");
  assert.equal(label.textContent, "Copy link");
  assert.equal(label.htmlFor, area.id);
  assert.equal(area.value, "https://example.com/latest");
  assert.equal(area.readOnly, true);
  assert.equal(ui.focused(), area);
  assert.equal(ui.selected(), area);
  assert.equal([...ui.nodes.keys()].filter((id) => id === "t-copy-recovery").length, 1);
  assert.equal(ui.notices.at(-1), "theme.status.copyFailed");
});

test("snippet copy delegates the existing source to the shared code behavior", async () => {
  const ui = setup();
  const details = { tagName: "DETAILS", open: false };
  const snippet = ui.element("PRE");
  snippet.parentElement = details;
  ui.nodes.set("t-snippet", snippet);
  const button = ui.element("BUTTON");
  button.id = "t-copy-snippet";
  await ui.copy("<link>", "Copied", button);
  assert.equal(ui.delegated[0].source, snippet);
  assert.equal(ui.delegated[0].button, button);
  assert.equal(ui.nodes.has("t-copy-recovery"), false);
});
