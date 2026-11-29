// Form validation, the GOV.UK pattern, for a one-page form marked data-u-validate (a multi-step form validates
// its own steps). On a submit with errors the error summary is shown, even for one error, and focused, and the
// page title gets the validation.title prefix. After that first submit an error clears as soon as its field
// becomes valid, but a new error is added only on blur or change, never while typing. Error text is never a
// live region: the focused summary and each field's aria-describedby carry it. The script adds novalidate
// (never the markup), so without it the browser's own validation and the server's are the path.
// A multi-step form (data-u-stepper, with or without data-u-validate) is validated the same way one visible step at a time: the stepper part
// calls api.validateStep(form, event) on each submit, which checks only the shown step and returns "invalid",
// "next" (valid, more steps follow) or "sent" (the last step: uniform:submit was dispatched). It calls
// api.resetStep(form) when the step changes, which clears that step's errors, summary and title prefix.
// A valid submit dispatches uniform:submit; detail.waitUntil(promise) keeps the submit button busy (aria-busy
// and aria-disabled, focus kept) until the promise settles, and repeat submits are ignored meanwhile (nothing
// is dispatched). detail.wait is the deprecated name for the same hook. Several calls are all waited for.
// Nothing the user does cancels it (Escape does nothing); only dispose does: the button is released at once
// and the late result is ignored, with no key rotation, no message and no uniform:submit-error. A rejection
// shows validation.failed in the form's own status (the footer's, or the first status no field or file row
// owns), releases the button, keeps the key (a retry repeats it) and
// fires uniform:submit-error. Without waitUntil() the browser submits and the form stays busy until the page
// is left; a return through the back-forward cache (pageshow) releases it.
// An idempotency key in a hidden data-u-attempt-key input is filled when empty and rotated after each success.
// Fields marked data-u-number="whole" or "rate" are parsed in the page locale with UniformFormat (format.js);
// text that could mean two numbers is flagged, and the field's text is never rewritten.
// requires: format.js (fields marked data-u-number)
strings({
  "validation.summary": "There is a problem",
  "validation.title": "Error: {title}",
  "validation.prefix": "Error:",
  "validation.number": "Enter a number, like {example}.",
  "validation.ambiguous": "This could be read two ways. Enter it like {example}.",
  "validation.busy": "Sending\u2026",
  "validation.failed": "Something went wrong. Try again.",
});
let validations = 0;
const steppers = new WeakMap();
api.validateStep = (form, event) => steppers.get(form)?.step(event);
api.resetStep = (form) => steppers.get(form)?.reset();
register(
  "validation",
  "form[data-u-validate], form[data-u-stepper]",
  (form, { options, listen, cleanups }) => {
    const stepped = form.matches("[data-u-stepper]");
    // The step shown now, or the whole form.
    const scope = () => (stepped && form.querySelector("[data-u-step]:not([hidden])")) || form;
    const t = translate(form, options);
    const doc = form.ownerDocument;
    const n = ++validations;
    const make = (tag, className) => {
      const el = doc.createElement(tag);
      el.className = className;
      return el;
    };
    // The form's own status: the one in its footer, else the first that no field or file row owns.
    const status =
      form.querySelector(".u-form-footer [role='status']") ||
      [...form.querySelectorAll("[role='status']")].find((el) => !el.closest(".u-field, .u-file-row"));
    const key = form.querySelector("input[type='hidden'][data-u-attempt-key]");
    const newKey = () =>
      root.crypto?.randomUUID?.() || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

    // The fields: one entry per control, one per radio group (its first radio).
    const fields = () =>
      [...form.elements].filter(
        (el) =>
          el.willValidate &&
          scope().contains(el) &&
          /^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName) &&
          !/^(submit|reset|button|image)$/.test(el.type) &&
          (el.type !== "radio" || !el.name || first(el) === el),
      );
    const group = (el) =>
      el.type === "radio" && el.name
        ? [...form.elements].filter((x) => x.type === "radio" && x.name === el.name)
        : [el];
    const first = (el) => group(el)[0];
    const fieldOf = (target) => target?.form === form && fields().find((el) => el === first(target));

    // Each field's error element: one named in its (or its fieldset's) aria-describedby, or #<id>-error, or
    // one the script adds. Its authored words are the message for any native problem. A field points at its
    // error only while the error shows: a hidden element named in aria-describedby is still read out.
    const restore = [];
    const described = new Map();
    const owner = (el) => (el.type === "radio" && el.closest("fieldset")) || el;
    const describe = (el, error, on) => {
      const target = owner(el);
      if (!described.has(target)) described.set(target, target.getAttribute("aria-describedby"));
      const ids = `${target.getAttribute("aria-describedby") || ""}`
        .split(/\s+/)
        .filter((id) => id && id !== error.id);
      if (on) ids.push(error.id);
      ids.length
        ? target.setAttribute("aria-describedby", ids.join(" "))
        : target.removeAttribute("aria-describedby");
    };
    const errorOf = (el, create) => {
      for (const id of `${owner(el).getAttribute("aria-describedby") || ""}`.split(/\s+/).filter(Boolean)) {
        const found = doc.getElementById(id);
        if (found?.classList.contains("u-field__error")) return found;
      }
      const named = el.id && doc.getElementById(`${el.id}-error`);
      if (named || !create) return named;
      if (!el.id) el.id = `u-validate-${n}-${fields().indexOf(el)}`;
      const made = make("span", "u-field__error");
      made.id = `${el.id}-error`;
      (el.closest(".u-field, fieldset") || el.parentElement).append(made);
      restore.push(() => made.remove());
      return made;
    };
    const authored = new Map();
    const errorText = (error) => {
      if (!error) return "";
      if (!authored.has(error)) {
        const copy = error.cloneNode(true);
        copy.querySelectorAll(".u-sr").forEach((el) => el.remove());
        authored.set(error, {
          text: copy.textContent.trim(),
          nodes: [...error.childNodes],
          hidden: error.hidden,
        });
      }
      return authored.get(error).text;
    };

    // Checks one field and returns its message ("" when valid). Number fields are parsed, never rewritten.
    const check = (el) => {
      const kind = el.dataset.uNumber;
      if (kind && root.UniformFormat) {
        const parsed = el.value.trim()
          ? root.UniformFormat.parseNumber(el.value, t.locale, kind === "rate" ? "rate" : "whole")
          : { ok: true };
        const example = new Intl.NumberFormat(t.locale).format(kind === "rate" ? 6.25 : 450000);
        el.setCustomValidity(
          parsed.ok
            ? ""
            : t(parsed.reason === "ambiguous" ? "validation.ambiguous" : "validation.number", { example }),
        );
        if (!parsed.ok) return el.validationMessage;
      }
      if (el.checkValidity()) return "";
      return errorText(errorOf(el, false)) || el.validationMessage;
    };
    const errors = new Map();
    const mark = (el, message) => {
      for (const control of group(el))
        message ? control.setAttribute("aria-invalid", "true") : control.removeAttribute("aria-invalid");
      message ? errors.set(el, message) : errors.delete(el);
      const error = errorOf(el, Boolean(message));
      if (!error) return;
      errorText(error);
      if (message) {
        const prefix = make("span", "u-sr");
        prefix.textContent = `${t("validation.prefix")} `;
        error.replaceChildren(prefix, message);
      }
      error.hidden = !message;
      // A real error is never styled as a warning left on the slot by an earlier advisory message.
      if (message) error.removeAttribute("data-u-state");
      describe(el, error, Boolean(message));
    };

    // The summary: the authored one ([data-u-error-summary]) or one the script adds at the top of the form.
    let summary = form.querySelector("[data-u-error-summary]");
    if (!summary) {
      summary = make("div", "u-error-summary");
      summary.dataset.uErrorSummary = "";
      summary.hidden = true;
      const title = make("h2", "u-error-summary__title");
      title.id = `u-validate-${n}-summary`;
      title.textContent = t("validation.summary");
      summary.setAttribute("aria-labelledby", title.id);
      summary.append(title);
      form.prepend(summary);
      restore.push(() => summary.remove());
    }
    summary.tabIndex = -1;
    let list = summary.querySelector("ul, ol");
    if (!list) summary.append((list = make("ul", "u-error-summary__list")));
    let original = null;
    const title = (on) => {
      if (on && original === null) {
        original = doc.title;
        doc.title = t("validation.title", { title: original });
      } else if (!on && original !== null) {
        doc.title = original;
        original = null;
      }
    };
    const update = () => {
      list.replaceChildren(
        ...fields()
          .filter((el) => errors.has(el))
          .map((el) => {
            const item = doc.createElement("li");
            const link = doc.createElement("a");
            link.href = `#${el.id}`;
            link.textContent = errors.get(el);
            item.append(link);
            return item;
          }),
      );
      summary.hidden = !errors.size;
      title(errors.size > 0);
    };
    listen(summary, "click", (event) => {
      const link = event.target.closest?.("a[href^='#']");
      const field = link && doc.getElementById(decodeURIComponent(link.hash.slice(1)));
      if (!field) return;
      event.preventDefault();
      const label = field.labels?.[0] || field.closest("fieldset")?.querySelector("legend");
      label?.scrollIntoView?.({ block: "start" });
      field.focus({ preventScroll: Boolean(label) });
    });

    let submitted = false,
      gone = false,
      attempts = 0,
      busy = false,
      button = null;
    const setBusy = (on, by = button) => {
      busy = on;
      button = by;
      for (const name of ["aria-busy", "aria-disabled"])
        on ? button?.setAttribute(name, "true") : button?.removeAttribute(name);
      if (status) status.textContent = on ? button?.dataset.uBusy || t("validation.busy") : "";
    };
    // Live updates after the first submit: clearing while typing, adding only on blur or change.
    listen(form, "input", (event) => {
      const el = fieldOf(event.target);
      if (!submitted || !el || !errors.has(el) || check(el)) return;
      mark(el, "");
      update();
    });
    const recheck = (event) => {
      const el = fieldOf(event.target);
      if (!submitted || !el) return;
      mark(el, check(el));
      update();
    };
    listen(form, "change", recheck);
    listen(form, "focusout", recheck);
    const submit = (event, last = true) => {
      // A check that throws must never let the browser submit unchecked data.
      try {
        return run(event, last);
      } catch (error) {
        event.preventDefault();
        throw error;
      }
    };
    const run = (event, last) => {
      if (busy) return (event.preventDefault(), "invalid");
      submitted = true;
      for (const el of fields()) mark(el, check(el));
      update();
      if (errors.size) {
        event.preventDefault();
        summary.focus();
        return "invalid";
      }
      if (!last) return (event.preventDefault(), "next");
      const waits = [];
      const hook = (promise) => waits.push(Promise.resolve(promise));
      form.dispatchEvent(
        new CustomEvent("uniform:submit", {
          bubbles: true,
          detail: { key: key?.value, waitUntil: hook, wait: hook },
        }),
      );
      setBusy(true, event.submitter || form.querySelector("[type='submit']"));
      // The browser is submitting and the page is on its way out: it stays busy, so a second press never sends
      // a second request. A form whose submit does not leave the page (a download, a 204) calls waitUntil() instead.
      if (!waits.length) return "sent";
      event.preventDefault();
      const attempt = ++attempts;
      // Settled after dispose, or after the busy state was already released: the result is ignored.
      const live = () => !gone && attempt === attempts && busy;
      Promise.all(waits).then(
        () => {
          if (!live()) return;
          setBusy(false);
          if (key) key.value = newKey();
        },
        (error) => {
          if (!live()) return;
          setBusy(false);
          if (status) status.textContent = t("validation.failed");
          form.dispatchEvent(new CustomEvent("uniform:submit-error", { bubbles: true, detail: { error } }));
        },
      );
      return "sent";
    };
    if (stepped) {
      // The stepper part decides when a step is last by its position; the errors of a step it leaves are cleared.
      steppers.set(form, {
        step: (event) => {
          const steps = form.querySelectorAll("[data-u-step]");
          return submit(event, scope() === steps[steps.length - 1]);
        },
        reset: () => {
          submitted = false;
          for (const el of [...errors.keys()]) mark(el, "");
          update();
        },
      });
      cleanups.push(() => steppers.delete(form));
    } else listen(form, "submit", (event) => submit(event));
    // Back to a page kept in the back-forward cache: the earlier submit is over.
    listen(root, "pageshow", () => busy && setBusy(false));

    if (key && !key.value) key.value = newKey();
    // A page the server rendered with errors: the summary is shown, so it takes focus and the errors it lists
    // clear live like ones found here.
    if (!summary.hidden && summary.querySelector("a")) {
      submitted = true;
      for (const el of fields())
        if (el.getAttribute("aria-invalid") === "true")
          errors.set(el, errorText(errorOf(el, false)) || el.validationMessage);
      summary.focus();
    }
    // An error the page shows no longer, still named in aria-describedby, is taken out of the description.
    for (const el of fields()) {
      const error = errorOf(el, false);
      if (error?.hidden) describe(el, error, false);
    }
    cleanups.push(() => {
      gone = true;
      if (busy) setBusy(false);
      title(false);
      for (const [error, { nodes, hidden }] of authored) {
        error.replaceChildren(...nodes);
        error.hidden = hidden;
      }
      for (const el of fields()) for (const control of group(el)) control.removeAttribute("aria-invalid");
      for (const [target, ids] of described)
        ids === null
          ? target.removeAttribute("aria-describedby")
          : target.setAttribute("aria-describedby", ids);
      restore.forEach((fn) => fn());
      form.noValidate = false;
      delete form.dataset.uReady;
    });
    // A stepper owns its own novalidate and ready, set once it has mounted: a failed stepper stays a plain form.
    if (!stepped) {
      form.noValidate = true;
      form.dataset.uReady = "";
    }
  },
);
