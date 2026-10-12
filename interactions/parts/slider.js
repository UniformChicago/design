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
