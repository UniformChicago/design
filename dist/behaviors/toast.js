// Uniform behavior "toast": load it after behaviors/core.js.
(function (root) {
  const part = root.UniformInteractions?.[Symbol.for("uniform.part")];
  if (!part) {
    const error = new Error("behaviors/toast.js needs behaviors/core.js, loaded before it; nothing was set up");
    (root.UniformErrors ??= []).push({ component: "toast", error });
    return console.error("Uniform: toast failed: " + error.message);
  }
  part((guard, translate, register, strings, api) => {
    strings({ "toast.undo": "Undo", "toast.close": "Dismiss" });
    const toasts = [];
    let placedNear = null;
    const shown = (element) => !!element.getClientRects().length;
    function anchorOf(near) {
      for (let node = near; node; node = node.parentElement) if (node.isConnected && shown(node)) return node;
      return null;
    }
    function floor(region) {
      const doc = region.ownerDocument;
      let top = 0;
      for (const bar of doc.querySelectorAll(".u-shell-header")) {
        const position = root.getComputedStyle(bar).position;
        if (position === "sticky" || position === "fixed")
          top = Math.max(top, bar.getBoundingClientRect().bottom);
      }
      const offset = parseFloat(root.getComputedStyle(region).getPropertyValue("--u-overlay-offset-block-start"));
      return Math.max(16, top + 8, offset + 8 || 0);
    }
    const FOCUSABLE = "a[href],button,input,select,textarea,summary,[tabindex]";
    function place(region) {
      const doc = region.ownerDocument;
      const near = anchorOf(placedNear);
      if (!near || !root.matchMedia?.("(min-width: 40em)").matches) {
        delete region.dataset.uState;
        region.style.removeProperty("top");
        region.style.removeProperty("left");
        if (region.dataset.uToastPlacement?.startsWith("top-")) region.style.top = `${floor(region)}px`;
        return;
      }
      region.dataset.uState = "placed";
      const box = near.getBoundingClientRect();
      const height = root.visualViewport?.height ?? root.innerHeight;
      const width = Math.min(448, doc.documentElement.clientWidth - 32);
      const stack = region.getBoundingClientRect().height;
      const below = box.bottom + 8;
      const above = box.top - 8 - stack;
      const least = floor(region);
      const top = below + stack <= height - 16 ? below : above >= least ? above : height - 16 - stack;
      region.style.top = `${Math.max(least, top)}px`;
      const start = root.getComputedStyle(near).direction === "rtl" ? box.right - width : box.left;
      region.style.left = `${Math.max(16, Math.min(start, doc.documentElement.clientWidth - 16 - width))}px`;
    }
    function host(region) {
      const doc = region.ownerDocument;
      const modal = [...doc.querySelectorAll("dialog[open]")].filter((d) => d.matches(":modal")).pop();
      const home = modal || doc.body;
      if (region.parentElement === home) return;
      home.append(region);
      if (modal)
        modal.addEventListener(
          "close",
          guard("toast", () => {
            doc.body.append(region);
            place(region);
          }),
          { once: true },
        );
    }
    function toaster(doc) {
      let region = doc.querySelector(".u-toaster");
      if (!region) {
        region = doc.createElement("div");
        region.className = "u-toaster";
        doc.body.append(region);
      }
      if (region.dataset.uReady == null) {
        region.setAttribute("role", "status");
        region.setAttribute("aria-live", "polite");
        const hold = (on) => () => toasts.forEach((item) => (on ? item.hold() : item.run()));
        for (const [event, on] of [
          ["pointerenter", true],
          ["pointerleave", false],
          ["focusin", true],
          ["focusout", false],
        ])
          region.addEventListener(event, guard("toast", hold(on)));
        const follow = guard("toast", () => region.dataset.uState === "placed" && place(region));
        root.addEventListener("scroll", follow, { passive: true });
        root.addEventListener("resize", follow, { passive: true });
        region.dataset.uReady = "";
      }
      return region;
    }
    function toast(message, options = {}) {
      const near = options.near;
      const doc = near?.ownerDocument || root.document;
      const fresh = !doc.querySelector(".u-toaster");
      const region = toaster(doc);
      const placements = [
        "bottom-start",
        "bottom-center",
        "bottom-end",
        "top-start",
        "top-center",
        "top-end",
        "near",
      ];
      const placement = options.placement ?? region.dataset.uToastPlacement ?? "bottom-center";
      if (!placements.includes(placement)) throw new TypeError("Invalid toast placement");
      region.dataset.uToastPlacement = placement;
      placedNear = placement === "near" ? near || null : null;
      const t = translate(near || region, options);
      const item = doc.createElement("div");
      item.className = "u-toast";
      const text = doc.createElement("p");
      text.className = "u-toast__message";
      text.textContent = String(message);
      item.append(text);
      const button = (label, className, run) => {
        const element = doc.createElement("button");
        element.type = "button";
        element.className = className === "u-toast__close" ? "u-icon-button u-toast__close" : className;
        element.addEventListener(
          "click",
          guard("toast", () => {
            close();
            run?.();
          }),
        );
        if (className === "u-toast__close") {
          element.setAttribute("aria-label", label);
          const SVG = "http://www.w3.org/2000/svg";
          const icon = doc.createElementNS(SVG, "svg");
          const path = doc.createElementNS(SVG, "path");
          icon.setAttribute("viewBox", "0 0 24 24");
          icon.setAttribute("aria-hidden", "true");
          path.setAttribute("d", "M18 6L6 18M6 6l12 12");
          icon.append(path);
          element.append(icon);
        } else element.textContent = label;
        item.append(element);
      };
      const run = options.undo || options.action?.run;
      if (options.undo) button(t("toast.undo"), "u-button u-button--quiet", options.undo);
      else if (options.action)
        button(String(options.action.label), "u-button u-button--quiet", options.action.run);
      button(t("toast.close"), "u-toast__close");
      const wait = options.timeout ?? (run ? 0 : 6000);
      let timer = 0;
      const entry = {
        hold: () => root.clearTimeout(timer),
        run: () => {
          root.clearTimeout(timer);
          if (wait > 0) timer = root.setTimeout(guard("toast", close), wait);
        },
      };
      function close() {
        root.clearTimeout(timer);
        const at = toasts.indexOf(entry);
        if (at < 0) return;
        toasts.splice(at, 1);
        const focused = item.contains(doc.activeElement);
        item.remove();
        place(region);
        if (focused) {
          let back = near;
          while (back && !(shown(back) && back.matches(FOCUSABLE))) back = back.parentElement;
          (back || doc.body).focus?.({ preventScroll: true });
        }
        options.onclose?.();
      }
      entry.close = close;
      toasts.push(entry);
      while (toasts.length > 3) toasts[0].close();

      const show = () => {
        if (!toasts.includes(entry)) return;
        host(region);
        region.append(item);
        place(region);
        if (region.matches(":hover") || region.contains(doc.activeElement)) entry.hold();
        else entry.run();
      };
      if (fresh) root.setTimeout(guard("toast", show), 100);
      else show();
      return { close };
    }
    api.toast = toast;
    register("toast", ".u-toaster", (region) => toaster(region.ownerDocument));
  });
})(globalThis);
