// Optional context actions using native popovers and a constructed stylesheet for CSP-safe positioning.
(() => {
  // guard:begin (kept equal in every behavior file; see docs/debugging.md)
  const guard = (name, fn, undo) =>
    function (...args) {
      const fail = (error) => {
        const list = (globalThis.UniformErrors ??= []);
        if (!list.some((e) => e.component == name && e.error?.name == error?.name)) {
          console.error(`Uniform: ${name} failed`, error);
          list.push({ component: name, error });
        }
        try {
          undo?.(...args);
        } catch {}
      };
      try {
        const result = fn.apply(this, args);
        return result?.then ? result.catch(fail) : result;
      } catch (error) {
        fail(error);
      }
    };
  const script = globalThis.document?.currentScript?.src;
  if (
    script &&
    (/[?&]u-debug(=|&|$)/.test(location.search) || globalThis.document.documentElement.dataset.uDebug != null)
  )
    import(new URL("debug.js", script));
  // guard:end
  const HOLD_MS = 500;
  const SLOP = 10;
  const SETTLE_MS = 600;
  const mounts = new WeakMap();
  function mount(scope = document) {
    if (mounts.has(scope)) return mounts.get(scope);
    const abort = new AbortController();
    const cleanups = [];
    const listen = (node, event, handler, options = {}) =>
      node.addEventListener(event, guard("context-menu", handler), { signal: abort.signal, ...options });
    const menus = new Map();
    const openMenus = () => [...menus.values()].filter((state) => state.menu.matches(":popover-open"));
    // Swallows the next click (only inside `within` when given) so a press that did something else, such as
    // dismissing a menu or ending a long press, never also activates what lies under the finger. With
    // `ms` the guard ends after that time; without, after the press that follows ends.
    const swallowClick = (within, ms) => {
      const stop = new AbortController();
      const signal = AbortSignal.any([abort.signal, stop.signal]);
      const end = () => stop.abort();
      listen(
        window,
        "click",
        (event) => {
          if (within && !within.contains(event.target)) return;
          event.preventDefault();
          event.stopPropagation();
          end();
        },
        { capture: true, signal },
      );
      if (ms) return setTimeout(end, ms);
      for (const name of ["pointerdown", "pointercancel"])
        listen(window, name, end, { capture: true, signal });
      listen(window, "pointerup", () => setTimeout(end, 300), { capture: true, signal });
    };
    // Light dismiss: a press anywhere outside the open menu and its trigger closes it, as does Escape.
    listen(
      document,
      "pointerdown",
      (event) => {
        const outside = openMenus().filter(
          (state) => !state.menu.contains(event.target) && !state.trigger?.contains(event.target),
        );
        outside.forEach((state) => state.close());
        if (outside.length) swallowClick();
      },
      { capture: true },
    );
    listen(document, "keydown", (event) => {
      if (event.key !== "Escape") return;
      for (const state of openMenus()) {
        event.preventDefault();
        state.close(true);
      }
    });
    scope.querySelectorAll("[data-u-context-menu]").forEach(
      guard(
        "context-menu",
        (trigger) => {
          const menu = scope.querySelector(`#${CSS.escape(trigger.dataset.uContextMenu)}`);
          if (!menu || typeof menu.showPopover !== "function") return;
          let state = menus.get(menu);
          if (!state) {
            // Positions live in a constructed stylesheet: CSP-safe (no inline styles) and it never mutates a
            // linked stylesheet, which browsers may share between documents.
            let sheet, rule;
            try {
              sheet = new CSSStyleSheet();
              rule = sheet.cssRules[sheet.insertRule(`#${CSS.escape(menu.id)} {}`)];
              document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
            } catch {
              /* Without constructed stylesheets the browser menu stays available. */
            }
            if (!rule) return;
            state = { trigger: null, rule, menu };
            menus.set(menu, state);
            // The kit dismisses the menu itself rather than relying on the browser's light dismiss, whose
            // timing differs by engine: WebKit on iOS closes the popover on touch before the tap reaches the
            // trigger, so the trigger could never close its own menu.
            menu.popover = "manual";
            const items = () =>
              [...menu.querySelectorAll('[role="menuitem"]')].filter(
                (item) => !item.disabled && !item.hidden,
              );
            const close = (restore = false) => {
              if (menu.matches(":popover-open")) menu.hidePopover();
              state.trigger?.setAttribute("aria-expanded", "false");
              if (restore && state.trigger?.isConnected) state.trigger.focus({ preventScroll: true });
            };
            state.close = close;
            listen(menu, "keydown", (event) => {
              const enabled = items();
              const index = enabled.indexOf(document.activeElement);
              let next;
              if (event.key === "ArrowDown") next = (index + 1) % enabled.length;
              if (event.key === "ArrowUp") next = (index - 1 + enabled.length) % enabled.length;
              if (event.key === "Home") next = 0;
              if (event.key === "End") next = enabled.length - 1;
              if (next !== undefined) {
                event.preventDefault();
                enabled[next]?.focus();
              }
              if (event.key === "Escape") {
                event.preventDefault();
                event.stopPropagation();
                close(true);
              }
              if (event.key === "Tab") close(true);
            });
            listen(menu, "click", (event) => {
              const item = event.target.closest('[role="menuitem"]');
              if (!item || item.disabled || !state.trigger) return;
              const origin = state.trigger;
              close(true);
              origin.dispatchEvent(
                new CustomEvent("uniform:context-action", {
                  bubbles: true,
                  detail: { action: item.dataset.uContextAction, trigger: origin },
                }),
              );
            });
            // Native light-dismiss preserves the new click target rather than stealing its focus.
            listen(menu, "toggle", (event) => {
              if (event.newState === "closed") state.trigger?.setAttribute("aria-expanded", "false");
            });
            // The menu is fixed to the viewport, so it closes once a scroll moves its trigger. Scroll events
            // that leave the trigger in place (WebKit fires one during a tap) keep it open.
            listen(
              document,
              "scroll",
              (event) => {
                if (!menu.matches(":popover-open") || menu.contains(event.target) || !state.anchor) return;
                const now = state.trigger.getBoundingClientRect();
                if (Math.abs(now.top - state.anchor.top) > 1 || Math.abs(now.left - state.anchor.left) > 1) {
                  // Opening and lifting the finger can scroll the page; just after either, re-anchor.
                  if (Date.now() < (state.settleUntil || 0)) state.anchor = now;
                  else close();
                }
              },
              { capture: true },
            );
            listen(window, "resize", () => close());
            cleanups.push(() => {
              close();
              document.adoptedStyleSheets = document.adoptedStyleSheets.filter((item) => item !== sheet);
            });
          }
          trigger.setAttribute("aria-haspopup", "menu");
          trigger.setAttribute("aria-controls", menu.id);
          // A touch or pen press held for HOLD_MS opens the menu while the finger is still down; moving more
          // than SLOP or lifting first is a tap or a scroll and leaves the menu closed.
          let hold = null;
          const open = ({ x, y }, { keyboard = false, focus = true, gap = 0 } = {}) => {
            for (const other of menus.values()) other.close();
            state.trigger = trigger;
            state.settleUntil = Date.now() + SETTLE_MS;
            trigger.dispatchEvent(
              new CustomEvent("uniform:context-open", { bubbles: true, detail: { menu, trigger } }),
            );
            state.rule.style.left = "0px";
            state.rule.style.top = "0px";
            menu.showPopover();
            const box = menu.getBoundingClientRect();
            const anchor = trigger.getBoundingClientRect();
            state.anchor = anchor;
            // Open below and to the right of the anchor (or pointer); flip to the other side when there is
            // no room, so the menu never covers the trigger that toggles it. A held finger keeps a gap so the
            // menu does not open under it.
            const place = (start, end, size, limit) =>
              start + size + 8 <= limit || end - size < 8 ? start : end - size;
            const left = keyboard
              ? place(anchor.left, anchor.right, box.width, innerWidth)
              : place(x, x, box.width, innerWidth);
            const top = keyboard
              ? place(anchor.bottom, anchor.top, box.height, innerHeight)
              : place(y + gap, y - gap, box.height, innerHeight);
            state.rule.style.left = `${Math.max(8, Math.min(left, innerWidth - box.width - 8))}px`;
            state.rule.style.top = `${Math.max(8, Math.min(top, innerHeight - box.height - 8))}px`;
            trigger.setAttribute("aria-expanded", "true");
            if (focus)
              [...menu.querySelectorAll('[role="menuitem"]')]
                .find((item) => !item.disabled && !item.hidden)
                ?.focus({ preventScroll: true });
          };
          const fire = () => {
            if (!hold || hold.fired) return;
            clearTimeout(hold.timer);
            hold.fired = true;
            open({ x: hold.x, y: hold.y }, { gap: 16 });
          };
          const endHold = () => {
            const held = hold;
            hold = null;
            if (!held) return;
            clearTimeout(held.timer);
            if (!held.fired) return;
            state.settleUntil = Date.now() + SETTLE_MS;
            swallowClick(trigger, 400);
          };
          listen(trigger, "pointerdown", (event) => {
            if (event.pointerType === "mouse" || event.isPrimary === false) return;
            clearTimeout(hold?.timer);
            hold = { x: event.clientX, y: event.clientY, fired: false };
            hold.timer = setTimeout(guard("context-menu", fire), HOLD_MS);
          });
          listen(trigger, "pointermove", (event) => {
            if (hold && !hold.fired && Math.hypot(event.clientX - hold.x, event.clientY - hold.y) > SLOP) {
              clearTimeout(hold.timer);
              hold = null;
            }
          });
          listen(trigger, "pointerup", endHold);
          listen(trigger, "pointercancel", endHold);
          listen(trigger, "contextmenu", (event) => {
            // Shift + right-click keeps the browser's own menu.
            if (event.shiftKey) return;
            event.preventDefault();
            // Touch browsers that raise contextmenu for a long press only bring the same moment forward.
            if (hold) return fire();
            const keyboard = event.detail === 0 && event.clientX === 0 && event.clientY === 0;
            open({ x: event.clientX, y: event.clientY }, { keyboard });
          });
          listen(trigger, "keydown", (event) => {
            if (event.key === "ContextMenu" || (event.shiftKey && event.key === "F10")) {
              event.preventDefault();
              open({ x: 0, y: 0 }, { keyboard: true });
            }
          });
          if (trigger.hasAttribute("data-u-context-open")) {
            listen(trigger, "click", (event) => {
              if (state.trigger === trigger && menu.matches(":popover-open")) {
                event.preventDefault();
                state.close();
              } else
                open(
                  { x: 0, y: 0 },
                  {
                    keyboard: true,
                    focus: event.detail === 0 || !globalThis.matchMedia?.("(pointer: coarse)").matches,
                  },
                );
            });
          }
          if (trigger.hasAttribute("data-u-context-open")) trigger.hidden = false;
          cleanups.push(() => {
            clearTimeout(hold?.timer);
            trigger.removeAttribute("aria-haspopup");
            trigger.removeAttribute("aria-controls");
            trigger.removeAttribute("aria-expanded");
            if (trigger.hasAttribute("data-u-context-open")) trigger.hidden = true;
          });
        },
        (trigger) => {
          for (const name of ["aria-haspopup", "aria-controls", "aria-expanded"])
            trigger.removeAttribute(name);
          if (trigger.hasAttribute("data-u-context-open")) trigger.hidden = true;
        },
      ),
    );
    const dispose = () => {
      abort.abort();
      cleanups.forEach((fn) => fn());
      mounts.delete(scope);
    };
    mounts.set(scope, dispose);
    return dispose;
  }
  globalThis.UniformContextMenu = Object.freeze({ mount });
})();
