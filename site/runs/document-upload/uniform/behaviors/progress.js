// Uniform behavior "progress": load it after behaviors/core.js.
(function (root) {
  const part = root.UniformInteractions?.[Symbol.for("uniform.part")];
  if (!part) {
    const error = new Error("behaviors/progress.js needs behaviors/core.js, loaded before it; nothing was set up");
    (root.UniformErrors ??= []).push({ component: "progress", error });
    return console.error("Uniform: progress failed: " + error.message);
  }
  part((guard, translate, register, strings, api) => {
    const progressAnimations = new WeakMap();
    function setProgress(meter, value) {
      if (meter?.tagName !== "PROGRESS") throw new TypeError("Expected a native progress element");
      const number = Number(value);
      if (!Number.isFinite(number)) throw new TypeError("Progress value must be finite");
      const target = Math.min(meter.max, Math.max(0, number));
      const previous = progressAnimations.get(meter);
      if (previous) root.cancelAnimationFrame(previous.frame);
      progressAnimations.delete(meter);
      meter.setAttribute("aria-valuenow", String(target));
      const motion = root.matchMedia?.("(prefers-reduced-motion: reduce)");
      const from = meter.value;
      if (motion?.matches || !root.requestAnimationFrame || from === target) {
        meter.value = target;
        return target;
      }
      const start = root.performance.now();
      const state = { frame: 0 };
      const tick = (now) => {
        const fraction = motion?.matches ? 1 : Math.min(1, Math.max(0, (now - start) / 360));
        const eased = 1 - (1 - fraction) ** 3;
        meter.value = from + (target - from) * eased;
        if (fraction < 1) state.frame = root.requestAnimationFrame(tick);
        else progressAnimations.delete(meter);
      };
      progressAnimations.set(meter, state);
      state.frame = root.requestAnimationFrame(tick);
      return target;
    }
    api.setProgress = setProgress;
    register("progress", '.u-progress[role="progressbar"]', (bar, { cleanups }) => {
      const update = () => {
        const min = Number(bar.getAttribute("aria-valuemin")) || 0;
        const max = Number(bar.getAttribute("aria-valuemax") || 100);
        const value = Number(bar.getAttribute("aria-valuenow"));
        const share =
          max > min && Number.isFinite(value) ? Math.min(1, Math.max(0, (value - min) / (max - min))) : 0;
        bar.style.setProperty("--u-progress", String(share));
      };
      update();
      if (root.MutationObserver) {
        const observer = new root.MutationObserver(guard("progress", update));
        observer.observe(bar, {
          attributes: true,
          attributeFilter: ["aria-valuenow", "aria-valuemin", "aria-valuemax"],
        });
        cleanups.push(() => observer.disconnect());
      }
    });
  });
})(globalThis);
