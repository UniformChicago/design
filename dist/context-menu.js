// Optional context actions using native popovers and a constructed stylesheet for CSP-safe positioning.
(() => {
  const mounts = new WeakMap();
  function mount(scope = document) {
    if (mounts.has(scope)) return mounts.get(scope);
    const abort = new AbortController();
    const cleanups = [];
    const listen = (node, event, handler, options = {}) =>
      node.addEventListener(event, handler, { signal: abort.signal, ...options });
    const menus = new Map();
    const openMenus = () => [...menus.values()].filter((state) => state.menu.matches(":popover-open"));
    // Light dismiss: a press anywhere outside the open menu and its trigger closes it, as does Escape.
    listen(
      document,
      "pointerdown",
      (event) => {
        for (const state of openMenus())
          if (!state.menu.contains(event.target) && !state.trigger?.contains(event.target)) state.close();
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
    for (const trigger of scope.querySelectorAll("[data-u-context-menu]")) {
      const menu = scope.querySelector(`#${CSS.escape(trigger.dataset.uContextMenu)}`);
      if (!menu || typeof menu.showPopover !== "function") continue;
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
        if (!rule) continue;
        state = { trigger: null, rule, menu };
        menus.set(menu, state);
        // The kit dismisses the menu itself rather than relying on the browser's light dismiss, whose
        // timing differs by engine: WebKit on iOS closes the popover on touch before the tap reaches the
        // trigger, so the trigger could never close its own menu.
        menu.popover = "manual";
        const items = () =>
          [...menu.querySelectorAll('[role="menuitem"]')].filter((item) => !item.disabled && !item.hidden);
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
            if (Math.abs(now.top - state.anchor.top) > 1 || Math.abs(now.left - state.anchor.left) > 1)
              close();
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
      if (trigger.hasAttribute("data-u-context-open")) trigger.hidden = false;
      const open = (event, keyboard = false, focus = true) => {
        if (event.shiftKey && event.type === "contextmenu") return;
        event.preventDefault();
        for (const other of menus.values()) other.close();
        state.trigger = trigger;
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
        // no room, so the menu never covers the trigger that toggles it.
        const place = (start, end, size, limit) =>
          start + size + 8 <= limit || end - size < 8 ? start : end - size;
        const x = keyboard
          ? place(anchor.left, anchor.right, box.width, innerWidth)
          : place(event.clientX, event.clientX, box.width, innerWidth);
        const y = keyboard
          ? place(anchor.bottom, anchor.top, box.height, innerHeight)
          : place(event.clientY, event.clientY, box.height, innerHeight);
        state.rule.style.left = `${Math.max(8, Math.min(x, innerWidth - box.width - 8))}px`;
        state.rule.style.top = `${Math.max(8, Math.min(y, innerHeight - box.height - 8))}px`;
        trigger.setAttribute("aria-expanded", "true");
        if (focus)
          [...menu.querySelectorAll('[role="menuitem"]')]
            .find((item) => !item.disabled && !item.hidden)
            ?.focus({ preventScroll: true });
      };
      listen(trigger, "contextmenu", (event) => {
        const keyboard = event.detail === 0 && event.clientX === 0 && event.clientY === 0;
        if (keyboard || !event.buttons || event.shiftKey) return open(event, keyboard);
        // macOS, Linux and touch long-press fire contextmenu while the pointer is still down; the
        // release would light-dismiss a popover opened now, so open once it has been handled.
        event.preventDefault();
        const release = new AbortController();
        const show = () => {
          release.abort();
          setTimeout(() => open(event));
        };
        for (const type of ["pointerup", "pointercancel"])
          listen(window, type, show, {
            capture: true,
            once: true,
            signal: AbortSignal.any([abort.signal, release.signal]),
          });
      });
      listen(trigger, "keydown", (event) => {
        if (event.key === "ContextMenu" || (event.shiftKey && event.key === "F10")) open(event, true);
      });
      if (trigger.hasAttribute("data-u-context-open")) {
        listen(trigger, "click", (event) => {
          if (state.trigger === trigger && menu.matches(":popover-open")) {
            event.preventDefault();
            state.close();
          } else
            open(event, true, event.detail === 0 || !globalThis.matchMedia?.("(pointer: coarse)").matches);
        });
      }
      cleanups.push(() => {
        trigger.removeAttribute("aria-haspopup");
        trigger.removeAttribute("aria-controls");
        trigger.removeAttribute("aria-expanded");
        if (trigger.hasAttribute("data-u-context-open")) trigger.hidden = true;
      });
    }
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
