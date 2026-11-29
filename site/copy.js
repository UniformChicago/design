// requires: UniformInteractions.copyCode
import { icon } from "./icons.js";
const status = document.getElementById("s-status");
let announcement;
export const say = (text) => {
  if (!status) return;
  status.textContent = "";
  clearTimeout(announcement);
  announcement = setTimeout(() => (status.textContent = text), 50);
};
// Site selectors stay compatible; the kit owns clipboard access, recovery and feedback timing.
for (const button of document.querySelectorAll("button[data-copy]")) {
  if (!globalThis.UniformInteractions?.copyCode) continue;
  button.innerHTML = icon("copy");
  button.hidden = false;
  button.addEventListener("click", () => {
    const source = button.dataset.copyFrom && document.getElementById(button.dataset.copyFrom);
    globalThis.UniformInteractions.copyCode(button, source || button.dataset.copy, { status });
  });
}
