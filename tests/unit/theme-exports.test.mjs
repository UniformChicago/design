import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const source = readFileSync(new URL("../../site/theme/theme.js", import.meta.url), "utf8");
const state = source.slice(source.indexOf("const outputs ="), source.indexOf("// Acting on something"));
const render = source.slice(
  source.indexOf("function renderOutputs("),
  source.indexOf("// --- The update loop"),
);
const deferred = () => {
  let resolve;
  const promise = new Promise((done) => {
    resolve = done;
  });
  return { promise, resolve };
};
function setup(load = () => Promise.resolve()) {
  const nodes = new Map();
  const callbacks = [];
  const drawn = [];
  const notices = [];
  for (const id of [
    "t-download-css",
    "t-download-json",
    "t-download-png",
    "t-retry-png",
    "t-copy-link",
    "t-copy-snippet",
    "t-copy-install",
    "t-card",
  ])
    nodes.set(id, {
      id,
      hidden: true,
      attributes: new Map(),
      setAttribute(key, value) {
        this.attributes.set(key, value);
      },
      removeAttribute(key) {
        this.attributes.delete(key);
      },
      toBlob(callback) {
        callbacks.push(callback);
      },
    });
  let serial = 0;
  const api = runInNewContext(
    state + render + `; ({ renderOutputs, invalidatePng, setOutputs, task: () => pngTask });`,
    {
      $: (id) => nodes.get(id),
      URL: { createObjectURL: () => `blob:${++serial}`, revokeObjectURL() {} },
      Blob,
      document: { documentElement: {}, fonts: { load } },
      getComputedStyle: () => ({ getPropertyValue: () => "sans-serif" }),
      drawCard: (canvas, data) => drawn.push(data.name),
      solvedColors: (css) => css,
      t: (key) => key,
      announce: (text) => notices.push(text),
      snippetFor: "",
      showSnippet() {},
    },
  );
  return { ...api, nodes, callbacks, drawn, notices };
}
const theme = (name) => ({ brand: { name, keys: {} }, css: `/* ${name} */`, dtcg: { name } });

test("late PNG callbacks cannot replace the current export and PNG readiness is independent", async () => {
  const ui = setup();
  ui.renderOutputs(theme("old"));
  await new Promise(setImmediate);
  const oldTask = ui.task();
  ui.renderOutputs(theme("new"));
  ui.setOutputs(true);
  await new Promise(setImmediate);
  assert.equal(ui.nodes.get("t-download-css").download, "new.css");
  assert.equal(ui.nodes.get("t-download-json").download, "brand-new.tokens.json");
  assert.equal(ui.nodes.get("t-download-css").attributes.has("aria-disabled"), false);
  assert.equal(ui.nodes.get("t-download-png").attributes.get("aria-disabled"), "true");
  ui.callbacks[1](new Blob(["new image"]));
  assert.equal(await ui.task(), true);
  const href = ui.nodes.get("t-download-png").href;
  ui.callbacks[0](new Blob(["old image"]));
  assert.equal(await oldTask, false);
  assert.equal(ui.nodes.get("t-download-png").download, "new-brand.png");
  assert.equal(ui.nodes.get("t-download-png").href, href);
  assert.equal(ui.nodes.get("t-download-png").attributes.has("aria-disabled"), false);
});

test("a late font load cannot redraw an obsolete brand", async () => {
  const fonts = [deferred(), deferred()];
  let i = 0;
  const ui = setup(() => fonts[i++].promise);
  ui.renderOutputs(theme("old"));
  const oldTask = ui.task();
  ui.renderOutputs(theme("new"));
  fonts[1].resolve();
  await new Promise(setImmediate);
  await new Promise(setImmediate);
  ui.callbacks[0](new Blob(["new image"]));
  await ui.task();
  fonts[0].resolve();
  assert.equal(await oldTask, false);
  assert.deepEqual(ui.drawn, ["new"]);
});

test("failed image encoding offers retry without disabling CSS and JSON", async () => {
  const ui = setup();
  ui.renderOutputs(theme("brand"));
  ui.setOutputs(true);
  await new Promise(setImmediate);
  ui.callbacks[0](null);
  assert.equal(await ui.task(), false);
  assert.equal(ui.nodes.get("t-retry-png").hidden, false);
  assert.equal(ui.nodes.get("t-download-png").attributes.get("aria-disabled"), "true");
  assert.equal(ui.nodes.get("t-download-json").attributes.has("aria-disabled"), false);
  ui.renderOutputs(theme("brand"));
  await new Promise(setImmediate);
  ui.callbacks[1](new Blob(["retry image"]));
  assert.equal(await ui.task(), true);
  assert.equal(ui.nodes.get("t-retry-png").hidden, true);
});
