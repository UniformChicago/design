// The one theme script for every page of the docs, the Playground, the reference patterns and the
// agent contract. A blocking script in <head>, so the right theme is set before first paint.
// Choice: "system" (nothing stored), "light" or "dark" (stored under u-docs-theme). While this runs,
// data-u-theme holds the resolved theme. Without it the attribute is absent and the kit's
// prefers-color-scheme CSS decides, so a page with scripts off still matches the device.
(() => {
  const KEY = "u-docs-theme";
  const root = document.documentElement;
  const dark = matchMedia("(prefers-color-scheme: dark)");
  const read = () => {
    try {
      const v = localStorage.getItem(KEY);
      return v === "light" || v === "dark" ? v : "system";
    } catch {
      return "system";
    }
  };
  let choice = read();
  const resolved = () => (choice === "system" ? (dark.matches ? "dark" : "light") : choice);
  // A page that embeds this one (the Playground) pins the theme with data-u-theme-pinned and sets it itself.
  const apply = () => {
    if (root.hasAttribute("data-u-theme-pinned")) return;
    root.dataset.uTheme = resolved();
    document.dispatchEvent(new CustomEvent("uniform:theme", { detail: { choice, theme: resolved() } }));
  };
  const set = (next) => {
    choice = next === "light" || next === "dark" ? next : "system";
    try {
      if (choice === "system") localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, choice);
    } catch {}
    apply();
  };
  // Live: a change of the device setting matters only while the choice is "System".
  dark.addEventListener("change", () => {
    if (choice === "system") apply();
  });
  addEventListener("storage", (event) => {
    if (event.key === KEY || event.key === null) {
      choice = read();
      apply();
    }
  });
  globalThis.UniformDocsTheme = {
    choice: () => choice,
    theme: resolved,
    set,
    next: () => set({ system: "light", light: "dark", dark: "system" }[choice]),
  };
  root.dataset.uTheme = resolved();
})();
