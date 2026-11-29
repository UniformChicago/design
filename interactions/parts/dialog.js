// The opener that last opened each dialog: several openers may share one dialog, and only that one answers its close.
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
