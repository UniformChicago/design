// Uniform behavior "dialog": load it after behaviors/core.js.
(function (root) {
  const part = root.UniformInteractions?.[Symbol.for("uniform.part")];
  if (!part) {
    const error = new Error("behaviors/dialog.js needs behaviors/core.js, loaded before it; nothing was set up");
    (root.UniformErrors ??= []).push({ component: "dialog", error });
    return console.error("Uniform: dialog failed: " + error.message);
  }
  part((guard, translate, register, strings, api) => {
    const openedBy = new WeakMap();
    register("dialog", "[data-u-dialog-open]", (trigger, { scope, listen, cleanups }) => {
      const dialog = scope.querySelector(`#${CSS.escape(trigger.dataset.uDialogOpen)}`);
      if (!dialog || typeof dialog.showModal !== "function") return;
      listen(trigger, "click", () => {
        dialog.returnValue = "";
        openedBy.set(dialog, trigger);
        dialog.showModal();
      });
      listen(dialog, "close", () => {
        if (openedBy.has(dialog) && openedBy.get(dialog) !== trigger) return;
        trigger.focus();
        trigger.dispatchEvent(
          new CustomEvent("uniform:dialog-close", { bubbles: true, detail: { value: dialog.returnValue } }),
        );
      });
      cleanups.push(() => {
        trigger.hidden = true;
        if (dialog.open) dialog.close();
      });
      trigger.hidden = false;
    });
    register("dialog", "[data-u-dialog-close]", (close, { listen }) =>
      listen(close, "click", () => close.closest("dialog")?.close(close.dataset.uDialogClose || "cancelled")),
    );
  });
})(globalThis);
