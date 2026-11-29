// Uniform behavior "loading": load it after behaviors/core.js.
(function (root) {
  const part = root.UniformInteractions?.[Symbol.for("uniform.part")];
  if (!part) {
    const error = new Error("behaviors/loading.js needs behaviors/core.js, loaded before it; nothing was set up");
    (root.UniformErrors ??= []).push({ component: "loading", error });
    return console.error("Uniform: loading failed: " + error.message);
  }
  part((guard, translate, register, strings, api) => {
    strings({ "loading.busy": "Loading\u2026" });
    const lastSaid = new WeakMap();
    const arriving = new WeakMap();
    function settleArrival(element) {
      if (arriving.has(element)) return;
      let timer = 0;
      const clear = () => {
        root.clearTimeout(timer);
        element.removeEventListener("animationend", onEnd);
        element.removeEventListener("animationcancel", onEnd);
        arriving.delete(element);
        element.removeAttribute("data-u-arrive");
      };
      const onEnd = () => {
        const left = element
          .getAnimations?.({ subtree: true })
          .some((a) => a.animationName === "u-arrive" && a.playState !== "finished");
        if (!left) clear();
      };
      element.addEventListener("animationend", onEnd);
      element.addEventListener("animationcancel", onEnd);
      timer = root.setTimeout(clear, 1000);
      arriving.set(element, clear);
    }
    function arrive(element) {
      arriving.get(element)?.();
      element.removeAttribute("data-u-arrive");
      if (root.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
      void element.offsetWidth; // the old animation must be gone before the new one starts
      element.setAttribute("data-u-arrive", "");
      settleArrival(element);
    }
    api.arrive = arrive;
    function loading(region, work, options = {}) {
      const indicator = options.indicator ?? region.querySelector("[data-u-loading]");
      const skeleton =
        !!indicator && (indicator.matches(".u-skeleton") || !!indicator.querySelector(".u-skeleton"));
      const status = options.status ?? region.querySelector('[role="status"]');
      const clock = () => root.performance.now();
      let shown = 0;
      region.setAttribute("aria-busy", "true");
      const timer = root.setTimeout(
        guard("loading", () => {
          shown = clock();
          if (indicator) indicator.hidden = false;
          if (status && !(shown - (lastSaid.get(status) ?? -Infinity) < 3000)) {
            status.textContent = options.message ?? translate(region, options)("loading.busy");
            lastSaid.set(status, shown);
          }
        }),
        options.delay ?? 400,
      );
      const finish = async () => {
        root.clearTimeout(timer);
        const left = shown && !skeleton ? (options.minimum ?? 500) - (clock() - shown) : 0;
        if (left > 0) await new Promise((done) => root.setTimeout(done, left));
        if (indicator) indicator.hidden = true;
        if (skeleton && shown) arrive(options.arrive ?? region);
        region.removeAttribute("aria-busy");
      };
      return Promise.resolve()
        .then(() => (typeof work === "function" ? work() : work))
        .then(
          async (value) => {
            await finish();
            return value;
          },
          async (error) => {
            await finish();
            throw error;
          },
        );
    }
    api.loading = loading;
    register("loading", "[data-u-loading]:not([aria-hidden])", (indicator, { cleanups }) => {
      indicator.setAttribute("aria-hidden", "true");
      cleanups.push(() => indicator.removeAttribute("aria-hidden"));
    });
    register("arrive-replay", "[data-u-arrive-replay]", (button, { listen }) => {
      listen(button, "click", () => {
        const target = button.ownerDocument.getElementById(button.getAttribute("data-u-arrive-replay"));
        if (target) arrive(target);
      });
    });
    register("arrive", "[data-u-arrive]", (element) => settleArrival(element));
  });
})(globalThis);
