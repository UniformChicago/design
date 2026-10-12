// Solves a theme off the main thread. One createTheme call takes 100 to 300 ms; running it here keeps
// typing, scrolling and the preview responsive.
import { createTheme } from "../dist/theme.js";

self.addEventListener("message", ({ data }) => {
  const { id, input } = data;
  try {
    const { brand, css, dtcg, report } = createTheme(input);
    self.postMessage({ id, ok: true, theme: { brand, css, dtcg, report } });
  } catch (error) {
    self.postMessage({ id, ok: false, message: String(error?.message ?? error) });
  }
});
