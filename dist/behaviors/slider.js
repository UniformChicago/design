// Uniform behavior "slider": load it after behaviors/core.js.
(function (root) {
  const part = root.UniformInteractions?.[Symbol.for("uniform.part")];
  if (!part) {
    const error = new Error("behaviors/slider.js needs behaviors/core.js, loaded before it; nothing was set up");
    (root.UniformErrors ??= []).push({ component: "slider", error });
    return console.error("Uniform: slider failed: " + error.message);
  }
  part((guard, translate, register, strings, api) => {
    register("slider", 'input.u-slider[type="range"]', (slider, { listen, cleanups }) => {
      const progressBefore = slider.style.getPropertyValue("--u-slider-progress");
      const outputs = slider.id
        ? [...slider.ownerDocument.querySelectorAll("output[for]")]
            .filter((output) => output.getAttribute("for").trim() === slider.id)
            .map((output) => [output, output.value, output.hidden])
        : [];
      const update = () => {
        const min = Number(slider.min) || 0;
        const max = slider.max === "" ? 100 : Number(slider.max);
        const progress =
          max > min ? Math.max(0, Math.min(100, ((Number(slider.value) - min) / (max - min)) * 100)) : 0;
        slider.style.setProperty("--u-slider-progress", `${progress}%`);
        outputs.forEach(([output]) => {
          output.value = slider.value;
          output.hidden = false;
        });
      };
      update();
      listen(slider, "input", update);
      listen(slider, "change", update);
      let resetTimer;
      if (slider.form)
        listen(slider.form, "reset", (event) => {
          root.clearTimeout(resetTimer);
          resetTimer = root.setTimeout(() => {
            if (!event.defaultPrevented) update();
          }, 0);
        });
      cleanups.push(() => {
        root.clearTimeout(resetTimer);
        if (progressBefore) slider.style.setProperty("--u-slider-progress", progressBefore);
        else slider.style.removeProperty("--u-slider-progress");
        outputs.forEach(([output, value, hidden]) => {
          output.value = value;
          output.hidden = hidden;
        });
      });
    });
  });
})(globalThis);
