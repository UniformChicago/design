import { createTheme } from "./dist/theme.js";
import { SAMPLES } from "./theme/model.js";
const preview = document.getElementById("s-theme-demo");
const buttons = [...document.querySelectorAll("[data-s-demo-brand]")];
if (preview && "adoptedStyleSheets" in document) {
  const sheet = new CSSStyleSheet();
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
  const cache = new Map();
  function choose(button) {
    const sample = SAMPLES.find((s) => s.id === button.dataset.sDemoBrand);
    if (!sample) return;
    if (!cache.has(sample.id)) {
      const { id, ...colors } = sample;
      cache.set(id, createTheme({ name: `demo-${id}`, colors }).css);
    }
    sheet.replaceSync(cache.get(sample.id));
    preview.dataset.uBrand = `demo-${sample.id}`;
    for (const other of buttons) other.setAttribute("aria-pressed", String(other === button));
    document.getElementById("s-theme-demo-status").textContent =
      `${button.textContent} preview. Follows your light or dark setting.`;
  }
  for (const button of buttons) {
    button.disabled = false;
    button.addEventListener("click", () => choose(button));
  }
  choose(buttons[0]);
}
