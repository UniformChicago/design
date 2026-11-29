// Uniform behavior "search": load it after behaviors/core.js.
(function (root) {
  const part = root.UniformInteractions?.[Symbol.for("uniform.part")];
  if (!part) {
    const error = new Error("behaviors/search.js needs behaviors/core.js, loaded before it; nothing was set up");
    (root.UniformErrors ??= []).push({ component: "search", error });
    return console.error("Uniform: search failed: " + error.message);
  }
  part((guard, translate, register, strings, api) => {
    register(
      "search",
      ".u-search",
      (search, { listen, cleanups }) => {
        const input = search.querySelector(".u-search__input");
        const clear = search.querySelector(".u-search__clear");
        if (!input || !clear) return;
        const editable = () => !input.disabled && !input.readOnly;
        const sync = () => {
          clear.hidden = !input.value || !editable();
        };
        listen(input, "input", sync);
        listen(input, "change", sync);
        listen(clear, "click", () => {
          if (!editable()) return;
          input.value = "";
          input.dispatchEvent(new Event("input", { bubbles: true }));
          sync();
          input.focus();
        });
        listen(input, "keydown", (event) => {
          if (event.key !== "Escape" || !editable() || !input.value || input.getAttribute("role") === "combobox")
            return;
          event.preventDefault();
          clear.click();
        });
        let resetTimer;
        if (input.form)
          listen(input.form, "reset", (event) => {
            root.clearTimeout(resetTimer);
            resetTimer = root.setTimeout(() => {
              if (!event.defaultPrevented) sync();
            }, 0);
          });
        const observer = root.MutationObserver ? new root.MutationObserver(sync) : null;
        observer?.observe(input, { attributes: true, attributeFilter: ["disabled", "readonly"] });
        clear.disabled = false;
        sync();
        search.dataset.uReady = "";
        cleanups.push(() => {
          root.clearTimeout(resetTimer);
          observer?.disconnect();
          delete search.dataset.uReady;
          clear.disabled = true;
          clear.hidden = true;
        });
      },
      (search) => {
        delete search.dataset.uReady;
      },
    );
  });
})(globalThis);
