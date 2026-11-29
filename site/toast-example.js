// Local sample operations only. No clipboard, message service or persistence is contacted.
export function mountToastExample(
  scope,
  { toast = globalThis.UniformInteractions?.toast, onChange = () => {} } = {},
) {
  const listeners = new AbortController();
  const notices = new Set();
  let active = true;
  const status = scope.querySelector("#toast-status");
  const update = (message) => {
    if (!active) return;
    if (status) status.textContent = message;
    onChange(message);
  };
  const selector =
    "[data-demo-toast], #toast-archive, #toast-save-search, #toast-copy-link, #toast-send-request";
  for (const button of scope.querySelectorAll(selector)) {
    button.addEventListener(
      "click",
      () => {
        if (!toast || !active) return;
        let message = button.dataset.demoToast || "Listing archived.";
        let options = {};
        if (button.id === "toast-save-search") message = "Preview notice. No preferences were saved.";
        else if (button.id === "toast-copy-link") {
          message = "Nearby preview notice. Nothing was copied.";
          options = { placement: "near", near: button };
        } else if (button.id === "toast-send-request") {
          message = "Corner preview notice. No request was sent.";
          options = { placement: "top-end" };
        } else {
          const placement =
            scope.querySelector('input[name="toast-placement"]:checked')?.value ||
            button.dataset.demoToastPlacement ||
            "bottom-center";
          options = {
            placement,
            ...(placement === "near" ? { near: button } : {}),
            ...(button.dataset.demoToastUndo !== "false"
              ? { undo: () => update("Listing restored to active.") }
              : {}),
          };
        }
        update(message);
        let notice;
        notice = toast(message, { ...options, onclose: () => notices.delete(notice) });
        if (notice) notices.add(notice);
      },
      { signal: listeners.signal },
    );
  }
  return () => {
    active = false;
    listeners.abort();
    for (const notice of notices) notice.close();
    notices.clear();
  };
}

// The copied HTML opts in explicitly; imports by the docs stage have no auto-mount side effect.
if (typeof document !== "undefined" && document.querySelector("script[data-toast-example]")) {
  mountToastExample(document);
}
