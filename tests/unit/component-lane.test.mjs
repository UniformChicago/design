import { test } from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { behaviorSource } from "../support/behaviors.mjs";
class Node extends EventTarget {
  constructor() {
    super();
    this.dataset = {};
    this.attributes = {};
    this.textContent = "";
  }
  getAttribute(name) {
    return this.attributes[name] ?? null;
  }
  setAttribute(name, value) {
    this.attributes[name] = String(value);
  }
  removeAttribute(name) {
    delete this.attributes[name];
  }
}
function mount(selector, element, extra = {}) {
  const scope = {
    querySelectorAll: (value) => (value === selector ? [element] : []),
    querySelector: () => null,
    ...extra,
  };
  const ctx = vm.createContext({
    document: scope,
    CSS: { escape: (value) => value },
    CustomEvent,
    Event,
    setTimeout,
    clearTimeout,
  });
  vm.runInContext(behaviorSource("interactions"), ctx);
  return { dispose: ctx.UniformInteractions.mount(scope), scope };
}
const tick = () => new Promise((resolve) => setTimeout(resolve, 5));
test("file reset clears metadata errors after native restoration, but canceled reset preserves them", async () => {
  const form = new Node(),
    field = new Node(),
    output = new Node();
  field.form = form;
  field.files = [];
  field.attributes = { "aria-describedby": "status", accept: ".pdf" };
  field.validationMessage = "";
  field.validity = { customError: false };
  field.setCustomValidity = (value) => {
    field.validationMessage = value;
    field.validity.customError = !!value;
  };
  output.attributes.role = "status";
  output.textContent = "Choose a document.";
  const { dispose } = mount("[data-u-file]", field, { querySelector: () => output });
  field.files = [{ name: "wrong.txt", type: "text/plain", size: 20 }];
  field.dispatchEvent(new Event("change"));
  const rejected = output.textContent;
  assert.equal(field.validity.customError, true);
  const cancel = new Event("reset", { cancelable: true });
  form.dispatchEvent(cancel);
  cancel.preventDefault();
  await tick();
  assert.equal(output.textContent, rejected);
  form.dispatchEvent(new Event("reset", { cancelable: true }));
  field.files = [];
  await tick();
  assert.equal(field.validity.customError, false);
  assert.equal(output.dataset.uState, "needed");
  assert.equal(output.textContent, "No file selected.");
  dispose();
  assert.equal(output.textContent, "Choose a document.");
  assert.equal(field.getAttribute("aria-invalid"), null);
});
test("slider readout and fill follow input/reset, with canceled reset and disposal respected", async () => {
  const form = new Node(),
    slider = new Node(),
    output = new Node();
  const props = new Map();
  slider.style = {
    getPropertyValue: (key) => props.get(key) || "",
    setProperty: (key, value) => props.set(key, value),
    removeProperty: (key) => props.delete(key),
  };
  slider.id = "amount";
  slider.min = "0";
  slider.max = "100";
  slider.value = "50";
  slider.form = form;
  output.attributes.for = "amount";
  output.value = "50";
  output.hidden = true;
  slider.ownerDocument = { querySelectorAll: () => [output] };
  const { dispose } = mount('input.u-slider[type="range"]', slider);
  slider.value = "80";
  slider.dispatchEvent(new Event("input"));
  assert.equal(output.value, "80");
  assert.equal(output.hidden, false);
  assert.equal(props.get("--u-slider-progress"), "80%");
  form.dispatchEvent(new Event("reset", { cancelable: true }));
  slider.value = "50";
  await tick();
  assert.equal(output.value, "50");
  assert.equal(props.get("--u-slider-progress"), "50%");
  const event = new Event("reset", { cancelable: true });
  form.dispatchEvent(event);
  event.preventDefault();
  slider.value = "70";
  await tick();
  assert.equal(output.value, "50");
  form.dispatchEvent(new Event("reset"));
  dispose();
  slider.value = "10";
  await tick();
  assert.equal(props.has("--u-slider-progress"), false);
  assert.equal(output.hidden, true);
  assert.equal(output.value, "50");
});
test("search clear does not mutate disabled/read-only values or run queued resets after disposal", async () => {
  const search = new Node(),
    input = new Node(),
    clear = new Node(),
    form = new Node();
  input.value = "Chicago";
  input.form = form;
  input.focus = () => {};
  clear.click = () => clear.dispatchEvent(new Event("click"));
  search.querySelector = (selector) => (selector === ".u-search__input" ? input : clear);
  const { dispose } = mount(".u-search", search);
  input.disabled = true;
  clear.click();
  assert.equal(input.value, "Chicago");
  input.disabled = false;
  input.readOnly = true;
  clear.click();
  assert.equal(input.value, "Chicago");
  input.readOnly = false;
  clear.click();
  assert.equal(input.value, "");
  input.value = "Evanston";
  form.dispatchEvent(new Event("reset"));
  dispose();
  await tick();
  assert.equal(clear.disabled, true);
  assert.equal(clear.hidden, true);
});
