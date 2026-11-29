import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { mountToastExample } from "../../site/toast-example.js";
import { componentCases, renderComponentDemo } from "../../build/component-demo.mjs";

class Button extends EventTarget {
  constructor(id) {
    super();
    this.id = id;
    this.dataset = {};
  }
}

test("the external toast integration owns Undo and removes listeners and live notices on disposal", () => {
  const archive = new Button("toast-archive");
  const near = new Button("toast-copy-link");
  const status = { textContent: "Listing is active." };
  const records = [];
  const changes = [];
  const scope = {
    querySelector: (selector) => (selector === "#toast-status" ? status : null),
    querySelectorAll: () => [archive, near],
  };
  const dispose = mountToastExample(scope, {
    onChange: (text) => changes.push(text),
    toast: (message, options) => {
      const record = { message, options, closed: false };
      records.push(record);
      return {
        close: () => {
          record.closed = true;
          options.onclose();
        },
      };
    },
  });
  archive.dispatchEvent(new Event("click"));
  assert.equal(status.textContent, "Listing archived.");
  records[0].options.undo();
  assert.equal(status.textContent, "Listing restored to active.");
  near.dispatchEvent(new Event("click"));
  assert.equal(records[1].message, "Nearby preview notice. Nothing was copied.");
  assert.equal(records[1].options.placement, "near");
  assert.equal(records[1].options.near, near);
  const lastChange = changes.length;
  dispose();
  assert.ok(records.every((record) => record.closed));
  records[0].options.undo();
  archive.dispatchEvent(new Event("click"));
  assert.equal(changes.length, lastChange);
  assert.equal(records.length, 2);
});

test("every exported toast case uses the same copyable external integration, with no inline script", () => {
  const source = readFileSync(new URL("../../site/toast-example.js", import.meta.url), "utf8");
  for (const { html } of componentCases("toast").values()) {
    const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)];
    assert.equal(scripts.length, 1);
    assert.match(scripts[0][1], /src="toast-example.js"/);
    assert.equal(scripts[0][2], "");
  }
  const page = renderComponentDemo("toast", "Toast", "", (text) => text);
  const exported = page
    .match(/<code id="toast-demo-js">([\s\S]*?)<\/code>/)[1]
    .replaceAll("&quot;", '"')
    .replaceAll("&gt;", ">")
    .replaceAll("&lt;", "<")
    .replaceAll("&amp;", "&");
  assert.equal(exported, source);
});
