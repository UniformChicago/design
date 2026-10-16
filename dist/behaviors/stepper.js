// Uniform behavior "stepper": load it after behaviors/core.js.
(function (root) {
  const part = root.UniformInteractions?.[Symbol.for("uniform.part")];
  if (!part) {
    const error = new Error("behaviors/stepper.js needs behaviors/core.js, loaded before it; nothing was set up");
    (root.UniformErrors ??= []).push({ component: "stepper", error });
    return console.error("Uniform: stepper failed: " + error.message);
  }
  part((guard, translate, register, strings, api) => {
    strings({
      "stepper.counter": "Step {current} of {total}",
      "stepper.continue": "Continue",
      "stepper.finish": "Finish",
      "stepper.busy": "Working…",
      "stepper.error": "Something went wrong. Try again.",
    });
    register(
      "stepper",
      "[data-u-stepper]",
      (form, { options, listen }) => {
        const steps = [...form.querySelectorAll("[data-u-step]")];
        const next = form.querySelector("[data-u-next]"),
          back = form.querySelector("[data-u-back]");
        const counter = form.querySelector("[data-u-step-count]");
        const markers = [...form.querySelectorAll("[data-u-step-list] li")];
        if (!steps.length || !next || !back || !counter) return;
        const status = form.querySelector("[role=status]");
        const t = translate(form, options);
        let index = 0,
          working;
        const busy = (on) => {
          working = on;
          next.setAttribute("aria-busy", on);
          next.setAttribute("aria-disabled", on);
          if (status) status.textContent = on ? next.dataset.uBusy || t("stepper.busy") : "";
        };
        const failed = (error) => {
          busy(false);
          if (status) status.textContent = t("stepper.error");
          form.dispatchEvent(new CustomEvent("uniform:complete-error", { bubbles: true, detail: { error } }));
        };
        const show = (focus = true) => {
          steps.forEach((step, i) => {
            step.hidden = i !== index;
          });
          markers.forEach((marker, i) => {
            marker.dataset.uComplete = i < index;
            if (i === index) marker.setAttribute("aria-current", "step");
            else marker.removeAttribute("aria-current");
          });
          back.disabled = !index;
          next.textContent =
            index === steps.length - 1 ? next.dataset.uFinalLabel || t("stepper.finish") : t("stepper.continue");
          counter.textContent = t("stepper.counter", { current: index + 1, total: steps.length });
          if (status && !working) status.textContent = "";
          form.dispatchEvent(
            new CustomEvent("uniform:step-change", { bubbles: true, detail: { index, total: steps.length } }),
          );
          if (focus) steps[index].querySelector("[tabindex='-1']")?.focus();
        };
        listen(back, "click", () => {
          index = Math.max(0, index - 1);
          show();
        });
        listen(form, "submit", (event) => {
          event.preventDefault();
          if (working) return;
          let invalid;
          for (const field of steps[index].querySelectorAll("input, select, textarea")) {
            const valid = field.checkValidity();
            field.setAttribute("aria-invalid", !valid);
            const error = field.id && form.querySelector(`#${CSS.escape(field.id)}-error`);
            if (error) error.hidden = valid;
            invalid ||= valid ? 0 : field;
          }
          if (invalid) return invalid.focus();
          if (index < steps.length - 1) {
            index++;
            return show();
          }
          let wait;
          form.dispatchEvent(
            new CustomEvent("uniform:complete", { bubbles: true, detail: { wait: (p) => (wait = p) } }),
          );
          if (wait) {
            busy(true);
            Promise.resolve(wait).then(() => busy(false), failed);
          }
        });
        for (const el of form.querySelectorAll("[data-u-needs-js]")) el.disabled = false;
        show(false);
        form.noValidate = true;
        form.dataset.uReady = "";
      },
      (form) => {
        for (const step of form.querySelectorAll("[data-u-step]")) step.hidden = false;
        form.noValidate = false;
        delete form.dataset.uReady;
      },
    );
  });
})(globalThis);
