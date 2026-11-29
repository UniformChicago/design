// Sheet and drawer: moves each .u-sheet[id] into a dialog and opens it from its [data-u-sheet-open] openers
// (links to #id work without the script). On a phone the sheet opens at peek and the browser's scroll
// physics drag it on CSS scroll snap; once a drag settles the script reads where it rests: dismissed closes
// it, otherwise it is peek or expanded. Expanded (and the drawer on a wider screen) makes the rest of the page
// inert, so focus stays in the sheet; peek leaves the page usable. Escape, the Back button, a
// [data-u-sheet-close] button and, on a wider screen, a press on the scrim close it; focus returns to the
// opener. Fires uniform:sheet-close on the sheet. UniformInteractions.sheet(element, open) opens or closes a
// mounted sheet from code. The script adds the grab handle (a real button: a tap toggles peek and expanded)
// and, unless the section has its own .u-sheet__close or .u-overlay__close, a close icon button (in the
// section's .u-overlay__header when it has one).
// A section with u-sheet--inline is a panel of the page on a wider screen and a sheet on a phone: it is
// wrapped in its dialog, where it is written, only below 48em (or below the width its data-u-sheet-inline-from
// names, such as 64em for a layout that is a phone's up to a tablet), and opening it from code on a wider
// screen does nothing. It adds no history entry, so Back leaves the page as it would without the sheet.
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
    // A sheet moves into a dialog on the page's body. An inline one is wrapped where it is written, and only
    // on a phone.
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
    // The grab handle and the close button, built from DOM nodes. The handle is first, so the close button
    // (which sits in the same bar, sticky at its end) follows it.
    const SVG = "http://www.w3.org/2000/svg";
    const handle = doc.createElement("button");
    handle.type = "button";
    handle.className = "u-sheet__handle";
    handle.setAttribute("aria-label", t("sheet.handle"));
    handle.setAttribute("aria-expanded", "false");
    panel.prepend(handle);
    let made = null;
    // A section with the family header (.u-overlay__header) gets its close control there, at the inline end.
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
    // Opening focuses the sheet's heading (or the sheet), a static start point that is not a control.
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
    // History: opening adds one entry, so Back closes the sheet. Closing in any other way goes back over that
    // entry; until that Back has arrived (popstate) the sheet neither adds nor removes another one.
    let pendingBack = false;
    // Expanded: the rest of the page is inert. A dialog (or what holds one), a script, another sheet and the
    // toast region stay as they are, so a confirmation opened from the sheet and an Undo stay usable.
    const keep = (node) => node.inert || node.matches("head, script, dialog, .u-toaster, .u-sheet__dialog");
    // What holds a dialog stays reachable only along the path to it: its other children are shut as well.
    const shutDown = (node) => {
      if (keep(node)) return;
      if (node.querySelector("dialog")) return [...node.children].forEach(shutDown);
      node.inert = true;
      shut.add(node);
    };
    const trap = (on) => {
      shut.forEach((node) => (node.inert = false));
      shut.clear();
      // Everything beside the sheet and beside each of its ancestors, up to the page.
      if (on)
        for (let node = shell; node.parentElement && node !== doc.documentElement; node = node.parentElement)
          for (const other of node.parentElement.children) if (other !== node) shutDown(other);
    };
    const state = (value) => {
      panel.dataset.uState = value;
      handle.setAttribute("aria-expanded", String(value === "expanded"));
      trap(value === "expanded");
    };
    // Inline on a wider screen: the section is a panel of the page and there is no sheet to show.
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
      // WebKit scrolls the dialog to the content its opening focused, after this; place it again once.
      root.requestAnimationFrame(guard("sheet", () => shell.open && rested()));
    };
    // Runs once per close, whichever way it closed; popped says Back already removed the entry.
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
        // Reopened before our Back arrived: it took the entry, so the open sheet gets a new one.
        if (shell.open) win.history.pushState({ uSheet: panel.id }, "");
        return;
      }
      // Only the sheet whose entry Back removed closes: with sheets open over each other, the one below keeps
      // its own entry, which is now the current one.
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
    // The grab handle: a tap toggles peek and expanded, as the iOS grabber does.
    listen(handle, "click", () => {
      if (wide.matches || !shell.open) return;
      const expanded = panel.dataset.uState === "expanded";
      shell.scrollTo({
        top: expanded ? peekTop() : panel.offsetTop,
        behavior: root.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
      });
    });
    // Crossing 48em while open: a drawer becomes a sheet at peek, a sheet becomes the expanded drawer. An
    // inline sheet is unwrapped on a wider screen, and wrapped and reopened (if it was open) on a phone.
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
