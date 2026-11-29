(() => {
  const theme = document.querySelector("[data-site-theme]");
  if (theme) {
    const sync = () => {
      const dark = document.documentElement.dataset.uTheme === "dark";
      theme.textContent = dark ? theme.dataset.labelLight : theme.dataset.labelDark;
    };
    theme.hidden = false;
    sync();
    theme.addEventListener("click", () => {
      const value = document.documentElement.dataset.uTheme === "dark" ? "light" : "dark";
      document.documentElement.dataset.uTheme = value;
      try {
        localStorage.setItem("u-docs-theme", value);
      } catch {}
      document.dispatchEvent(new CustomEvent("uniform:theme", { detail: { choice: value, theme: value } }));
      sync();
    });
    document.addEventListener("uniform:theme", sync);
  }
})();
