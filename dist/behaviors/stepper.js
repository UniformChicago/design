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
    });
    register(
      "stepper",
      "[data-u-stepper]",
      (form, { options, listen, cleanups }) => {
        const steps = [...form.querySelectorAll("[data-u-step]")];
        const next = form.querySelector("[data-u-next]"),
          back = form.querySelector("[data-u-back]");
        const counter = form.querySelector("[data-u-step-count]");
        const markers = [...form.querySelectorAll("[data-u-step-list] li")];
        if (!steps.length || !next || !back || !counter) return;
        const t = translate(form, options);
        let index = 0;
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
          api.resetStep(form);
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
          const result = api.validateStep(form, event);
          if (result !== "next") return;
          index++;
          show();
        });
        for (const el of form.querySelectorAll("[data-u-needs-js]")) el.disabled = false;
        show(false);
        cleanups.push(() => {
          steps.forEach((step) => (step.hidden = false));
          form.noValidate = false;
          delete form.dataset.uReady;
        });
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
