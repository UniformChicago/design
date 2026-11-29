// Uniform behavior "date": load it after behaviors/core.js.
(function (root) {
  const part = root.UniformInteractions?.[Symbol.for("uniform.part")];
  if (!part) {
    const error = new Error("behaviors/date.js needs behaviors/core.js, loaded before it; nothing was set up");
    (root.UniformErrors ??= []).push({ component: "date", error });
    return console.error("Uniform: date failed: " + error.message);
  }
  part((guard, translate, register, strings, api) => {
    register(
      "date",
      "[data-u-date-range]",
      (range, { listen, cleanups }) => {
        const [start, end] = range.querySelectorAll('input[type="date"]');
        if (!start || !end) return;
        const authored = { min: end.getAttribute("min"), max: start.getAttribute("max") };
        const set = (input, name, value) =>
          value ? input.setAttribute(name, value) : input.removeAttribute(name);
        const later = (a, b) => (!a ? b : !b ? a : a > b ? a : b);
        const earlier = (a, b) => (!a ? b : !b ? a : a < b ? a : b);
        const sync = () => {
          set(end, "min", later(start.value, authored.min));
          set(start, "max", earlier(end.value, authored.max));
        };
        listen(start, "change", sync);
        listen(end, "change", sync);
        listen(start, "input", sync);
        listen(end, "input", sync);
        const form = range.closest("form");
        if (form) listen(form, "reset", () => setTimeout(sync));
        sync();
        cleanups.push(() => {
          set(end, "min", authored.min);
          set(start, "max", authored.max);
          delete range.dataset.uReady;
        });
        range.dataset.uReady = "";
      },
      (range) => {
        delete range.dataset.uReady;
      },
    );
  });
})(globalThis);
