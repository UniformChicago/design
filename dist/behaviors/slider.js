// Uniform behavior "slider": load it after behaviors/core.js.
(function (root) {
  const part = root.UniformInteractions?.[Symbol.for("uniform.part")];
  if (!part) {
    const error = new Error("behaviors/slider.js needs behaviors/core.js, loaded before it; nothing was set up");
    (root.UniformErrors ??= []).push({ component: "slider", error });
    return console.error("Uniform: slider failed: " + error.message);
  }
  part((guard, translate, register, strings, api) => {
    register("slider", 'input.u-slider[type="range"]', (slider, { listen }) => {
      const update = () => {
        const min = Number(slider.min) || 0;
        const max = slider.max === "" ? 100 : Number(slider.max);
        const progress =
          max > min ? Math.max(0, Math.min(100, ((Number(slider.value) - min) / (max - min)) * 100)) : 0;
        slider.style.setProperty("--u-slider-progress", `${progress}%`);
      };
      update();
      listen(slider, "input", update);
      listen(slider, "change", update);
    });
  });
})(globalThis);
