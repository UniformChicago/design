import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

function harness({ supported = true } = {}) {
  const doc = new EventTarget();
  class Element extends EventTarget {
    attrs = {};
    dataset = {};
    hidden = false;
    isConnected = true;
    setAttribute(key, value) {
      this.attrs[key] = value;
    }
    removeAttribute(key) {
      delete this.attrs[key];
    }
    hasAttribute(key) {
      return key in this.attrs;
    }
    focus() {
      doc.activeElement = this;
    }
    getBoundingClientRect() {
      return { left: 30, right: 74, top: 36, bottom: 80, width: 220, height: 140 };
    }
    contains(target) {
      return target === this;
    }
  }
  const trigger = new Element();
  trigger.dataset.uContextMenu = "actions";
  trigger.attrs["data-u-context-open"] = "";
  trigger.hidden = true;
  const menu = new Element();
  menu.id = "actions";
  menu.open = false;
  menu.matches = () => menu.open;
  menu.contains = (target) => items.includes(target);
  menu.showPopover = supported
    ? () => {
        menu.open = true;
      }
    : undefined;
  menu.hidePopover = () => {
    menu.open = false;
  };
  const items = [new Element(), new Element(), new Element()];
  items[1].disabled = true;
  items.forEach((item, index) => {
    item.dataset.uContextAction = String(index);
    item.closest = () => item;
  });
  menu.querySelectorAll = () => items;
  class CSSStyleSheet {
    cssRules = [];
    insertRule() {
      this.cssRules.push({ style: {} });
      return this.cssRules.length - 1;
    }
  }
  doc.adoptedStyleSheets = [];
  doc.querySelectorAll = () => [trigger];
  doc.querySelector = () => menu;
  const win = new EventTarget();
  const scope = {
    document: doc,
    window: win,
    innerWidth: 320,
    innerHeight: 240,
    URL,
    AbortController,
    AbortSignal,
    setTimeout,
    clearTimeout,
    CustomEvent,
    CSS: { escape: (value) => value },
    CSSStyleSheet,
  };
  vm.runInNewContext(
    readFileSync(new URL("../../interactions/context-menu.js", import.meta.url), "utf8"),
    scope,
  );
  const dispatch = (target, type, values = {}) => {
    const event = new Event(type, { cancelable: true });
    Object.entries(values).forEach(([key, value]) => Object.defineProperty(event, key, { value }));
    target.dispatchEvent(event);
    return event;
  };
  return {
    doc,
    win,
    menu,
    trigger,
    items,
    get sheet() {
      return doc.adoptedStyleSheets[0];
    },
    dispatch,
    api: scope.UniformContextMenu,
  };
}
test("context menu flips away from the viewport edge, skips disabled actions and restores keyboard focus", () => {
  const h = harness();
  const dispose = h.api.mount(h.doc);
  assert.equal(h.api.mount(h.doc), dispose);
  assert.equal(h.trigger.hidden, false);
  const event = h.dispatch(h.trigger, "contextmenu", { clientX: 310, clientY: 235 });
  assert.equal(event.defaultPrevented, true);
  assert.equal(h.menu.open, true);
  // No room below or right of the pointer, so the menu opens above and to its left, ending at it (then
  // kept 8px inside the viewport).
  assert.equal(h.sheet.cssRules[0].style.left, "90px");
  assert.equal(h.sheet.cssRules[0].style.top, "92px");
  assert.equal(h.doc.activeElement, h.items[0]);
  h.dispatch(h.menu, "keydown", { key: "ArrowDown" });
  assert.equal(h.doc.activeElement, h.items[2]);
  h.dispatch(h.menu, "keydown", { key: "Escape" });
  assert.equal(h.menu.open, false);
  assert.equal(h.doc.activeElement, h.trigger);
  assert.equal(h.trigger.attrs.style, undefined);
  dispose();
  assert.equal(h.doc.adoptedStyleSheets.length, 0, "dispose removes the position sheet");
  assert.equal(h.trigger.hidden, true);
  assert.equal(h.dispatch(h.trigger, "contextmenu").defaultPrevented, false);
});
test("context actions retain their origin and native menus survive unsupported hosts and Shift-right-click", () => {
  const h = harness();
  const dispose = h.api.mount(h.doc);
  let action;
  h.trigger.addEventListener("uniform:context-action", (event) => {
    action = event.detail;
  });
  assert.equal(h.dispatch(h.trigger, "contextmenu", { shiftKey: true }).defaultPrevented, false);
  h.dispatch(h.trigger, "keydown", { key: "F10", shiftKey: true });
  h.dispatch(h.menu, "click", { target: h.items[2] });
  assert.equal(action.action, "2");
  assert.equal(action.trigger, h.trigger);
  assert.equal(h.menu.open, false);
  dispose();
  const fallback = harness({ supported: false });
  fallback.api.mount(fallback.doc);
  assert.equal(fallback.dispatch(fallback.trigger, "contextmenu").defaultPrevented, false);
  assert.equal(fallback.trigger.hidden, true);
});
test("a right-click opens the menu while the button is still held", () => {
  const h = harness();
  const dispose = h.api.mount(h.doc);
  const event = h.dispatch(h.trigger, "contextmenu", { clientX: 40, clientY: 50, buttons: 2 });
  assert.equal(event.defaultPrevented, true);
  assert.equal(h.menu.open, true, "opens on press, not on release");
  assert.equal(h.sheet.cssRules[0].style.left, "40px");
  assert.equal(h.doc.activeElement, h.items[0]);
  dispose();
});

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const touch = { pointerType: "touch", isPrimary: true, clientX: 40, clientY: 50 };

