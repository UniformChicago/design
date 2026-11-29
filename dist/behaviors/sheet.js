// Uniform behavior "sheet": load it after behaviors/core.js.
(function (root) {
  const part = root.UniformInteractions?.[Symbol.for("uniform.part")];
  if (!part) {
    const error = new Error("behaviors/sheet.js needs behaviors/core.js, loaded before it; nothing was set up");
    (root.UniformErrors ??= []).push({ component: "sheet", error });
    return console.error("Uniform: sheet failed: " + error.message);
  }
  part((guard, translate, register, strings, api) => {
    strings({ "sheet.handle": "Expand sheet", "sheet.close": "Close" });
    const sheets = new WeakMap();
    const homes = new WeakMap();
    api.sheet = (panel, open = true) => sheets.get(panel)?.(open);
    register(
      "sheet",
      ".u-sheet[id]",
      (panel, { scope, options, listen, cleanups }) => {
        const doc = panel.ownerDocument;
        const win = doc.defaultView;
        const shell = doc.createElement("dialog");
        if (typeof shell.show !== "function") return;
        const t = translate(panel, options);
        const inline = panel.classList.contains("u-sheet--inline");
        const wide = win.matchMedia(`(min-width: ${panel.dataset.uSheetInlineFrom || "48em"})`);
        shell.className = "u-sheet__dialog";
        for (const name of ["aria-labelledby", "aria-label"])
          if (panel.hasAttribute(name)) shell.setAttribute(name, panel.getAttribute(name));
        const wrap = () => {
          if (shell.contains(panel)) return;
          if (inline) panel.replaceWith(shell);
          shell.append(panel);
        };
        const unwrap = () => {
          if (inline && shell.contains(panel)) shell.replaceWith(panel);
        };
        if (inline) {
          if (!wide.matches) wrap();
        } else {
          const home = doc.createComment("u-sheet");
          homes.set(panel, home);
          panel.replaceWith(home);
          wrap();
          doc.body.append(shell);
        }
        const SVG = "http://www.w3.org/2000/svg";
        const handle = doc.createElement("button");
        handle.type = "button";
        handle.className = "u-sheet__handle";
        handle.setAttribute("aria-label", t("sheet.handle"));
        handle.setAttribute("aria-expanded", "false");
        panel.prepend(handle);
        let made = null;
        const header = panel.querySelector(":scope > .u-overlay__header");
        if (!panel.querySelector(".u-sheet__close, .u-overlay__close")) {
          made = doc.createElement("button");
          made.type = "button";
          made.className = header
            ? "u-icon-button u-overlay__close"
            : "u-icon-button u-icon-button--overlay u-sheet__close";
          made.setAttribute("data-u-sheet-close", "");
          made.setAttribute("aria-label", t("sheet.close"));
          const icon = doc.createElementNS(SVG, "svg");
          const path = doc.createElementNS(SVG, "path");
          icon.setAttribute("viewBox", "0 0 24 24");
          icon.setAttribute("aria-hidden", "true");
          path.setAttribute("d", "M18 6L6 18M6 6l12 12");
          icon.append(path);
          made.append(icon);
          if (header) header.append(made);
          else handle.after(made);
        }
        const heading = doc.getElementById(panel.getAttribute("aria-labelledby") || "");
        const start = heading && panel.contains(heading) ? heading : panel;
        const madeFocusable = !start.hasAttribute("tabindex");
        if (madeFocusable) start.tabIndex = -1;
        const shut = new Set();
        let opener = null;
        let shown = false;
        let quiet = false;
        let settle = 0;
        let rest = 0;
        let active = false;
        let pendingBack = false;
        const keep = (node) => node.inert || node.matches("head, script, dialog, .u-toaster, .u-sheet__dialog");
        const shutDown = (node) => {
          if (keep(node)) return;
          if (node.querySelector("dialog")) return [...node.children].forEach(shutDown);
          node.inert = true;
          shut.add(node);
        };
        const trap = (on) => {
          shut.forEach((node) => (node.inert = false));
          shut.clear();
          if (on)
            for (let node = shell; node.parentElement && node !== doc.documentElement; node = node.parentElement)
              for (const other of node.parentElement.children) if (other !== node) shutDown(other);
        };
        const state = (value) => {
          panel.dataset.uState = value;
          handle.setAttribute("aria-expanded", String(value === "expanded"));
          trap(value === "expanded");
        };
        const plain = () => inline && wide.matches;
        const peekTop = () =>
          Math.max(0, panel.offsetTop - (parseFloat(win.getComputedStyle(shell, "::after").height) || 0));
        const rested = () => {
          if (wide.matches) return state("expanded");
          shell.scrollTop = rest = peekTop();
          state("peek");
        };
        const open = (from) => {
          if (inline) shown = true;
          if (shell.open || plain()) return;
          wrap();
          opener = from || doc.activeElement;
          active = true;
          shell.show();
          if (!inline && !pendingBack) win.history.pushState({ uSheet: panel.id }, "");
          rested();
          start.focus({ preventScroll: true });
          root.requestAnimationFrame(guard("sheet", () => shell.open && rested()));
        };
        const closed = (popped) => {
          if (!active || shell.open) return;
          active = false;
          root.clearTimeout(settle);
          trap(false);
          delete panel.dataset.uState;
          handle.setAttribute("aria-expanded", "false");
          if (quiet) return;
          if (!popped && !pendingBack && win.history.state?.uSheet === panel.id) {
            pendingBack = true;
            win.history.back();
          }
          if (opener?.isConnected) opener.focus({ preventScroll: true });
          panel.dispatchEvent(new CustomEvent("uniform:sheet-close", { bubbles: true }));
        };
        const close = (popped = false) => {
          if (inline) shown = false;
          if (shell.open) shell.close();
          closed(popped);
        };
        sheets.set(panel, (want) => (want ? open() : close()));
        listen(shell, "close", () => closed(false));
        listen(win, "popstate", () => {
          if (pendingBack) {
            pendingBack = false;
            if (shell.open) win.history.pushState({ uSheet: panel.id }, "");
            return;
          }
          if (!inline && shell.open && win.history.state?.uSheet !== panel.id) close(true);
        });
        listen(shell, "keydown", (event) => {
          if (event.key !== "Escape") return;
          event.preventDefault();
          close();
        });
        listen(shell, "click", (event) => {
          if (event.target === shell && wide.matches && !inline) close();
          if (event.target.closest?.("[data-u-sheet-close]")) close();
        });
        listen(shell, "scroll", () => {
          if (wide.matches || !shell.open || Math.abs(shell.scrollTop - rest) < 2) return;
          panel.dataset.uState = "dragging";
          root.clearTimeout(settle);
          settle = root.setTimeout(
            guard("sheet", () => {
              rest = shell.scrollTop;
              if (rest <= 1) return close();
              state(rest >= (peekTop() + panel.offsetTop) / 2 ? "expanded" : "peek");
            }),
            120,
          );
        });
        listen(handle, "click", () => {
          if (wide.matches || !shell.open) return;
          const expanded = panel.dataset.uState === "expanded";
          shell.scrollTo({
            top: expanded ? peekTop() : panel.offsetTop,
            behavior: root.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
          });
        });
        listen(wide, "change", () => {
          if (!inline) return shell.open && rested();
          if (wide.matches) {
            const was = shown;
            quiet = true;
            close();
            quiet = false;
            shown = was;
            unwrap();
          } else {
            wrap();
            if (shown) open();
          }
        });
        const openers = [...scope.querySelectorAll(`[data-u-sheet-open="${CSS.escape(panel.id)}"]`)];
        const closers = [...panel.querySelectorAll("[data-u-sheet-close]")];
        for (const button of openers)
          listen(button, "click", (event) => {
            event.preventDefault();
            open(button);
          });
        const hidden = [...openers, ...closers].filter((element) => element.hidden);
        hidden.forEach((element) => (element.hidden = false));
        cleanups.push(() => {
          close();
          trap(false);
          hidden.forEach((element) => (element.hidden = true));
          handle.remove();
          made?.remove();
          if (inline) unwrap();
          else homes.get(panel)?.replaceWith(panel);
          shell.remove();
          homes.delete(panel);
          if (madeFocusable) start.removeAttribute("tabindex");
          delete panel.dataset.uState;
          delete panel.dataset.uReady;
          sheets.delete(panel);
        });
        panel.dataset.uReady = "";
      },
      (panel) => {
        const shell = panel.parentElement;
        if (!shell?.matches(".u-sheet__dialog")) return;
        if (homes.has(panel)) homes.get(panel).replaceWith(panel);
        else shell.replaceWith(panel);
        shell.remove();
        panel.querySelector(".u-sheet__handle")?.remove();
      },
    );
  });
})(globalThis);
