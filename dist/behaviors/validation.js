// Uniform behavior "validation": load it after behaviors/core.js.
(function (root) {
  const part = root.UniformInteractions?.[Symbol.for("uniform.part")];
  if (!part) {
    const error = new Error("behaviors/validation.js needs behaviors/core.js, loaded before it; nothing was set up");
    (root.UniformErrors ??= []).push({ component: "validation", error });
    return console.error("Uniform: validation failed: " + error.message);
  }
  part((guard, translate, register, strings, api) => {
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
        const scope = () => (stepped && form.querySelector("[data-u-step]:not([hidden])")) || form;
        const t = translate(form, options);
        const doc = form.ownerDocument;
        const n = ++validations;
        const make = (tag, className) => {
          const el = doc.createElement(tag);
          el.className = className;
          return el;
        };
        const status =
          form.querySelector(".u-form-footer [role='status']") ||
          [...form.querySelectorAll("[role='status']")].find((el) => !el.closest(".u-field, .u-file-row"));
        const key = form.querySelector("input[type='hidden'][data-u-attempt-key]");
        const newKey = () =>
          root.crypto?.randomUUID?.() || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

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
          if (message) error.removeAttribute("data-u-state");
          describe(el, error, Boolean(message));
        };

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
          if (!waits.length) return "sent";
          event.preventDefault();
          const attempt = ++attempts;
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
        listen(root, "pageshow", () => busy && setBusy(false));

        if (key && !key.value) key.value = newKey();
        if (!summary.hidden && summary.querySelector("a")) {
          submitted = true;
          for (const el of fields())
            if (el.getAttribute("aria-invalid") === "true")
              errors.set(el, errorText(errorOf(el, false)) || el.validationMessage);
          summary.focus();
        }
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
        if (!stepped) {
          form.noValidate = true;
          form.dataset.uReady = "";
        }
      },
    );
  });
})(globalThis);
