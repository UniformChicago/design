// Uniform behavior "code-block": load it after behaviors/core.js.
(function (root) {
  const part = root.UniformInteractions?.[Symbol.for("uniform.part")];
  if (!part) {
    const error = new Error("behaviors/code-block.js needs behaviors/core.js, loaded before it; nothing was set up");
    (root.UniformErrors ??= []).push({ component: "code-block", error });
    return console.error("Uniform: code-block failed: " + error.message);
  }
  part((guard, translate, register, strings, api) => {
    strings({
      "code-block.copied": "Copied to clipboard.",
      "code-block.label": "Copied",
      "code-block.failed": "Could not copy. The code is selected; use your device’s copy command.",
      "code-block.unavailable": "Copy failed. Select the text and copy it manually.",
    });
    const copies = new WeakMap();
    const sourceText = (source) =>
      typeof source === "string" ? source : (source?.value ?? source?.textContent ?? "");
    function resetCopy(button) {
      const record = copies.get(button);
      if (!record) return;
      record.active = false;
      root.clearTimeout(record.timer);
      root.clearTimeout(record.announcement);
      if (record.label) record.label.textContent = record.text;
      if (record.icon) record.icon.setAttribute("href", record.href);
      if (record.busy === null) button.removeAttribute("aria-busy");
      else button.setAttribute("aria-busy", record.busy);
      button.removeAttribute("data-u-state");
      copies.delete(button);
    }
    async function copyCode(button, source, options = {}) {
      if (!source || button.disabled || button.getAttribute("aria-disabled") === "true") return false;
      resetCopy(button);
      const doc = button.ownerDocument;
      const text = sourceText(source);
      const t = translate(button, options);
      const label = button.querySelector(".u-code-block__copy-label");
      const icon = button.querySelector("use");
      const record = {
        active: true,
        label,
        text: label?.textContent,
        icon,
        href: icon?.getAttribute("href"),
        busy: button.getAttribute("aria-busy"),
      };
      copies.set(button, record);
      button.setAttribute("aria-busy", "true");
      const valid = () =>
        record.active &&
        button.isConnected !== false &&
        (options.valid?.() ?? true) &&
        sourceText(source) === text;
      let ok = false;
      try {
        if (!root.navigator?.clipboard?.writeText) throw new Error("Clipboard unavailable");
        await root.navigator.clipboard.writeText(text);
        ok = true;
      } catch {
        if (!valid()) {
          if (copies.get(button) === record) resetCopy(button);
          return false;
        }
        const area = doc.createElement("textarea");
        area.className = "u-sr";
        area.value = text;
        area.readOnly = true;
        const focused = doc.activeElement;
        (doc.querySelector("dialog[open]") || doc.body).append(area);
        area.select();
        try {
          ok = !!doc.execCommand?.("copy");
        } catch {}
        area.remove();
        focused?.focus({ preventScroll: true });
      }
      if (!valid()) {
        if (copies.get(button) === record) resetCopy(button);
        return false;
      }
      if (record.busy === null) button.removeAttribute("aria-busy");
      else button.setAttribute("aria-busy", record.busy);
      let selected = false;
      if (!ok && typeof source !== "string") {
        for (let node = source.parentElement; node; node = node.parentElement)
          if (node.tagName === "DETAILS") node.open = true;
        const focus = source.closest("pre") || source;
        if (!focus.hasAttribute("tabindex")) focus.tabIndex = -1;
        focus.focus();
        if (typeof source.select === "function") source.select();
        else {
          const range = doc.createRange();
          range.selectNodeContents(source);
          const selection = doc.getSelection();
          selection.removeAllRanges();
          selection.addRange(range);
        }
        selected = true;
      }
      const status = options.status || doc.getElementById(button.dataset.uCopyStatus || "s-status");
      if (status) {
        status.textContent = "";
        record.announcement = root.setTimeout(() => {
          if (valid())
            status.textContent = t(
              ok ? "code-block.copied" : selected ? "code-block.failed" : "code-block.unavailable",
            );
        }, 30);
      }
      if (ok) {
        button.dataset.uState = "copied";
        if (label) label.textContent = t("code-block.label");
        if (icon && record.href)
          icon.setAttribute("href", record.href.replace(/u-icon-(copy|link)/, "u-icon-check"));
      }
      record.timer = root.setTimeout(() => {
        if (copies.get(button) === record) resetCopy(button);
      }, 1500);
      return ok;
    }
    api.copyCode = copyCode;
    register("code-block", "[data-u-copy]", (button, { options, listen, cleanups }) => {
      const hidden = button.hidden;
      const doc = button.ownerDocument;
      let status = doc.getElementById(button.dataset.uCopyStatus || "s-status");
      let owned;
      if (!status) {
        status = doc.createElement("span");
        status.className = "u-sr";
        status.setAttribute("role", "status");
        button.after(status);
        owned = status;
      }
      button.hidden = false;
      listen(button, "click", () =>
        copyCode(button, doc.getElementById(button.dataset.uCopy), { ...options, status }),
      );
      cleanups.push(() => {
        resetCopy(button);
        button.hidden = hidden;
        owned?.remove();
      });
    });
  });
})(globalThis);
