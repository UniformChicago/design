// Sheet and drawer: moves each .u-sheet[id] into a dialog and opens it from its [data-u-sheet-open] openers
// (links to #id work without the script). On a phone the sheet opens at peek and the browser's scroll
// physics drag it on CSS scroll snap; once a drag settles the script reads where it rests: dismissed closes
// it, otherwise it is peek or expanded. Expanded (and the drawer on a wider screen) makes the rest of the page
// inert, so focus stays in the sheet; peek leaves the page usable. Escape, the Back button, a
// [data-u-sheet-close] button and, on a wider screen, a press on the scrim close it; focus returns to the
// opener. Fires uniform:sheet-close on the sheet. UniformInteractions.sheet(element, open) opens or closes a
// mounted sheet from code.
const sheets = new WeakMap();
const homes = new WeakMap();
api.sheet = (panel, open = true) => sheets.get(panel)?.(open);
register(
  "sheet",
  ".u-sheet[id]",
  (panel, { scope, listen, cleanups }) => {
    const doc = panel.ownerDocument;
    const win = doc.defaultView;
    const shell = doc.createElement("dialog");
    if (typeof shell.show !== "function") return;
    shell.className = "u-sheet__dialog";
    for (const name of ["aria-labelledby", "aria-label"])
      if (panel.hasAttribute(name)) shell.setAttribute(name, panel.getAttribute(name));
    const home = doc.createComment("u-sheet");
    homes.set(panel, home);
    panel.replaceWith(home);
    shell.append(panel);
    doc.body.append(shell);
    // Opening focuses the sheet's heading (or the sheet), a static start point that is not a control.
    const heading = doc.getElementById(panel.getAttribute("aria-labelledby") || "");
    const start = heading && panel.contains(heading) ? heading : panel;
    const madeFocusable = !start.hasAttribute("tabindex");
    if (madeFocusable) start.tabIndex = -1;
    const wide = win.matchMedia("(min-width: 48em)");
    const shut = new Set();
    let opener = null;
    let settle = 0;
    let rest = 0;
    let active = false;
    // History: opening adds one entry, so Back closes the sheet. Closing in any other way goes back over that
    // entry; until that Back has arrived (popstate) the sheet neither adds nor removes another one.
    let pendingBack = false;
    // Expanded: the rest of the page is inert. A dialog (or what holds one), a script, another sheet and the
    // toast region stay as they are, so a confirmation opened from the sheet and an Undo stay usable.
    const keep = (node) =>
      node === shell ||
      node.inert ||
      node.matches("script, dialog, .u-toaster, .u-sheet__dialog") ||
      !!node.querySelector("dialog");
    const trap = (on) => {
      shut.forEach((node) => (node.inert = false));
      shut.clear();
      if (on)
        for (const node of doc.body.children)
          if (!keep(node)) {
            node.inert = true;
            shut.add(node);
          }
    };
    const state = (value) => {
      panel.dataset.uState = value;
      trap(value === "expanded");
    };
    const peekTop = () =>
      Math.max(0, panel.offsetTop - (parseFloat(win.getComputedStyle(shell, "::after").height) || 0));
    const rested = () => {
      if (wide.matches) return state("expanded");
      shell.scrollTop = rest = peekTop();
      state("peek");
    };
    const open = (from) => {
      if (shell.open) return;
      opener = from || doc.activeElement;
      active = true;
      shell.show();
      if (!pendingBack) win.history.pushState({ uSheet: panel.id }, "");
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
      if (!popped && !pendingBack && win.history.state?.uSheet === panel.id) {
        pendingBack = true;
        win.history.back();
      }
      if (opener?.isConnected) opener.focus({ preventScroll: true });
      panel.dispatchEvent(new CustomEvent("uniform:sheet-close", { bubbles: true }));
    };
    const close = (popped = false) => {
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
      if (shell.open && win.history.state?.uSheet !== panel.id) close(true);
    });
    listen(shell, "keydown", (event) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      close();
    });
    listen(shell, "click", (event) => {
      if (event.target === shell && wide.matches) close();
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
    // Crossing 48em while open: a drawer becomes a sheet at peek, a sheet becomes the expanded drawer.
    listen(wide, "change", () => shell.open && rested());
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
      home.replaceWith(panel);
      shell.remove();
      if (madeFocusable) start.removeAttribute("tabindex");
      delete panel.dataset.uState;
      delete panel.dataset.uReady;
      sheets.delete(panel);
    });
    panel.dataset.uReady = "";
  },
  (panel) => {
    const shell = panel.parentElement;
    homes.get(panel)?.replaceWith(panel);
    if (shell?.matches(".u-sheet__dialog")) shell.remove();
  },
);