test("a touch held past the long-press delay opens the menu while the finger is down, without a click", async () => {
  const h = harness();
  const dispose = h.api.mount(h.doc);
  h.dispatch(h.trigger, "pointerdown", touch);
  assert.equal(h.menu.open, false, "a press that has just started is a tap so far");
  await wait(620);
  assert.equal(h.menu.open, true, "open while still held");
  assert.equal(h.doc.activeElement, h.items[0]);
  assert.equal(h.sheet.cssRules[0].style.left, "40px");
  assert.equal(h.sheet.cssRules[0].style.top, "66px", "kept clear of the finger");
  h.dispatch(h.trigger, "pointerup", touch);
  assert.equal(h.menu.open, true, "lifting the finger leaves it open");
  // The click that lifting would produce is swallowed so it cannot select the control under the menu.
  assert.equal(
    h.dispatch(h.win, "click", { target: h.items[0] }).defaultPrevented,
    false,
    "menu items stay usable",
  );
  const click = h.dispatch(h.win, "click", { target: h.trigger });
  assert.equal(click.defaultPrevented, true);
  dispose();
});

test("moving, lifting early or a mouse press never starts a long press", async () => {
  const h = harness();
  const dispose = h.api.mount(h.doc);
  h.dispatch(h.trigger, "pointerdown", touch);
  h.dispatch(h.trigger, "pointermove", { ...touch, clientY: 80 });
  await wait(620);
  assert.equal(h.menu.open, false, "a drag is a scroll");
  h.dispatch(h.trigger, "pointerdown", touch);
  h.dispatch(h.trigger, "pointerup", touch);
  await wait(620);
  assert.equal(h.menu.open, false, "a tap is a tap");
  h.dispatch(h.trigger, "pointerdown", { ...touch, pointerType: "mouse" });
  await wait(620);
  assert.equal(h.menu.open, false, "a held mouse button is not a long press");
  dispose();
});

test("a contextmenu event raised by a touch long press brings the same open forward", () => {
  const h = harness();
  const dispose = h.api.mount(h.doc);
  h.dispatch(h.trigger, "pointerdown", touch);
  const event = h.dispatch(h.trigger, "contextmenu", { clientX: 40, clientY: 50 });
  assert.equal(event.defaultPrevented, true);
  assert.equal(h.menu.open, true);
  dispose();
});

test("the menu is a manual popover that the trigger toggles and an outside press or Escape closes", () => {
  const h = harness();
  h.api.mount(h.doc);
  assert.equal(h.menu.popover, "manual", "browser light dismiss timing differs by engine");
  h.dispatch(h.trigger, "click", { detail: 1 });
  assert.equal(h.menu.open, true);
  h.dispatch(h.doc, "pointerdown", { target: h.trigger });
  assert.equal(h.menu.open, true, "a press on the trigger leaves the closing to its click");
  h.dispatch(h.trigger, "click", { detail: 1 });
  assert.equal(h.menu.open, false);
  assert.equal(h.trigger.attrs["aria-expanded"], "false");
  h.dispatch(h.trigger, "click", { detail: 1 });
  h.dispatch(h.doc, "pointerdown", { target: h.items[0] });
  assert.equal(h.menu.open, true, "a press inside the menu keeps it open");
  h.dispatch(h.doc, "pointerdown", { target: new EventTarget() });
  assert.equal(h.menu.open, false, "a press elsewhere closes it");
  h.dispatch(h.trigger, "click", { detail: 1 });
  h.dispatch(h.doc, "keydown", { key: "Escape" });
  assert.equal(h.menu.open, false);
  assert.equal(h.doc.activeElement, h.trigger, "Escape returns focus to the trigger");
});
