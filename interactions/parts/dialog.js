register("dialog", "[data-u-dialog-open]", (trigger, { scope, listen, cleanups }) => {
  const dialog = scope.querySelector(`#${CSS.escape(trigger.dataset.uDialogOpen)}`);
  if (!dialog || typeof dialog.showModal !== "function") return;
  listen(trigger, "click", () => {
    dialog.returnValue = "";
    dialog.showModal();
  });
  listen(dialog, "close", () => {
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
