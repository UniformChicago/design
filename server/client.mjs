import { messages as defaults } from "./messages.mjs";
export function mountInquiry(form, { messages = {} } = {}) {
  const words = { ...defaults, ...messages },
    status = form.querySelector("[data-u-inquiry-status]"),
    submit = form.querySelector('[type="submit"]'),
    undo = form.querySelector("[data-u-inquiry-undo]"),
    another = form.querySelector("[data-u-inquiry-another]"),
    fields = form.querySelector("[data-u-inquiry-fields]");
  if (!status || !submit) return () => {};
  let busy = false,
    receipt = null,
    disposed = false,
    expiry = 0,
    controller = null;
  const ownedErrors = [];
  const announce = (message) => {
    status.textContent = message;
    status.focus();
  };
  const setBusy = (value) => {
    busy = value;
    submit.setAttribute("aria-busy", String(value));
    submit.setAttribute("aria-disabled", String(value));
    submit.textContent = value ? words.busy : words.send;
  };
  function clearErrors() {
    for (const { input, output, id } of ownedErrors.splice(0)) {
      input.removeAttribute("aria-invalid");
      const ids = (input.getAttribute("aria-describedby") || "")
        .split(/\s+/)
        .filter((value) => value && value !== id);
      if (ids.length) input.setAttribute("aria-describedby", ids.join(" "));
      else input.removeAttribute("aria-describedby");
      output.textContent = "";
    }
  }
  function showErrors(errors) {
    for (const [name, message] of Object.entries(errors || {})) {
      const input = form.elements.namedItem(name),
        output = form.querySelector(`[data-u-inquiry-error="${name}"]`);
      if (!input || !output) continue;
      const id = `${input.id}-server-error`;
      output.id = id;
      output.textContent = message;
      input.setAttribute("aria-invalid", "true");
      input.setAttribute(
        "aria-describedby",
        [input.getAttribute("aria-describedby"), id].filter(Boolean).join(" "),
      );
      ownedErrors.push({ input, output, id });
    }
  }
  async function send(event) {
    event.preventDefault();
    if (busy || disposed) return;
    clearErrors();
    setBusy(true);
    controller = new AbortController();
    const payload = Object.fromEntries(new FormData(form));
    if (!payload.attemptKey || payload.attemptKey === "__ATTEMPT_KEY__")
      payload.attemptKey = crypto.randomUUID();
    form.elements.namedItem("attemptKey").value = payload.attemptKey;
    try {
      const response = await fetch(form.action, {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      const result = await response.json();
      if (disposed) return;
      if (!response.ok) {
        showErrors(result.errors);
        announce(result.message || words.retry);
        return;
      }
      receipt = result;
      form.elements.namedItem("attemptKey").value = crypto.randomUUID();
      if (fields) fields.hidden = true;
      if (another) another.hidden = false;
      if (undo) undo.hidden = !result.canUndo;
      announce(result.message || words.saved);
      clearTimeout(expiry);
      if (result.canUndo)
        expiry = setTimeout(
          () => {
            if (!disposed && undo) {
              undo.hidden = true;
              status.textContent = words.undoExpired;
            }
          },
          Math.max(0, result.undoUntil - Date.now()),
        );
    } catch (error) {
      if (!disposed && error.name !== "AbortError") announce(words.retry);
    } finally {
      if (!disposed) setBusy(false);
    }
  }
  async function cancel() {
    if (!receipt?.id || busy || disposed) return;
    setBusy(true);
    controller = new AbortController();
    try {
      const response = await fetch(`/api/inquiries/${receipt.id}/undo`, {
        method: "POST",
        credentials: "same-origin",
        headers: { Accept: "application/json" },
        signal: controller.signal,
      });
      const result = await response.json();
      if (disposed) return;
      if (!response.ok) {
        announce(result.message || words.undoFailed);
        return;
      }
      clearTimeout(expiry);
      if (undo) undo.hidden = true;
      announce(result.message || words.undone);
    } catch (error) {
      if (!disposed && error.name !== "AbortError") announce(words.undoFailed);
    } finally {
      if (!disposed) setBusy(false);
    }
  }
  function restart() {
    if (busy) return;
    clearTimeout(expiry);
    receipt = null;
    clearErrors();
    form.reset();
    form.elements.namedItem("attemptKey").value = crypto.randomUUID();
    if (fields) fields.hidden = false;
    if (another) another.hidden = true;
    if (undo) undo.hidden = true;
    status.textContent = "";
    form.querySelector('[name="name"]')?.focus();
  }
  form.addEventListener("submit", send);
  undo?.addEventListener("click", cancel);
  another?.addEventListener("click", restart);
  // The server injects a per-page attempt key for native forms. A direct dev-server visit can bootstrap it.
  const attempt = form.elements.namedItem("attemptKey");
  if (!attempt.value || attempt.value === "__ATTEMPT_KEY__")
    fetch("/api/forms/session", { credentials: "same-origin", headers: { Accept: "application/json" } })
      .then((response) => {
        if (!response.ok) throw Error();
        return response.json();
      })
      .then((result) => {
        if (!disposed) attempt.value = result.attemptKey;
      })
      .catch(() => {
        if (!disposed) status.textContent = words.session;
      });
  return () => {
    disposed = true;
    controller?.abort();
    clearTimeout(expiry);
    clearErrors();
    form.removeEventListener("submit", send);
    undo?.removeEventListener("click", cancel);
    another?.removeEventListener("click", restart);
    submit.removeAttribute("aria-busy");
    submit.removeAttribute("aria-disabled");
    submit.textContent = words.send;
  };
}
export function mountInquiries(root = document, options = {}) {
  const dispose = [...root.querySelectorAll("[data-u-inquiry]")].map((form) => mountInquiry(form, options));
  return () => dispose.forEach((fn) => fn());
}
